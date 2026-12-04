# Chrome Harmony — `.ch` Language Reference

A `.ch` file is a plain-text song. Sections are written as `[SECTION]` blocks.
`//` starts a comment.

```ch
[HEADER]
  title: my song
  tempo: 140
  audio_note: C minor
[/HEADER]

[SCORE]
Kick:C2 quarter volume:0.9
Hihat:C4 sixteenth volume:0.3
Bass:C2 half volume:0.7 richness:0.4
[/SCORE]
```

Render it with `chrome-harmony render song.ch`.

---

## Header

```ch
[HEADER]
  title: song name        // free text
  artist: name            // free text
  tempo: 140              // beats per minute, default 140
  audio_note: C minor     // free text, stored but does not tune anything
  normalize: off          // optional: skip peak normalization
[/HEADER]
```

- Use `tempo`, not `bpm`. A `bpm:` line is ignored by the engine.
- With normalization on (default), the mix's peak is scaled to 0.95 — up or
  down — so quiet arrangements do not export thin.

---

## Timeline

There are two ways to place sounds in a track. Do not mix them in one track.

**Beat lines (default).** Each note line advances the playhead by its duration.
`quarter` = 1 beat at the header tempo.

```ch
Kick:C2 quarter
Snare:C2 quarter
```

**Grid lines.** `line:N` places sounds at N × 0.01 s from the start of the
track — 100 lines per second. This is absolute time, not cumulative.

```ch
line:0    (Kick C2) (Hihat C4)
line:25   (Hihat C4)
line:50   (Snare C2) (Hihat C4)
```

---

## Notes

Notes are `<letter><optional b><octave>`, C1 through C8.

- `C4`, `Eb4`, `Bb2`, `G5`
- **Use flats, not sharps.** `Db`, `Eb`, `Gb`, `Ab`, `Bb` exist; `C#`, `F#` do
  not. An unknown note prints `Note not found` and falls back to C4.
- **Microtones:** `C4+50` is C4 plus 50 cents, `C4-30` is minus 30 cents.

---

## Durations

`whole`, `half`, `quarter`, `eighth`, `sixteenth`, `thirtysecond`,
`sixtyfourth`, `line:N` (N hundredths of a second), `hold:N` (N seconds).
Unknown durations fall back to a sixteenth.

---

## Sounds

```ch
<Instrument>:<Note> <duration> [effect:value ...]
```

```ch
Bass:C2 quarter volume:0.7 distort:0.3
Chime:Eb5 eighth volume:0.5 reverb:0.35
```

Sounds can be stacked in two ways:

```ch
// One beat, played together
(Kick C2) (Snare C2)

// Inside a grid line, also one hit each
line:100 [Kick:C2] [Snare:C2] [Hihat:C4 volume:0.3]
```

Pitched sounds accept `glide:Note` (the note to slide from):

```ch
line:0 (Bass808 C2 glide:C1)
line:0 [Lead:C5 glide:G4]
```

`silence <duration>` moves the playhead forward without playing anything.

---

## Tracks

```ch
[SCORE]

[TRACK: drums]
Kick:C2 quarter
Snare:C2 quarter
[/TRACK]

[TRACK: bass sidechain:kick]
Bass:C2 quarter volume:0.7
[/TRACK]

[/SCORE]
```

- Track names are arbitrary words.
- `sidechain:kick` ducks the track whenever a kicked drum named `*kick*` hits.
- If no `[TRACK]` blocks exist, the whole score is one track called `main`.

---

## Effects

Effects can be written three places:

1. On a note — `Bass:C2 quarter crush:0.4`
2. On a whole track — in `[TRACK_FX]`
3. On the master mix — in `[MASTER_EFFECTS]`

```ch
[TRACK_FX]
[FX: bass]
  crush:0.3
  filter:0.55
[/FX]
[/TRACK_FX]

[MASTER_EFFECTS]
reverb:0.15
filter:0.85
[/MASTER_EFFECTS]
```

Effects run in this order: **gain → destruction → movement → space → tone**.

| Effect | Range | What it does |
| --- | --- | --- |
| `volume` | 0–3 | Gain |
| `distort` | 0–1 | Smooth tanh saturation, 2× oversampled |
| `crush` | 0–1 | Loudness saturator: saturation + compression |
| `bitcrush` | 0–1 | Lo-fi bit depth (16 → 4 bit) and sample hold, blended dry/wet |
| `hardclip` | 0–1 | Flat-top clipping. 0 = off, 1 = threshold 0.3 |
| `chop` | 0–1 | Stutter gate |
| `squash` | 0–1 | Compressor with make-up gain |
| `flanger` | 0–1 | Sweeping short delay |
| `phaser` | 0–1 | Sweeping notches |
| `tapestop` | 0–1 | Pitch/speed drop |
| `reverb` | 0–1 | Diffuse room (comb + allpass network) |
| `delay` | 0–1 | Damped 150 ms echo |
| `width` | 0–1 | Slight widening (mono-safe) |
| `filter` | 0–1 | One-pole lowpass. 0 = dark (200 Hz), 0.5 ≈ 1.9 kHz, 1 = open (18 kHz) |
| `richness` | 0–1 | Saturation/fullness, 2× oversampled |

Amounts are clamped to their range, so `crush:2` behaves as `crush:1`.

---

## Imports

```ch
[IMPORTS]
import:loops/break.wav name:break bpm:140 pitch:0
[/IMPORTS]

[SCORE]
break:C2 quarter
[/SCORE]
```

- `name:` is how the sample is played in the score. Defaults to the filename.
- `bpm:` time-stretches the sample to the header tempo.
- `pitch:` shifts it in semitones (may be fractional).
- Change the playing pitch with the note name.
- Imports are mixed mono at the engine's 44.1 kHz. Source files should be
  44.1 kHz WAVs (8/16/24/32-bit, PCM or float).

---

## Patterns

```ch
[PATTERNS]
[PATTERN: groove]
Kick:C2 quarter
Hihat:C4 eighth
[/PATTERN]
[/PATTERNS]
```

Patterns are parsed, but `pattern:name` references currently expand to nothing
(see Limitations). Write the notes out in the track for now.

---

## Instruments

Names are case-insensitive. 94 built-ins:

**Drums** — `Kick`, `Kick808`, `KickHard`, `KickDist`, `KickSoft`, `KickRumble`,
`Snare`, `SnareTrap`, `SnareRim`, `SnareDist`, `SnareGhost`, `Hihat`,
`HihatOpen`, `HihatRoll`, `HihatSoft`, `Clap`, `ClapTrap`, `Crash`, `Ride`,
`Tom`, `TomLow`, `Perc`, `PercMetal`, `PercTribal`

**Bass** — `Bass`, `Bass808`, `BassDist`, `BassReese`, `BassGrowl`, `BassSub`,
`BassSlide`, `BassFM`, `BassCrush`, `BassHell`, `BassWarm`, `BassDeep`,
`BassPluck`

**Melody and harmony** — `Keys`, `KeysDark`, `KeysSoft`, `Pad`, `PadDark`,
`PadWarm`, `PadAiry`, `Lead`, `LeadDist`, `LeadSaw`, `LeadSoft`, `Pluck`,
`PluckDark`, `PluckSoft`, `Bell`, `BellDark`, `BellSoft`, `String`,
`StringDark`, `StringSoft`, `Brass`, `BrassDark`, `BrassSoft`, `Flute`,
`FluteDark`, `Organ`, `OrganDark`, `Vox`, `VoxDark`, `VoxSoft`, `Choir`,
`ChoirDark`, `ChoirSoft`, `Guitar`, `GuitarDark`, `GuitarSoft`

**FX** — `FX`, `FXRise`, `FXDown`, `FXGlitch`, `FXNoise`, `FXStatic`, `FXBuzz`,
`FXClick`, `FXRing`, `FXLaser`, `FXZap`, `FXCrush`, `FXEarrape`, `FXHell`,
`FXVoid`, `FXDemon`, `FXScreech`, `FXTexture`, `FXWash`, `FXVinyl`, `FXRain`

Unknown names fall back to `Keys`.

---

## Limitations

These are real behaviours of the current parser, not style advice.

- A bare bracket chord line is ignored: `[Bass:C2]` on its own produces no
  sound. Use `(Bass C2)` or put brackets inside a `line:` line.
- `pattern:name` references produce no events yet; write notes directly.
- `bpm:` in the header is ignored. The key is `tempo:`.
- Sharp note names (`C#4`, `F#5`) are not in the note table. Write the flat
  equivalent.
- Imports are not resampled to 44.1 kHz; use 44.1 kHz sources.
- Output is mono 16-bit PCM WAV at 44.1 kHz.
- `[VOCAL_SPAN]` blocks are parsed for length only; they do not add audio.
