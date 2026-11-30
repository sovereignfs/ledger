import { sql } from 'drizzle-orm';
import { db } from '@/src/db/client';
import { sealIfNeeded } from '@/src/crypto/sealIfNeeded';
import { KEY } from '@/src/crypto/keys';

/** Migration that adds a `sealed` column to the `user` table and back‑fills existing rows. */
export const migrations = [
  {
    name: '2026-12-01-add-sealed-to-user',
    // Add the column (SQLite syntax)
    sql: sql`ALTER TABLE user ADD COLUMN sealed TEXT;`,
    async up() {
      // Back‑fill: seal name (if present) for each user.
      const rows = await db.select().from('user');
      for (const row of rows) {
        const sealed = sealIfNeeded(row.name, 'user.name', row.id);
        if (sealed) {
          await db
            .update('user')
            .set({ sealed })
            .where(eq('id', row.id));
        }
      }
    },
    down() {
      // No down migration – data would be lost.
    },
  },
];
