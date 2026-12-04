// src/mixer.js
// Mixes sample buffers. normalize() sets the peak to 0.95 — both up and down —
// so a quiet arrangement does not export thin and quiet. Gain is capped at
// 16x so near-silent renders are not turned into amplified noise.

const TARGET_PEAK = 0.95;
const MAX_GAIN = 16;

function mixInto(masterBuffer, samples, startSample) {
  for (let i = 0; i < samples.length; i++) {
    const idx = startSample + i;
    if (idx < masterBuffer.length) {
      masterBuffer[idx] += samples[i];
    }
  }
}

function normalize(buffer) {
  let maxAmp = 0;
  for (let i = 0; i < buffer.length; i++) {
    const abs = Math.abs(buffer[i]);
    if (abs > maxAmp) maxAmp = abs;
  }

  if (maxAmp < 1e-6) return buffer;

  let scale = TARGET_PEAK / maxAmp;
  if (scale > MAX_GAIN) scale = MAX_GAIN;

  if (Math.abs(scale - 1) > 1e-4) {
    for (let i = 0; i < buffer.length; i++) {
      buffer[i] *= scale;
    }
  }

  return buffer;
}

function mixMultiple(buffers) {
  let maxLength = 0;
  for (const buf of buffers) {
    if (buf.length > maxLength) maxLength = buf.length;
  }

  const output = new Float32Array(maxLength);
  for (const buf of buffers) {
    for (let i = 0; i < buf.length; i++) {
      output[i] += buf[i];
    }
  }

  return normalize(output);
}

module.exports = { mixInto, normalize, mixMultiple };
