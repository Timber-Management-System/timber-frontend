import assert from 'node:assert/strict';
import { test } from 'node:test';

import { checkVolumeMethod, huberVolume, logVolume, smalianVolume } from '../index.ts';

test('Smalian and Huber volumes in m³', () => {
  // 40 cm and 30 cm ends, 4 m: ((0.12566 + 0.07069) / 2) x 4 = 0.393
  assert.equal(smalianVolume(40, 30, 4), 0.393);
  // 35 cm middle, 4 m: 0.09621 x 4 = 0.385
  assert.equal(huberVolume(35, 4), 0.385);
  assert.equal(logVolume({ method: 'HUBER', midDiameterCm: 35, lengthM: 4 }), 0.385);
});

test('must use the configured method with positive sizes', () => {
  const huber = { method: 'HUBER' as const, midDiameterCm: 35, lengthM: 4 };
  assert.equal(checkVolumeMethod(huber, 'HUBER').ok, true);
  const wrong = checkVolumeMethod(huber, 'SMALIAN');
  assert.equal(!wrong.ok && wrong.code, 'WRONG_VOLUME_METHOD');
  assert.equal(checkVolumeMethod({ ...huber, lengthM: 0 }, 'HUBER').ok, false);
});
