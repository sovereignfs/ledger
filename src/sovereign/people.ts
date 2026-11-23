import { sql } from 'drizzle-orm';
import type { Database as AuthStore } from '@sovereignfs/auth/database';
import type { Database } from '../db/client';
import { dbAll, transaction } from '../db/exec';
import * as postgresSchema from '../db/schema/postgres';
import * as sqliteSchema from '../db/schema/sqlite';
import { tableNamed } from '../db/tables';
import { bookTable, memberTable } from '../ledger/books';
import { BOOK_TABLES } from '../ledger/tables';

/**
 * **Everything of an account is deleted by this, and only this** (DESIGN.md §17). One routine, in a fixed order, **safe to run again**: the two stores (the
 * app's and the sign-in store) cannot share a transaction, so a run that stopped part way is finished by running it again, and the row that makes the
 * account findable (the account itself) goes **last**, so that a run that stopped can still find it.
 *
 *  1. Their books. A book of which they are the only member goes with every row of it, by `book_id` (`BOOK_TABLES`), in one transaction. A book with other
 *     members (phase 2) is left to them, and the person is taken out of it.
 *  2. What was kept for them in the app's store: the counters of rate limits, keyed `kind:account`.
 *  3. The sign-in store: sessions and what the package keeps with them, sign-ins (the password, a Sovereign identity), second factors, passkeys, a
 *     password still to move, pending verifications, and then the
 *     account.
 *
 * `people.test.ts` seeds a row in every table for the person and for a second person, finds nothing of the first after, and the second's intact, and fails for
 * a table that is in none of its lists: **a new table that holds something of a person is deleted here**, by being a book's table or by being named in the
 * routine.
 */
export interface PeopleDeps {
  /** The app's store. */
  readonly database: Database;
  /** The sign-in store (the same database as the app's, or another). */
  readonly authDatabase: AuthStore;
  readonly now: () => number;
}

export interface Deleted {
  /** Books that went with the person, being theirs alone. */
  readonly booksDeleted: number;
  /** Books that carry on for the other people in them. */
  readonly booksLeft: number;
}

export async function deletePerson(deps: PeopleDeps, accountId: string): Promise<Deleted> {
  const { database, authDatabase } = deps;
  const members = memberTable(database);
  const books = bookTable(database);

  // 1. Their books, each in a transaction of its own.
  const mine = await dbAll<{ bookId: string }>(
    database,
    sql`SELECT book_id AS "bookId" FROM ${members} WHERE account_id = ${accountId}`,
  );
  let booksDeleted = 0;
  let booksLeft = 0;
  for (const { bookId } of mine) {
    const alone = await transaction(database, async (tx) => {
      // Alone, decided in the statement that deletes: the book's own row goes only if no one else is a member of it, and what that returns is the answer.
      const gone = await dbAll<{ id: string }>(
        tx,
        sql`DELETE FROM ${books}
             WHERE id = ${bookId}
               AND NOT EXISTS (SELECT 1 FROM ${members} m WHERE m.book_id = ${bookId} AND m.account_id <> ${accountId})
         RETURNING id`,
      );
      if (gone.length === 0) {
        await dbAll(
          tx,
          sql`DELETE FROM ${members} WHERE book_id = ${bookId} AND account_id = ${accountId} RETURNING book_id`,
        );
        return false;
      }
      for (const name of BOOK_TABLES)
        await dbAll(
          tx,
          sql`DELETE FROM ${tableNamed(tx, name)} WHERE book_id = ${bookId} RETURNING book_id`,
        );
      await dbAll(tx, sql`DELETE FROM ${members} WHERE book_id = ${bookId} RETURNING book_id`);
      return true;
    });
    if (alone) booksDeleted++;
    else booksLeft++;
  }

  // 2. What was kept for them in the app's store. Counters are keyed `kind:account`.
  const app = database.dialect === 'postgres' ? postgresSchema : sqliteSchema;
  await dbAll(
    database,
    sql`DELETE FROM ${app.rateBucket} WHERE "key" LIKE ${`%:${accountId}`} RETURNING "key"`,
  );

  // 3. The sign-in store, `@sovereignfs/auth`'s tables. The address is read first, for the verifications that are named by it; the account goes
  // last. Each table is deleted by name rather than left to a cascade, which sqld does not promise to enforce.
  const user = (await authDatabase.run('SELECT email FROM users WHERE id = ?', [accountId]))
    .rows[0];
  for (const table of ['sv_key_secrets', 'sv_core_sign_ins'])
    await authDatabase.run(
      `DELETE FROM ${table} WHERE session_id IN (SELECT id FROM sessions WHERE user_id = ?)`,
      [accountId],
    );
  await authDatabase.run('DELETE FROM sessions WHERE user_id = ?', [accountId]);
  // Sign-ins (a password, a Sovereign identity), second factors and passkeys, and a password still to move, before the account.
  for (const table of ['accounts', 'two_factors', 'passkeys', 'sv_legacy_passwords'])
    await authDatabase.run(`DELETE FROM ${table} WHERE user_id = ?`, [accountId]);
  if (user)
    await authDatabase.run('DELETE FROM verifications WHERE LOWER(identifier) = ?', [
      String(user.email).toLowerCase(),
    ]);
  await authDatabase.run('DELETE FROM users WHERE id = ?', [accountId]);

  return { booksDeleted, booksLeft };
}
