import assert from 'node:assert/strict';
import { test } from 'node:test';

import { checkNoProtectedSpecies, checkNotProtectedSpecies, isProtectedSpecies } from '../index.ts';

const list = ['Ebony', 'Nedun Rare'];

test('matches species without case or extra spaces', () => {
  assert.equal(isProtectedSpecies('  eBoNy ', list), true);
  assert.equal(isProtectedSpecies('nedun   rare', list), true);
  assert.equal(isProtectedSpecies('Teak', list), false);
  assert.equal(isProtectedSpecies('', list), false);
});

test('blocks a protected species with BR-02', () => {
  const r = checkNotProtectedSpecies({ species: 'Ebony', protectedSpecies: list });
  assert.equal(r.ok, false);
  if (!r.ok) assert.equal(r.code, 'SPECIES_PROTECTED');
  assert.deepEqual(checkNotProtectedSpecies({ species: 'Teak', protectedSpecies: list }), { ok: true });
});

test('fails a list on the first protected species', () => {
  const r = checkNoProtectedSpecies({ species: ['Teak', 'ebony'], protectedSpecies: list });
  assert.equal(r.ok, false);
  assert.equal(checkNoProtectedSpecies({ species: ['Teak', 'Mahogany'], protectedSpecies: list }).ok, true);
});
