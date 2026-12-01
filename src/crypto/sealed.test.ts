import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { seal, CryptoError } from './envelope';
import { ringOf } from './keys';
import { SEALED, SealedRegistryError, sealRow, unsealRow, type SealedRegistry } from './sealed';

/**
 * Sealed rows (DESIGN.md §19): one envelope per row holding its sensitive fields, sealed to the table and the id,
 * opened only by the same pair, under any key of the ring that made it. The phase-1 registry is empty — no table is
 * sealed yet — so these tests carry a sample registry of their own, and pin that the shipped one is indeed empty.
 */
const registry: SealedRegistry = { account: ['number', 'pin'] };

const KEY = randomBytes(32);
const PREVIOUS = randomBytes(32);
const must = <T>(value: T | undefined): T => {
  if (value === undefined) throw new Error('no ring');
  return value;
};
const ring = must(ringOf(KEY));
const ringWithBoth = must(ringOf(KEY, PREVIOUS));
const ringBefore = must(ringOf(PREVIOUS, KEY));

describe('the shipped registry', () => {
  it('is empty in phase 1: no table is sealed yet, so sealing any real table refuses', () => {
    expect(SEALED).toEqual({});
    expect(() => sealRow('account', 'a-1', { number: 'x' }, ring)).toThrow(SealedRegistryError);
    expect(() => unsealRow('book', 'b-1', 't1.a.b.c', ring)).toThrow(SealedRegistryError);
  });
});

describe('sealing and opening a row', () => {
  it('round-trips a row of fields', () => {
    const fields = {
      number: '1234 5678',
      pin: 42 /* absent fields are simply not in the envelope */,
    };
    const sealed = sealRow('account', 'a-1', fields, ring, registry);
    expect(unsealRow('account', 'a-1', sealed, ring, registry)).toEqual(fields);
  });

  it('holds nothing of a field the envelope does not carry', () => {
    const sealed = sealRow('account', 'a-1', { number: 'x' }, ring, registry);
    expect(unsealRow('account', 'a-1', sealed, ring, registry)).toEqual({ number: 'x' });
  });

  it('refuses a field the registry does not list', () => {
    expect(() => sealRow('account', 'a-1', { secret: 'x' }, ring, registry)).toThrow(
      SealedRegistryError,
    );
  });

  it('does not open on another row', () => {
    const sealed = sealRow('account', 'a-1', { number: 'x' }, ring, registry);
    expect(() => unsealRow('account', 'a-2', sealed, ring, registry)).toThrow(CryptoError);
  });

  it('does not open as another table', () => {
    const sealed = sealRow('account', 'a-1', { number: 'x' }, ring, registry);
    const other: SealedRegistry = { payee: ['number'] };
    expect(() => unsealRow('payee', 'a-1', sealed, ring, other)).toThrow(CryptoError);
  });

  it('opens a row sealed under the previous key, and seals anew under the current one', () => {
    const sealed = sealRow('account', 'a-1', { number: 'x' }, ringBefore, registry);
    expect(unsealRow('account', 'a-1', sealed, ringWithBoth, registry)).toEqual({ number: 'x' });
  });

  it('drops a field the registry no longer lists rather than handing it on', () => {
    const sealed = sealRow('account', 'a-1', { number: 'x', pin: 1 }, ring, registry);
    // Same envelope, but the registry now knows only `number`.
    const shrunk: SealedRegistry = { account: ['number'] };
    expect(unsealRow('account', 'a-1', sealed, ring, shrunk)).toEqual({ number: 'x' });
  });

  it('refuses a sealed value that is not a row of fields', () => {
    // A valid envelope of the right binding holding an array: it opens, then fails the shape check.
    const forged = seal(
      JSON.stringify(['number']),
      { id: 'a-1', purpose: 'account' },
      ring.current,
    );
    expect(() => unsealRow('account', 'a-1', forged, ring, registry)).toThrow(SealedRegistryError);
  });
});
