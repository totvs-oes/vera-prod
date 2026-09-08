const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeScore } = require('../src/normalize-score.js');

test('normalizeScore computes a valid percentage inside the range', () => {
  assert.equal(normalizeScore(50, { min: 0, max: 100 }), 50);
  assert.equal(normalizeScore(75, { min: 0, max: 150 }), 50);
  assert.equal(normalizeScore(0, { min: 0, max: 100 }), 0);
  assert.equal(normalizeScore(100, { min: 0, max: 100 }), 100);
});

test('normalizeScore rounds half-up, compensating for float error', () => {
  // 1 / 3 * 100 = 33.333...
  assert.equal(normalizeScore(1, { min: 0, max: 3, decimals: 2 }), 33.33);

  // 0.01005 in [0, 1] -> raw percentage is the classic float trap 1.005,
  // which naive Math.round/toFixed(2) truncates down to 1.00.
  assert.equal(normalizeScore(0.01005, { min: 0, max: 1, decimals: 2 }), 1.01);

  // decimals defaults to 2 when omitted.
  assert.equal(normalizeScore(1, { min: 0, max: 3 }), 33.33);

  // decimals: 0 rounds a .5 case up.
  assert.equal(normalizeScore(425, { min: 0, max: 1000, decimals: 0 }), 43);
});

test('normalizeScore rejects invalid ranges', () => {
  assert.throws(() => normalizeScore(150, { min: 0, max: 100 }), RangeError);
  assert.throws(() => normalizeScore(-1, { min: 0, max: 100 }), RangeError);
  assert.throws(() => normalizeScore(5, { min: 10, max: 0 }), RangeError);
  assert.throws(() => normalizeScore(5, { min: 10, max: 10 }), RangeError);
});

test('normalizeScore rejects non-finite inputs', () => {
  assert.throws(() => normalizeScore(NaN, { min: 0, max: 100 }), TypeError);
  assert.throws(() => normalizeScore(Infinity, { min: 0, max: 100 }), TypeError);
  assert.throws(() => normalizeScore(-Infinity, { min: 0, max: 100 }), TypeError);
  assert.throws(() => normalizeScore(50, { min: NaN, max: 100 }), TypeError);
  assert.throws(() => normalizeScore(50, { min: 0, max: Infinity }), TypeError);
  assert.throws(() => normalizeScore(50, { min: 0, max: 100, decimals: NaN }), TypeError);
});
