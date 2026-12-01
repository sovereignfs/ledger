import { getTableName, is, sql, type SQL } from 'drizzle-orm';
import { PgTable } from 'drizzle-orm/pg-core';
import { SQLiteTable } from 'drizzle-orm/sqlite-core';
import type { Database } from './client';
import { AUTH_STORE } from './config';
import * as postgresSchema from './schema/postgres';
import * as sqliteSchema from './schema/sqlite';

/** The table of the app's schema (or better-auth's) with a name, for the dialect of `database`: what code that works from a list of names needs. */
export function tableNamed(database: Database, name: string): SQLiteTable | PgTable {
  const schema = database.dialect === 'postgres' ? postgresSchema : sqliteSchema;
  for (const value of Object.values(schema)) {
    if (
      (is(value, PgTable) || is(value, SQLiteTable)) &&
      getTableName(value as PgTable | SQLiteTable) === name
    )
      return value as PgTable | SQLiteTable;
  }
  throw new Error(`no table named ${name}`);
}

/**
 * The name of an auth-store table as raw SQL on Ledger's own handle needs it: qualified by the schema on PostgreSQL, where the store is
 * `ledger_auth`, and bare on SQLite, where the store is a database of its own. The tests that read the package's tables directly name them
 * through this.
 */
export function authTable(database: Database, name: string): SQL {
  if (!/^[a-z][a-z0-9_]*$/.test(name)) throw new Error('not a table name');
  return database.dialect === 'postgres'
    ? sql.raw(`"${AUTH_STORE}"."${name}"`)
    : sql.raw(`"${name}"`);
}
