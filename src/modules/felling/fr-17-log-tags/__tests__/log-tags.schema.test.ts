import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { hasErrors, logVolume, splitStem, validateTagLogs } from '../schemas/log-tags.schema.ts';

describe('FR-17 tag logs', () => {
  it('splits a stem into equal logs, thinner towards the top', () => {
    const logs = splitStem(12, 40, 3);
    assert.deepEqual(
      logs.map((l) => l.length),
      ['4', '4', '4'],
    );
    assert.deepEqual(
      logs.map((l) => l.diameter),
      ['46', '40', '34'],
    );
    assert.equal(splitStem(5, 30, 1)[0].diameter, '30');
  });
  it('uses the BR-13 Huber volume', () => {
    assert.equal(logVolume(4, 40), 0.503);
    assert.equal(logVolume(0, 40), 0);
  });
  it('accepts logs that fit the stem', () => {
    const errors = validateTagLogs({ felledRecordId: '1', pieces: splitStem(12, 40, 3), remarks: '' }, 12);
    assert.equal(hasErrors(errors), false);
  });
  it('refuses logs longer in total than the stem (plus 0.5 m)', () => {
    const errors = validateTagLogs(
      {
        felledRecordId: '1',
        pieces: [
          { length: '7', diameter: '40' },
          { length: '6', diameter: '35' },
        ],
        remarks: '',
      },
      12,
    );
    assert.equal(errors.pieces, 'logTags.error.totalLength');
    assert.deepEqual(errors.values, { total: 13, stem: 12 });
  });
  it('checks every log size', () => {
    const errors = validateTagLogs(
      { felledRecordId: '', pieces: [{ length: '0.2', diameter: '' }], remarks: '' },
      null,
    );
    assert.equal(errors.felledRecordId, 'validation.required');
    assert.deepEqual(errors.piece, { 0: { length: 'logTags.error.length', diameter: 'logTags.error.diameter' } });
  });
});
