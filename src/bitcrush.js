// src/bitcrush.js
// Digital destruction — but musical about it.
// Depth and rate reduction both scale with `amount`, and the result is
// blended with the dry signal, so bitcrush:0.3 adds texture without turning
// the whole take into 8-bit noise. Floor is 4 bits, never 1.

function apply(samples, amount = 0.5, sampleRate = 44100) {
  let a = Number(amount);
  if (!Number.isFinite(a)) return samples;
  a = a < 0 ? 0 : a > 1 ? 1 : a;
  if (a === 0) return samples;

  const output = new Float32Array(samples.length);
  const bits = Math.max(4, Math.round(16 - a * 12));      // 16 → 4 bits
  const levels = Math.pow(2, bits - 1);
  const rateDivider = Math.max(1, Math.round(1 + a * 6)); // 1x → 7x hold

  let holdSample = 0;

  for (let i = 0; i < samples.length; i++) {
    if (i % rateDivider === 0) {
      holdSample = Math.round(samples[i] * levels) / levels;
    }
    output[i] = samples[i] * (1 - a) + holdSample * a;
  }

  return output;
}

module.exports = { apply };
