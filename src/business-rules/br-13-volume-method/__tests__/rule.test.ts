import assert from 'node:assert/strict';
import { test } from 'node:test';

import { checkVolumeMethod, huberVolume, logVolume, newtonVolume, smalianVolume } from '../index.ts';

test('Smalian and Huber volumes in m³', () => {
  // 40 cm and 30 cm ends, 4 m: ((0.12566 + 0.07069) / 2) x 4 = 0.393
  assert.equal(smalianVolume(40, 30, 4), 0.393);
  // 35 cm middle, 4 m: 0.09621 x 4 = 0.385
  assert.equal(huberVolume(35, 4), 0.385);
  assert.equal(logVolume({ method: 'HUBER', midDiameterCm: 35, lengthM: 4 }), 0.385);
});

test('Newton volume uses both ends and the middle (S-12.4 test calculation)', () => {
  // 35 cm and 45 cm ends, 40 cm middle, 5 m: (0.09621 + 4 x 0.12566 + 0.15904) / 6 x 5 = 0.632
  assert.equal(newtonVolume(35, 40, 45, 5), 0.632);
  assert.equal(smalianVolume(35, 45, 5), 0.638);
  assert.equal(huberVolume(40, 5), 0.628);
  const newton = { method: 'NEWTON' as const, endDiameter1Cm: 35, midDiameterCm: 40, endDiameter2Cm: 45, lengthM: 5 };
  assert.equal(logVolume(newton), 0.632);
  assert.equal(checkVolumeMethod(newton, 'NEWTON').ok, true);
  assert.equal(checkVolumeMethod({ ...newton, midDiameterCm: 0 }, 'NEWTON').ok, false);
});

test('must use the configured method with positive sizes', () => {
  const huber = { method: 'HUBER' as const, midDiameterCm: 35, lengthM: 4 };
  assert.equal(checkVolumeMethod(huber, 'HUBER').ok, true);
  const wrong = checkVolumeMethod(huber, 'SMALIAN');
  assert.equal(!wrong.ok && wrong.code, 'WRONG_VOLUME_METHOD');
  assert.equal(checkVolumeMethod({ ...huber, lengthM: 0 }, 'HUBER').ok, false);
});
