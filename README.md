# Chrome Harmony

An audio-first language. Write audio, export audio. A local DAW in text.

Chrome Harmony is a text-based DAW. You write `.ch` files and render them to
`.wav`. It's like BandLab, but everything is text — tracks, notes, effects and
all.

```ch
[HEADER]
  title: prettifun
  tempo: 145
  audio_note: C major
[/HEADER]

[SCORE]
Kick:C2 quarter volume:0.85
Hihat:C4 sixteenth volume:0.3
Bass:C3 eighth volume:0.6
Chime:C5 eighth volume:0.5 reverb:0.3 richness:0.6
[/SCORE]
```

## Requirements

- Node.js 18 or newer
- No npm dependencies, no build step

## Quick start

```bash
git clone https://github.com/Chrxmaticc/Chrome-Harmony.git
cd Chrome-Harmony

node bin/chrome-harmony.js render prettifun.ch
```

That writes `output.wav` in the current folder. Run these from inside
`Chrome-Harmony`: from another folder a bare filename is still looked up in
the project folder, and `node bin/chrome-harmony.js list` shows the songs.

```bash
# Render to a specific path and play it
node bin/chrome-harmony.js render prettifun.ch --out beats/prettifun.wav --play

# Start a new song
node bin/chrome-harmony.js new my_track

# List every .ch file here
node bin/chrome-harmony.js list
```

### Shortcut script

`bin/ch` is a tiny shell wrapper for the common commands:

```bash
sh bin/ch render prettifun.ch
sh bin/ch render warrior.ch warrior.wav
sh bin/ch play hell.ch
sh bin/ch ls
sh bin/ch new my_track
sh bin/ch check
```

Optional: `npm link` puts `chrome-harmony` and `ch` on your PATH.

## Documentation

| Document | Contents |
| --- | --- |
| [docs/COMMANDS.md](docs/COMMANDS.md) | Every terminal command, recipes, troubleshooting |
| [docs/LANGUAGE.md](docs/LANGUAGE.md) | `.ch` file format, instruments, effects, limitations |
| [docs/A-SHELL.md](docs/A-SHELL.md) | Pulling and rendering on iPhone/iPad with A-Shell |

## How a render works

```
.ch file
  → parse (header, tracks, patterns, effects)
  → render each track to its own buffer
  → track FX → sidechain
  → mix to master
  → master FX
  → peak normalize (unless header says normalize: off)
  → 16-bit PCM WAV, mono, 44.1 kHz
```

Waveshaping stages (`distort`, `crush`, `hardclip`, `richness`) run 2×
oversampled so drive stays dense instead of folding harmonics back into the
audible band as digital fizz.

## Project layout

```
bin/chrome-harmony.js   CLI entry point
bin/ch                  shortcut wrapper (sh)
src/engine.js           render pipeline
src/parser.js           .ch parser
src/instruments.js      94 built-in instruments
src/effects.js          effect chain
src/oversample.js       2x oversampling for drive stages
src/mixer.js            mixing + normalization
src/wav-writer.js       16-bit PCM WAV writer
examples/               example songs
docs/                   documentation
```

## Known limitations

- Mono 16-bit output at 44.1 kHz.
- Bare bracket chord lines (`[Bass:C2]` alone) are ignored — use `(Bass C2)`.
- `pattern:name` references are parsed but do not expand into notes yet.
- The header key is `tempo:`; `bpm:` is ignored.
- Note names use flats (`Db`, `Eb`, `Gb`, `Ab`, `Bb`), not sharps.
- Voice profile analysis in `src/profiles.js` is a placeholder.

## License

Apache-2.0 — see [LICENSE](LICENSE).
