// src/effects.js
// Chrome Harmony Effects Engine
// Chain order: GAIN → DESTRUCTION → MOVEMENT → SPACE → TONE
// Destruction happens BEFORE space, so reverb tails are clean.
// Every waveshaper runs 2x oversampled (see oversample.js) so drive sounds
// warm instead of folding harmonics back as digital fizz.
// Amounts are clamped to their documented ranges — a stray crush:2 in a .ch
// file can no longer push the effect past its design point.

const crush = require('./crush');
const flanger = require('./flanger');
const phaser = require('./phaser');
const bitcrush = require('./bitcrush');
const tapestop = require('./tapestop');
const oversample = require('./oversample');

function clamp01(value) {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

// Dry/wet blend. mix 0 = untouched source, mix 1 = fully processed.
function blend(dry, wet, mix) {
  if (mix >= 1) return wet;
  const out = new Float32Array(dry.length);
  for (let i = 0; i < dry.length; i++) {
    out[i] = dry[i] * (1 - mix) + wet[i] * mix;
  }
  return out;
}

function apply(samples, effectParams, sampleRate = 44100) {
  if (!effectParams || Object.keys(effectParams).length === 0) return samples;
  let processed = samples;

  // === GAIN ===
  if (effectParams.volume !== undefined) processed = gain(processed, effectParams.volume);

  // === DESTRUCTION ===
  if (effectParams.distort)   processed = distort(processed, effectParams.distort);
  if (effectParams.crush !== undefined)     processed = crush.apply(processed, effectParams.crush, sampleRate);
  if (effectParams.bitcrush !== undefined)  processed = bitcrush.apply(processed, effectParams.bitcrush, sampleRate);
  if (effectParams.hardclip !== undefined)  processed = hardclip(processed, effectParams.hardclip);
  if (effectParams.chop)      processed = chop(processed, effectParams.chop);
  if (effectParams.squash !== undefined)    processed = squash(processed, effectParams.squash, sampleRate);

  // === MOVEMENT ===
  if (effectParams.flanger !== undefined)   processed = flanger.apply(processed, clamp01(effectParams.flanger), sampleRate);
  if (effectParams.phaser !== undefined)    processed = phaser.apply(processed, clamp01(effectParams.phaser), sampleRate);
  if (effectParams.tapestop !== undefined)  processed = tapestop.apply(processed, clamp01(effectParams.tapestop), sampleRate);

  // === SPACE ===
  if (effectParams.reverb)    processed = reverb(processed, effectParams.reverb, sampleRate);
  if (effectParams.delay)     processed = delay(processed, effectParams.delay, sampleRate);
  if (effectParams.width !== undefined)     processed = width(processed, clamp01(effectParams.width));

  // === TONE SHAPING ===
  if (effectParams.filter !== undefined)    processed = filter(processed, effectParams.filter, sampleRate);
  if (effectParams.richness)  processed = richness(processed, effectParams.richness);

  return processed;
}

// ============================================================
// GAIN
// ============================================================
function gain(samples, level) {
  const output = new Float32Array(samples.length);
  const safeLevel = Math.max(0, Math.min(3.0, level));
  for (let i = 0; i < samples.length; i++) {
    output[i] = samples[i] * safeLevel;
  }
  return output;
}

// ============================================================
// DESTRUCTION
// ============================================================

// Distortion — smooth tanh drive. Warm, not broken.
// amount 0 → bypass, amount 1 → full saturation. Dry signal stays in the
// blend at low amounts so light drive stays clean.
function distort(samples, amount) {
  const a = clamp01(amount);
  if (a === 0) return samples;

  const drive = 1 + a * 10;
  const normalizer = Math.tanh(drive);
  const wet = oversample.shape(samples, (buffer) => {
    const out = new Float32Array(buffer.length);
    for (let i = 0; i < buffer.length; i++) {
      out[i] = Math.tanh(buffer[i] * drive) / normalizer;
    }
    return out;
  });

  return blend(samples, wet, a);
}

// HARD CLIP — the dariacore sound. Flat-top, no soft knee, no mercy.
// amount 0 → threshold 1.0 (nothing clipped)
// amount 1 → threshold 0.3 (everything shredded)
// Oversampled: the flat top still hurts, it just does not fold back as fizz.
function hardclip(samples, amount) {
  const a = clamp01(amount);
  if (a === 0) return samples;

  const threshold = 1.0 - a * 0.7;
  const wet = oversample.shape(samples, (buffer) => {
    const out = new Float32Array(buffer.length);
    for (let i = 0; i < buffer.length; i++) {
      const x = buffer[i];
      out[i] = x > threshold ? threshold : (x < -threshold ? -threshold : x);
    }
    return out;
  });

  return blend(samples, wet, a);
}

// Chop — glitch stutter
function chop(samples, amount) {
  const a = clamp01(amount);
  const output = new Float32Array(samples.length);
  const chopRate = Math.floor(2 + a * 20);
  const chopLength = Math.floor(samples.length / chopRate);
  if (chopLength <= 0) return samples;
  for (let i = 0; i < samples.length; i++) {
    const chopIndex = Math.floor(i / chopLength);
    output[i] = (chopIndex % 2 === 0) ? samples[i] : 0;
  }
  return output;
}

// Squash — compressor.
function squash(samples, amount, sampleRate) {
  const a = clamp01(amount);
  const output = new Float32Array(samples.length);
  const threshold = 0.3 - a * 0.25;
  const ratio = 1 + a * 5;
  const attackSamples = Math.max(1, Math.floor(0.002 * sampleRate));
  const releaseSamples = Math.max(1, Math.floor(0.08 * sampleRate));

  let envelope = 0;

  for (let i = 0; i < samples.length; i++) {
    const absSample = Math.abs(samples[i]);

    if (absSample > envelope) {
      envelope += (absSample - envelope) / attackSamples;
    } else {
      envelope += (absSample - envelope) / releaseSamples;
    }

    if (envelope > threshold) {
      const gainReduction = threshold + (envelope - threshold) / ratio;
      output[i] = samples[i] * (gainReduction / envelope);
    } else {
      output[i] = samples[i];
    }
  }

  // Make-up gain.
  const makeup = 1 + a * 0.6;
  for (let i = 0; i < output.length; i++) {
    output[i] = output[i] * makeup;
  }

  return output;
}

// ============================================================
// MOVEMENT
// ============================================================
// (flanger / phaser / tapestop live in their own files)

// ============================================================
// SPACE
// ============================================================

// Reverb — four damped comb filters in parallel into two allpass filters.
// A small Schroeder network: diffuse and smooth instead of a single slapback
// echo, which is what makes cheap reverb sound retro.
function reverb(samples, amount, sampleRate) {
  const a = clamp01(amount);
  if (a === 0) return samples;

  const scale = sampleRate / 44100;
  const combDelays = [1557, 1617, 1491, 1422].map((d) => Math.max(1, Math.round(d * scale)));
  const allpassDelays = [225, 556].map((d) => Math.max(1, Math.round(d * scale)));
  const feedback = 0.72 + a * 0.16;
  const wet = new Float32Array(samples.length);

  for (const delayLength of combDelays) {
    const line = new Float32Array(delayLength);
    let index = 0;
    let damped = 0;
    for (let i = 0; i < samples.length; i++) {
      const delayed = line[index];
      wet[i] += delayed * 0.25;
      damped = delayed * 0.65 + damped * 0.35;
      line[index] = samples[i] * 0.25 + damped * feedback;
      index = (index + 1) % delayLength;
    }
  }

  let signal = wet;
  for (const delayLength of allpassDelays) {
    const line = new Float32Array(delayLength);
    const out = new Float32Array(signal.length);
    const g = 0.5;
    let index = 0;
    for (let i = 0; i < signal.length; i++) {
      const delayed = line[index];
      out[i] = -g * signal[i] + delayed;
      line[index] = signal[i] + g * delayed;
      index = (index + 1) % delayLength;
    }
    signal = out;
  }

  const mix = a * 0.55;
  const out = new Float32Array(samples.length);
  for (let i = 0; i < samples.length; i++) {
    out[i] = samples[i] * (1 - mix) + signal[i] * mix;
  }
  return out;
}

// Delay — damped feedback echo. The lowpass in the loop keeps repeats from
// turning glassy and digital as they stack up.
function delay(samples, amount, sampleRate) {
  const a = clamp01(amount);
  if (a === 0) return samples;

  const delaySamples = Math.max(1, Math.floor(0.15 * sampleRate));
  const output = new Float32Array(samples.length);
  const feedback = 0.3 + a * 0.35;
  let damped = 0;

  for (let i = 0; i < samples.length; i++) {
    const delayed = i >= delaySamples ? output[i - delaySamples] : 0;
    damped += 0.35 * (delayed - damped);
    output[i] = samples[i] + damped * feedback * a;
  }
  return output;
}

function width(samples, amount) {
  const output = new Float32Array(samples.length);
  for (let i = 0; i < samples.length; i++) {
    const spread = amount * 0.5;
    const shifted = (i > 0) ? samples[i - 1] * spread : samples[i] * (1 - spread);
    output[i] = samples[i] * (1 - spread) + shifted;
  }
  return output;
}

// ============================================================
// TONE SHAPING
// ============================================================

// One-pole lowpass. 0 = dark (200 Hz), 0.5 = warm (~1.9 kHz), 1 = open (18 kHz).
function filter(samples, amount, sampleRate = 44100) {
  const a = clamp01(amount);
  const cutoff = Math.min(18000, 200 * Math.pow(90, a));
  const alpha = 1 - Math.exp((-2 * Math.PI * cutoff) / sampleRate);
  const output = new Float32Array(samples.length);
  let prev = samples.length > 0 ? samples[0] : 0;
  for (let i = 0; i < samples.length; i++) {
    prev += alpha * (samples[i] - prev);
    output[i] = prev;
  }
  return output;
}

function richness(samples, amount) {
  const a = clamp01(amount);
  if (a === 0) return samples;

  const drive = 1 + a * 2;
  const gain = 0.8 + a * 0.4;
  const wet = oversample.shape(samples, (buffer) => {
    const out = new Float32Array(buffer.length);
    for (let i = 0; i < buffer.length; i++) {
      out[i] = Math.tanh(buffer[i] * drive) * gain;
    }
    return out;
  });

  return blend(samples, wet, a);
}

module.exports = { apply, hardclip };
