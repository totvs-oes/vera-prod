/**
 * Options for {@link normalizeScore}.
 * @typedef {object} NormalizeScoreOptions
 * @property {number} min - Inclusive lower bound of the valid input range.
 * @property {number} max - Inclusive upper bound of the valid input range. Must be greater than `min`.
 * @property {number} [decimals] - Number of decimal places to round the result to. Defaults to 2.
 */

/**
 * Validates that `value` is a finite number, throwing otherwise.
 *
 * @param {unknown} value
 * @param {string} name - Name used in the error message.
 * @returns {number}
 * @throws {TypeError} If `value` is not a finite number.
 */
function assertFiniteNumber(value, name) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new TypeError(`"${name}" must be a finite number, received ${String(value)}`);
  }
  return value;
}

/**
 * Rounds `value` to `decimals` places using round-half-up, compensating for
 * binary floating-point representation error (e.g. `1.005` truncating to
 * `1.00` under naive `Math.round`/`toFixed`).
 *
 * @param {number} value
 * @param {number} decimals
 * @returns {number}
 */
function roundHalfUp(value, decimals) {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

/**
 * Normalizes `value` inside the inclusive range [min, max] to a 0-100
 * percentage score, rounded to `decimals` places.
 *
 * @param {number} value - The value to normalize. Must be a finite number within [min, max].
 * @param {NormalizeScoreOptions} options
 * @returns {number} The normalized score, in the range [0, 100].
 * @throws {TypeError} If `value`, `min`, or `max` is not a finite number.
 * @throws {RangeError} If `min` is not less than `max`, or `value` falls outside [min, max].
 */
function normalizeScore(value, options) {
  const { min, max, decimals = 2 } = options ?? /** @type {NormalizeScoreOptions} */ ({});

  assertFiniteNumber(value, 'value');
  assertFiniteNumber(min, 'min');
  assertFiniteNumber(max, 'max');
  assertFiniteNumber(decimals, 'decimals');

  if (!(min < max)) {
    throw new RangeError(`"min" (${min}) must be less than "max" (${max})`);
  }

  if (value < min || value > max) {
    throw new RangeError(`"value" (${value}) is outside the valid range [${min}, ${max}]`);
  }

  const percentage = ((value - min) / (max - min)) * 100;
  return roundHalfUp(percentage, decimals);
}

module.exports = { normalizeScore };
