import assert from 'node:assert/strict';
import { test } from 'node:test';

import { checkBarkBasisStated, checkSameBarkBasis } from '../index.ts';

test('a volume must state its bark basis', () => {
  assert.equal(checkBarkBasisStated('UNDER_BARK').ok, true);
  assert.equal(checkBarkBasisStated(undefined).ok, false);
});

test('input and output must use the same basis', () => {
  assert.equal(checkSameBarkBasis({ inputBasis: 'OVER_BARK', outputBasis: 'OVER_BARK' }).ok, true);
  const r = checkSameBarkBasis({ inputBasis: 'OVER_BARK', outputBasis: 'UNDER_BARK' });
  assert.equal(!r.ok && r.code, 'BASIS_MISMATCH');
});
