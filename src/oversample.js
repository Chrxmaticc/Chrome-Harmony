// src/oversample.js
// 2x oversampled waveshaping.
// Drive and hard clip generate harmonics above Nyquist, which fold back into
// the audible band as digital fizz — the "bitcrushy" edge. Running the
// nonlinear stage at 2x with a half-band FIR keeps those harmonics above the
// band, so the same amount of drive sounds warm instead of broken.

const TAPS = 31;
const CENTER = (TAPS - 1) / 2;

let SPARSE = null;

function coefficients() {
  if (SPARSE) return SPARSE;

  const h = new Float64Array(TAPS);
  for (let k = 0; k < TAPS; k++) {
    const m = k - CENTER;
    // Half-band lowpass: cutoff at a quarter of the oversampled rate.
    h[k] = m === 0 ? 0.5 : 0.5 * Math.sin(Math.PI * m * 0.5) / (Math.PI * m * 0.5);
    const w = (2 * Math.PI * k) / (TAPS - 1);
    h[k] *= 0.42 - 0.5 * Math.cos(w) + 0.08 * Math.cos(2 * w);
  }

  let sum = 0;
  for (let k = 0; k < TAPS; k++) sum += h[k];

  // Half-band taps alternate zero, so keep only the ones that matter.
  SPARSE = [];
  for (let k = 0; k < TAPS; k++) {
    const c = h[k] / sum;
    if (Math.abs(c) > 1e-7) SPARSE.push([k - CENTER, c]);
  }
  return SPARSE;
}

function filter(samples, gain) {
  const taps = coefficients();
  const n = samples.length;
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let acc = 0;
    for (let t = 0; t < taps.length; t++) {
      const idx = i - taps[t][0];
      const j = idx < 0 ? 0 : idx >= n ? n - 1 : idx;
      acc += samples[j] * taps[t][1];
    }
    out[i] = acc * gain;
  }
  return out;
}

// Runs `shaper` (Float32Array -> Float32Array, same length) at 2x the rate.
function shape(samples, shaper) {
  const n = samples.length;
  if (n === 0) return samples;

  const up = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) up[i * 2] = samples[i];

  const interpolated = filter(up, 2);
  const shaped = shaper(interpolated);
  const down = filter(shaped, 1);

  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = down[i * 2];
  return out;
}

module.exports = { shape };
