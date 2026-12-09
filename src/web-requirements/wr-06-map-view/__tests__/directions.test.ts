import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { directionsUrl, hasLocation } from '../utils/directions.ts';

describe('WR-06 directions', () => {
  it('builds a Google Maps directions link to the point', () => {
    assert.equal(directionsUrl(6.6828, 80.3992), 'https://www.google.com/maps/dir/?api=1&destination=6.6828,80.3992');
    assert.equal(
      directionsUrl(6.123456789, 80.987654321),
      'https://www.google.com/maps/dir/?api=1&destination=6.123457,80.987654',
    );
  });
  it('only accepts real coordinates', () => {
    assert.equal(hasLocation(6.7, 80.4), true);
    assert.equal(hasLocation(null, 80.4), false);
    assert.equal(hasLocation(0, 0), false);
    assert.equal(hasLocation(95, 80), false);
    assert.equal(hasLocation(Number.NaN, 80), false);
  });
});
