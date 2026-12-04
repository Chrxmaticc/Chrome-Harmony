# Chrome Harmony on iPhone / iPad (A-Shell)

[A-Shell](https://github.com/holzschu/a-shell) is a terminal for iOS. You can
pull the repo, edit `.ch` files and render WAVs on the device — no computer
needed and no dependencies to install.

---

## 1. Check that A-Shell has Node

Chrome Harmony is a Node.js CLI with zero npm dependencies.

```bash
node --version
```

- **Full A-Shell 2.2 or later** ships Node (currently 26.x) and npm. Pure
  JavaScript runs; native modules do not — this project has none.
- **A-Shell mini does not include Node.** Install the full A-Shell app.
- If `node` is missing, update A-Shell from the App Store first.

You do **not** need `npm install`. Nothing is downloaded at build time.

---

## 2. Git in A-Shell is `lg2`

A-Shell does not ship the real `git` binary. It ships `lg2`, a libgit2-based
client with the commands you need (`clone`, `pull`, `add`, `commit`, `push`,
`status`, `config`).

`pkg install git` can create a small `git` wrapper around `lg2`, but the
options are not identical. The commands below use `lg2` directly.

### Pull the repo for the first time

```bash
lg2 clone https://github.com/Chrxmaticc/Chrome-Harmony.git
cd Chrome-Harmony
lg2 config user.name "your name"
lg2 config user.email "you@example.com"
```

When it asks for a username and password:

- username: your GitHub username
- password: a **GitHub personal access token** (Settings → Developer settings →
  Personal access tokens), not your account password

Create the token with read/write access to repository contents. Do not paste it
into a tracked file — A-Shell asks for it when it needs it.

### Pull updates later

```bash
cd Chrome-Harmony
lg2 pull
```

If that cannot find the branch, name it explicitly:

```bash
lg2 pull origin main
```

### Commit and push your own `.ch` files

```bash
lg2 status
lg2 add my_song.ch
lg2 commit -m "add my_song"
lg2 push
```

`lg2` does not support `pull --rebase`. If a push is rejected because the
remote moved, pull first, then push again.

---

## 3. Where the files live

A-Shell keeps your files in its own Documents folder. To work inside a folder
from the iOS Files app:

```bash
pickFolder          # choose a folder, e.g. On My iPhone/Chrome Harmony
jump ChromeHarmony  # or bookmark it once and jump back by name
```

A common setup is `pickFolder` → clone inside that folder, so your `.ch` files
and WAVs are visible in Files and can be shared or played in any audio app.
`lg2 clone` creates the folder in the current directory.

---

## 4. Render on the phone

```bash
cd Chrome-Harmony

node bin/chrome-harmony.js check       # node version, folder, file count
node bin/chrome-harmony.js list        # all .ch files

# Render (shortcuts)
sh bin/ch render prettifun.ch
sh bin/ch render warrior.ch beats.wav
sh bin/ch play warrior.ch
```

`sh bin/ch` is used instead of `./bin/ch` because the executable bit does not
always survive a pull on iOS. Both forms call the same CLI.

Renders are mono 44.1 kHz 16-bit WAV files written to the current folder (or
the path you pass). Open them from the Files app or share them from there.

### Keep A-Shell in the foreground

iOS suspends background apps. Leave A-Shell on screen while a song renders.
A 40-second track takes a few seconds on a current iPhone; oversampled drive
stages are the most expensive part.

---

## 5. If A-Shell says a file is not found

This message comes from Node, not from Chrome Harmony:

```
Render error: ENOENT: no such file or directory, open 'prettifun.ch'
```

It means the file is not in the folder you are currently in. It is not asking
you to open anything. Find out where you are and what is there:

```bash
pwd
ls
```

A-Shell starts in `~/Documents`. `lg2 clone` puts the repo in a folder below
it, so move into that folder before rendering:

```bash
cd Chrome-Harmony
sh bin/ch render prettifun.ch
```

If you cloned with a different folder name, `cd` into that name instead. If
the folder came from `pickFolder`, `cd` there first.

You can also call `bin/ch` by its path from outside the repo. A bare file name
is looked up in the current folder first, then in the project folder:

```bash
sh Chrome-Harmony/bin/ch render prettifun.ch
```

`sh bin/ch ls` lists the songs where you are, and the project songs when the
current folder has none.

---

## 6. Open and edit a `.ch` file

A `.ch` file is plain text. All of these work inside A-Shell:

```bash
vim prettifun.ch      # editor: i to type, Esc then :wq to save and quit
pico prettifun.ch     # simpler editor
cat prettifun.ch      # read-only view
```

To hand the file to another app (Files, a text editor, the share sheet):

```bash
open prettifun.ch
```

The same files are in the iOS Files app under **On My iPhone → a-Shell →
Chrome-Harmony**. Editing there with another app works too; render afterwards
from A-Shell.

---

## 7. If Node is not available

You can still use A-Shell to pull the repo and edit `.ch` files, then render
on any computer with Node 18+:

```bash
lg2 add my_song.ch
lg2 commit -m "add my_song"
lg2 push
```

On the computer:

```bash
git pull
node bin/chrome-harmony.js render my_song.ch
```

---

## 8. Quick reference

```bash
# first time
lg2 clone https://github.com/Chrxmaticc/Chrome-Harmony.git
cd Chrome-Harmony
lg2 config user.name "your name"
lg2 config user.email "you@example.com"

# every session
cd Chrome-Harmony
lg2 pull
sh bin/ch check
sh bin/ch render prettifun.ch
sh bin/ch play warrior.ch

# lost? where am I and what is here
pwd
ls

# save work
lg2 add .
lg2 commit -m "iphone edits"
lg2 push
```

Full command list: [COMMANDS.md](COMMANDS.md) ·
Language reference: [LANGUAGE.md](LANGUAGE.md)
