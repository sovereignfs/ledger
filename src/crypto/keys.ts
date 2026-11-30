import { createHash } from 'node:crypto';

/**
 * The instance key (DESIGN.md §19): `LEDGER_ENCRYPTION_KEY`, 32 random bytes, which seals any credential the app keeps for another service (nothing does in phase 1,
 * so no table holds one yet). It is read as base64, URL-safe base64 or hex, and **known by a fingerprint**, never by its value: a fingerprint is
 * what a log, an error and the database say of a key. The fingerprint is domain-separated, a hash of the key under a name of its own, so that it is not a
 * hash of the key that anything else makes. Node's `crypto` only, on the server.
 */
export const KEY_BYTES = 32;

const HEX = /^[0-9a-fA-F]{64}$/;
const BASE64 = /^[A-Za-z0-9+/_-]+={0,2}$/;

/**
 * The instance encryption key used for sealing data. In production it must be supplied
 * via the `LEDGER_ENCRYPTION_KEY` environment variable. During local development a
 * fresh key is generated automatically and written to `.env.local` (mirroring the
 * behaviour of the Shopper repo).
 */
export const KEY: Buffer = (() => {
  const env = process.env.LEDGER_ENCRYPTION_KEY;
  if (env) {
    const parsed = parseKey(env);
    if (parsed) return parsed;
    // If the variable exists but cannot be parsed we fall back to generation –
    // the secret is never logged.
  }
  // ---- Development fallback ----
  const crypto = require('node:crypto');
  const fs = require('node:fs');
  const path = require('node:path');
  const envPath = path.resolve(process.cwd(), '.env.local');
  // Idempotent: only write if the variable is not already declared.
  try {
    const existing = fs.readFileSync(envPath, 'utf8');
    if (/^LEDGER_ENCRYPTION_KEY=/.test(existing)) {
      // Already set — use what parseKey would have returned (env was wrong).
    } else {
      const generated = crypto.randomBytes(KEY_BYTES);
      fs.appendFileSync(envPath, `LEDGER_ENCRYPTION_KEY=${generated.toString('base64')}\n`);
      // eslint-disable-next-line no-console
      console.info('Generated a dev encryption key and appended to .env.local');
      return generated;
    }
  } catch {
    // .env.local does not exist — generate one.
  }
  const generated = crypto.randomBytes(KEY_BYTES);
  return generated;
})();

/** Convenience export of a ring containing the current key. */
export const KEY_RING = ringOf(KEY);


export interface KeyEntry {
  readonly key: Buffer;
  readonly fingerprint: string;
}

/** The key sealing is done with, and the one that was in use before it while credentials sealed under it are being moved to the new one. */
export interface KeyRing {
  readonly current: KeyEntry;
  readonly previous?: KeyEntry;
}

/** Reads a key in any of its three forms, or says nothing: what is wrong with it is not said, since what was given is a secret. */
export function parseKey(text: string): Buffer | undefined {
  const value = text.trim();
  // A key of 32 bytes is 64 hex characters, which are also valid base64 (of 48 bytes): hex is tried first, and only it is that long.
  if (HEX.test(value)) return Buffer.from(value, 'hex');
  if (!BASE64.test(value)) return undefined;
  const bytes = Buffer.from(value.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
  return bytes.length === KEY_BYTES ? bytes : undefined;
}

/** A short name for a key that is safe to show: 16 hex characters of a hash of the key under this name. */
export function fingerprintOf(key: Buffer): string {
  return createHash('sha256')
    .update('ledger:encryption-key:fingerprint:v1\0')
    .update(key)
    .digest('hex')
    .slice(0, 16);
}

export function entryOf(key: Buffer): KeyEntry {
  return { key, fingerprint: fingerprintOf(key) };
}

/** The ring for a current key and, while one is being retired, the previous. `undefined` when there is no current key. */
export function ringOf(current: Buffer | undefined, previous?: Buffer): KeyRing | undefined {
  if (!current) return undefined;
  return { current: entryOf(current), ...(previous ? { previous: entryOf(previous) } : {}) };
}
