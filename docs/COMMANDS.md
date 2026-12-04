# Chrome Harmony — Terminal Commands

Everything runs through one Node.js CLI. There are no dependencies to install.

- **Needs:** Node.js 18 or newer (`node --version`)
- **Does not need:** npm packages, a build step, or internet access after cloning

If you are on an iPhone, read [A-SHELL.md](A-SHELL.md) first.

---

## Install

```bash
git clone https://github.com/Chrxmaticc/Chrome-Harmony.git
cd Chrome-Harmony
node bin/chrome-harmony.js check      # should print "status: ready"
```

Optional: put the commands on your PATH.

```bash
npm link          # now "chrome-harmony" and "ch" work from any folder
```

Without `npm link`, use `node bin/chrome-harmony.js <command>` or the shortcut
script `sh bin/ch <command>`.

---

## Main commands

| Command | What it does |
| --- | --- |
| `chrome-harmony render <file.ch>` | Render a song to `output.wav` |
| `chrome-harmony render <file.ch> --out <file.wav>` | Render to a specific path |
| `chrome-harmony render <file.ch> --play` | Render, then play it with the system player |
| `chrome-harmony new [name]` | Write a starter `name.ch` in the current folder |
| `chrome-harmony list` | List the `.ch` files here and in `examples/` |
| `chrome-harmony check` | Print Node version, folder, sample rate, file count |
| `chrome-harmony help` | Show the built-in help |

### Examples

```bash
# Render the clean example
chrome-harmony render prettifun.ch

# Keep renders organised
chrome-harmony render warrior.ch --out beats/warrior.wav

# Start a new song
chrome-harmony new my_track
chrome-harmony render my_track.ch --play
```

Renders are mono 44.1 kHz, 16-bit PCM WAV.

---

## Shortcut script (`bin/ch`)

`bin/ch` is a small POSIX shell wrapper for the commands you use every day.
It works in sh, bash, zsh and A-Shell. If the executable bit did not survive
your transfer (common on iOS), call it with `sh`:

```bash
sh bin/ch render prettifun.ch
sh bin/ch render prettifun.ch beats/prettifun.wav
sh bin/ch play warrior.ch
sh bin/ch ls
sh bin/ch new my_track
sh bin/ch check
sh bin/ch docs
```

| Shortcut | Same as |
| --- | --- |
| `ch render <file> [out]` | `chrome-harmony render <file> --out <out>` |
| `ch play <file>` | `chrome-harmony render <file> --play` |
| `ch ls` | `chrome-harmony list` |
| `ch new [name]` | `chrome-harmony new [name]` |
| `ch check` | `chrome-harmony check` |
| `ch docs` | Prints the docs file paths |
| anything else | Passed straight to the main CLI |

So `sh bin/ch profile list` == `chrome-harmony profile list`.

### Running from another folder

Bare file names are looked up in the current folder first, then in the Chrome
Harmony project folder. You can call the CLI by path from anywhere:

```bash
node /path/to/Chrome-Harmony/bin/chrome-harmony.js render prettifun.ch
sh /path/to/Chrome-Harmony/bin/ch render prettifun.ch
```

`list` shows the project songs when the current folder has none, and renders
print the absolute path of the WAV they wrote.

---

## Voice profiles

Profiles store voice settings in `profiles/` next to the folder you run the
command from.

```bash
chrome-harmony profile save   --name my_voice --source recording.wav
chrome-harmony profile list
chrome-harmony profile verify --name my_voice --source weird_sentence.wav
chrome-harmony profile delete --name my_voice
```

`verify` prints a match percentage and marks the profile verified. The
analysis is currently a placeholder — see `src/profiles.js`.

## Presets

Presets copy an audio file into `presets/<name>/` and write a `.chpreset`
descriptor.

```bash
chrome-harmony preset save   --name my_bass --source bass_hit.wav
chrome-harmony preset list
chrome-harmony preset delete --name my_bass
```

---

## Recipes

**Render every `.ch` file in the folder**

```bash
for f in *.ch; do chrome-harmony render "$f" --out "${f%.ch}.wav"; done
```

**Find a note the engine warns about**

The renderer prints `Note not found: X` to stderr. Fix the spelling in the
`.ch` file — notes are case-sensitive (`C4`, `Eb4`, `F#4`).

**Check a render without listening**

```bash
chrome-harmony check
ls -lh *.wav
```

If a render is silent, the score probably used a line the parser does not
understand. See [LANGUAGE.md](LANGUAGE.md) for supported syntax.

---

## Troubleshooting

| Symptom | Cause |
| --- | --- |
| `node: command not found` | Node is not installed. On iPhone use full A-Shell 2.2+ (`docs/A-SHELL.md`). |
| `Render error: ENOENT: ... open 'prettifun.ch'` | Node could not find that file in the folder you are in. Run `pwd` and `ls`, then `cd` into the project folder (A-Shell: `cd Chrome-Harmony`). Bare names are also searched in the project folder. |
| Output is silent | The score uses an unsupported line form (for example a bare `[Bass:C2]` line). Use `Bass:C2 quarter`. |
| `Note not found: C4` for a valid note | Check octave. The table runs C1–C8; `Cb4`/`B#3` are not defined. |
| Render is slower on a phone | Oversampled drive stages cost CPU. A 40-second song takes a few seconds on desktop. |
| Nothing happens with `--play` | No supported player was found. The CLI prints the rendered path instead. |

---

## Where things are

```
bin/chrome-harmony.js   main CLI
bin/ch                  shortcut wrapper (sh)
src/engine.js           render pipeline
src/parser.js           .ch parser
src/instruments.js      built-in sounds
src/effects.js          effect chain
src/oversample.js       2x oversampling for drive stages
src/wav-writer.js       16-bit PCM writer
docs/                   this documentation
```
