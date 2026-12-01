import { open, seal, type Binding } from './envelope';
import type { KeyRing } from './keys';

/**
 * **Sealed rows** (DESIGN.md §19): a `sealed` column per row holds all the sensitive fields for that row as one JSON object, sealed to the table
 * and the row's id under the instance key (`src/crypto/envelope.ts`). **This is the only place that makes or reads that column**, and it knows only
 * the fields the registry below lists for a table, so a field is never sealed by accident and never left in the clear by omission.
 *
 * The registry is **the code's copy of what the design says** in DESIGN.md §19: a table with a `sealed` column that is not listed here fails a
 * test, and so does a field listed here that the design does not seal. A task that adds a sealed table adds it here, to the design, and to
 * `People.deletePerson`, export and import, in the same change.
 *
 * In phase 1 Ledger keeps no credentials, so the registry is empty and no table has the column yet. Each entry adds its table here as it ships.
 */
export type SealedRegistry = Readonly<Record<string, readonly string[]>>;

/**
 * The fields sealed per table in phase 1. Empty — Ledger keeps no credentials in phase 1, so no table has fields to seal yet. A task that seals
 * a table adds the entry here, the `sealed` column to its own table in `src/db/schema/` (a migration from `pnpm db:generate`), the design section,
 * and its deletion, export and import, in the same change.
 *
 *   account: ['number', 'pin'],  // example: an external account number
 */
export const SEALED: SealedRegistry = {};

/** A sealed field's value: text, or a number (money), or nothing. */
export type SealedValue = string | number | null;
export type SealedFields = Readonly<Record<string, SealedValue>>;

/** Said for a table or field the registry does not know. Names the table and the field, never a value. */
export class SealedRegistryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SealedRegistryError';
  }
}

function fieldsOf(table: string, registry: SealedRegistry): readonly string[] {
  const fields = registry[table];
  if (!fields) throw new SealedRegistryError(`"${table}" has no sealed fields in the registry`);
  return fields;
}

const bindingOf = (table: string, id: string): Binding => ({ id, purpose: table });

/**
 * The `sealed` column of a row: `fields` sealed to this table and this id, under the current key. Every key of `fields` must be one the registry
 * lists for the table; a field that is not given is not in the envelope. The whole row's sealed fields are written at once, since one envelope
 * holds them.
 */
export function sealRow(
  table: string,
  id: string,
  fields: SealedFields,
  ring: KeyRing,
  registry: SealedRegistry = SEALED,
): string {
  const allowed = fieldsOf(table, registry);
  for (const name of Object.keys(fields)) {
    if (!allowed.includes(name))
      throw new SealedRegistryError(`"${table}.${name}" is not a sealed field in the registry`);
  }
  return seal(JSON.stringify(fields), bindingOf(table, id), ring.current);
}

/**
 * The fields of a `sealed` column, opened for the table and id it was sealed to, with whichever key of the ring it names. A value moved to another
 * row or table does not open, and nothing says why beyond the kind of failure (`CryptoError`).
 */
export function unsealRow(
  table: string,
  id: string,
  sealed: string,
  ring: KeyRing,
  registry: SealedRegistry = SEALED,
): SealedFields {
  const allowed = fieldsOf(table, registry);
  const parsed: unknown = JSON.parse(open(sealed, bindingOf(table, id), ring));
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed))
    throw new SealedRegistryError(`"${table}" has a sealed value that is not a row of fields`);
  const out: Record<string, SealedValue> = {};
  for (const [name, value] of Object.entries(parsed)) {
    // A field the registry no longer lists is not handed on: it cannot have been written by this code.
    if (!allowed.includes(name)) continue;
    if (value !== null && typeof value !== 'string' && typeof value !== 'number')
      throw new SealedRegistryError(`"${table}.${name}" is not text, a number or nothing`);
    out[name] = value;
  }
  return out;
}
