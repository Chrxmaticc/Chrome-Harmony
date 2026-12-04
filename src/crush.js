// src/crush.js
// Perceived loudness effect — saturation + compression + parallel blend.
// The saturation stage is 2x oversampled and the amount is clamped to 0..1,
// so this reads as loud and dense instead of clipped and bitcrushed.
// The wav-writer is still the final limiter downstream.

const oversample = require('./oversample');

function apply(samples, amount = 0.5, sampleRate = 44100) {
  let a = Number(amount);
  if (!Number.isFinite(a)) return samples;
  a = a < 0 ? 0 : a > 1 ? 1 : a;
  if (a === 0) return samples;

  const output = new Float32Array(samples.length);
  const drive = 1 + a * 3;
  const normalizer = Math.tanh(drive);
  const mix = 0.3 + a * 0.5;

  // === STAGE 1: Saturation (oversampled) ===
  const saturated = oversample.shape(samples, (buffer) => {
    const out = new Float32Array(buffer.length);
    for (let i = 0; i < buffer.length; i++) {
      out[i] = Math.tanh(buffer[i] * drive) / normalizer;
    }
    return out;
  });

  // Attack/release for the compressor stage
  const attackSamples  = Math.max(1, Math.floor(0.002 * sampleRate)); // 2ms
  const releaseSamples = Math.max(1, Math.floor(0.08  * sampleRate)); // 80ms

  let envelope = 0;
  const threshold = 0.3 - a * 0.2;
  const ratio = 1 + a * 3;

  for (let i = 0; i < samples.length; i++) {
    // === STAGE 2: Compression ===
    const absSample = Math.abs(saturated[i]);
    if (absSample > envelope) {
      envelope += (absSample - envelope) / attackSamples;
    } else {
      envelope += (absSample - envelope) / releaseSamples;
    }

    let compressed = saturated[i];
    if (envelope > threshold) {
      const gainReduction = threshold + (envelope - threshold) / ratio;
      compressed = saturated[i] * (gainReduction / envelope);
    }

    // === STAGE 3: Parallel blend ===
    output[i] = saturated[i] * (1 - mix) + compressed * mix;
  }

  // === STAGE 4: Make-up gain ===
  const makeupGain = 1 + a * 0.6;
  for (let i = 0; i < output.length; i++) {
    output[i] = output[i] * makeupGain;
  }

  return output;
}

module.exports = { apply };
