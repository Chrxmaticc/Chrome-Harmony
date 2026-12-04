#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ChromeHarmonyEngine = require('../src/engine');
const ProfileManager = require('../src/profiles');
const PresetManager = require('../src/presets');

const engine = new ChromeHarmonyEngine();
const profiles = new ProfileManager();
const presets = new PresetManager();

const command = process.argv[2];
const args = process.argv.slice(3);

const STARTER_TEMPLATE = `[HEADER]
  title: __TITLE__
  tempo: 140
  audio_note: C minor
[/HEADER]

[SCORE]
// One line = one beat. Notes are Instrument:Note duration effect:value

[TRACK: drums]
Kick:C2 quarter volume:0.85
Hihat:C4 sixteenth volume:0.3
Snare:C2 quarter volume:0.6
Hihat:C4 sixteenth volume:0.3

[TRACK: low_end]
Bass:C2 quarter volume:0.6
Bass:C2 eighth volume:0.55
Bass:Eb2 eighth volume:0.55
Bass:G2 half volume:0.6 richness:0.4

[TRACK: melody]
Chime:C5 eighth volume:0.5 reverb:0.3
Chime:Eb5 eighth volume:0.5 reverb:0.3
Chime:G5 quarter volume:0.55 reverb:0.35
[/SCORE]
`;

function showHelp() {
  console.log(`
Chrome Harmony - Audio-first language. Write audio, export audio.

Commands:
  render <file.ch> [--out <file.wav>] [--play]  Render .ch file to WAV
  new [name]                                   Create a starter .ch file
  list                                         List .ch files in this folder
  check                                        Show environment + install info

  profile save --name <name> --source <audio>   Save voice profile
  profile list                                  List saved profiles
  profile verify --name <name> --source <audio> Verify voice ownership
  profile delete --name <name>                  Delete a profile

  preset save --name <name> --source <audio>    Save audio as preset
  preset list                                   List saved presets
  preset delete --name <name>                   Delete a preset

A bare file name is looked up here first, then in the project folder.

Examples:
  chrome-harmony render more_painting.ch
  chrome-harmony render prettifun.ch --out beats/prettifun.wav
  chrome-harmony render hell.ch --play
  chrome-harmony new my_track
  chrome-harmony list

Full reference: docs/COMMANDS.md
File format:    docs/LANGUAGE.md
iPhone/A-Shell: docs/A-SHELL.md
  `);
}

function parseArgs(rawArgs) {
  const result = { _: null, _all: [] };
  for (let i = 0; i < rawArgs.length; i++) {
    if (rawArgs[i].startsWith('--')) {
      const key = rawArgs[i].replace('--', '');
      const value = rawArgs[i + 1] && !rawArgs[i + 1].startsWith('--') ? rawArgs[i + 1] : true;
      result[key] = value;
      if (value !== true) i++;
    } else {
      result._all.push(rawArgs[i]);
      if (!result._) result._ = rawArgs[i];
    }
  }
  return result;
}

function findChFiles(dir, depth = 0, acc = []) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch (e) {
    return acc;
  }
  for (const entry of entries) {
    if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (depth < 2) findChFiles(full, depth + 1, acc);
    } else if (entry.name.endsWith('.ch')) {
      acc.push(full);
    }
  }
  return acc;
}

const PROJECT_ROOT = path.resolve(__dirname, '..');

// Where the song actually is. A bare filename is looked up in the current
// folder first, then in the Chrome Harmony project folder. This matters on
// iOS: A-Shell starts in ~/Documents while the repo lives one folder down.
function resolveSongPath(file) {
  if (fs.existsSync(file)) return { path: file, relocated: false };
  if (file.includes('/') || file.includes('\\')) return { path: file, relocated: false };

  // Prefer a song at the project root over one with the same name in a
  // subfolder (examples/prettifun.ch is a short demo, not the full track).
  const direct = path.join(PROJECT_ROOT, file);
  if (fs.existsSync(direct)) return { path: direct, relocated: true };

  const match = findChFiles(PROJECT_ROOT)
    .find(candidate => path.basename(candidate).toLowerCase() === file.toLowerCase());
  if (match) return { path: match, relocated: true };
  return { path: file, relocated: false };
}

function printMissingFile(file) {
  const cwd = process.cwd();
  const here = findChFiles(cwd).map(f => path.relative(cwd, f)).sort();
  const project = findChFiles(PROJECT_ROOT).map(f => path.relative(PROJECT_ROOT, f)).sort();
  const relRoot = path.relative(cwd, PROJECT_ROOT) || '.';

  console.error(`Error: could not find ${file}`);
  console.error('');
  console.error(`  You are here: ${cwd}`);
  console.error('');

  if (here.length > 0) {
    console.error('  Songs in this folder:');
    for (const f of here.slice(0, 20)) console.error(`    ${f}`);
  } else {
    console.error('  No .ch files in this folder.');
  }

  if (project.length > 0 && relRoot !== '.') {
    console.error('  Songs in the Chrome Harmony project folder:');
    for (const f of project.slice(0, 20)) console.error(`    ${f}`);
    console.error('');
    console.error('Move into the project folder and run it again:');
    console.error(`  cd ${relRoot}`);
    console.error(`  sh bin/ch render ${file}`);
  }

  console.error('');
  console.error('Check the spelling, or create a new song:');
  console.error(`  node bin/chrome-harmony.js new ${file.replace(/\.ch$/i, '')}`);
}

function playFile(file) {
  const players = process.platform === 'darwin'
    ? [['afplay', [file]]]
    : [['ffplay', ['-nodisp', '-autoexit', '-loglevel', 'quiet', file]],
       ['aplay', ['-q', file]],
       ['paplay', [file]]];

  for (const [cmd, cmdArgs] of players) {
    const result = spawnSync(cmd, cmdArgs, { stdio: 'inherit' });
    if (!result.error) return true;
  }

  console.log(`No audio player found. The file is here: ${path.resolve(file)}`);
  return false;
}

async function main() {
  switch (command) {
    case 'render': {
      const parsed = parseArgs(args);
      const file = parsed._;
      if (!file) {
        console.error('Error: No .ch file specified');
        process.exit(1);
      }

      const out = parsed.out || parsed.o || parsed._all[1];
      const resolved = resolveSongPath(file);
      if (!fs.existsSync(resolved.path)) {
        printMissingFile(file);
        process.exit(1);
      }
      if (resolved.relocated) {
        console.log(`Found ${file} at ${path.relative(process.cwd(), resolved.path)}`);
      }
      console.log(`Rendering ${resolved.path}...`);
      try {
        const outputPath = engine.renderFile(resolved.path, out);
        console.log(`Rendered: ${path.resolve(outputPath)}`);

        if (parsed.play) {
          playFile(outputPath);
        }
      } catch (err) {
        console.error(`Render error: ${err.message}`);
        process.exit(1);
      }
      break;
    }

    case 'new': {
      const parsed = parseArgs(args);
      const name = (parsed._ || 'song').replace(/\.ch$/i, '');
      const fileName = `${name}.ch`;
      if (fs.existsSync(fileName)) {
        console.error(`Error: ${fileName} already exists`);
        process.exit(1);
      }
      fs.writeFileSync(fileName, STARTER_TEMPLATE.replace(/__TITLE__/g, name));
      console.log(`Created ${fileName}`);
      console.log(`Render it with: chrome-harmony render ${fileName}`);
      break;
    }

    case 'list': {
      const files = findChFiles(process.cwd()).sort();
      if (files.length === 0) {
        const projectFiles = findChFiles(PROJECT_ROOT).sort();
        const relRoot = path.relative(process.cwd(), PROJECT_ROOT) || '.';
        if (projectFiles.length > 0 && relRoot !== '.') {
          console.log(`No .ch files in ${process.cwd()}.`);
          console.log('Songs in the Chrome Harmony project folder:');
          for (const file of projectFiles) {
            const kb = (fs.statSync(file).size / 1024).toFixed(1);
            console.log(`  ${path.relative(PROJECT_ROOT, file).padEnd(36)} ${kb} KB`);
          }
          console.log('');
          console.log(`Move there with: cd ${relRoot}`);
        } else {
          console.log('No .ch files here. Try: chrome-harmony new my_track');
        }
      } else {
        console.log(`Found ${files.length} .ch file${files.length === 1 ? '' : 's'}:`);
        for (const file of files) {
          const relative = path.relative(process.cwd(), file);
          const kb = (fs.statSync(file).size / 1024).toFixed(1);
          console.log(`  ${relative.padEnd(36)} ${kb} KB`);
        }
      }
      break;
    }

    case 'check': {
      const files = findChFiles(process.cwd());
      console.log('Chrome Harmony check');
      console.log(`  node:      ${process.version}`);
      console.log(`  platform:  ${process.platform} ${process.arch}`);
      console.log(`  folder:    ${process.cwd()}`);
      console.log(`  project:   ${PROJECT_ROOT}`);
      console.log(`  .ch files: ${files.length}`);
      console.log(`  sample rate: ${engine.sampleRate} Hz`);
      console.log('  status:    ready');
      break;
    }

    case 'profile': {
      const parsed = parseArgs(args);
      const subcommand = parsed._ || args[0];

      switch (subcommand) {
        case 'save':
          if (!parsed.name || !parsed.source) {
            console.error('Usage: chrome-harmony profile save --name <name> --source <audio>');
            process.exit(1);
          }
          console.log(`Analyzing ${parsed.source}...`);
          console.log('Extracting voice profile...');
          const saved = profiles.save(parsed.name, parsed.source);
          console.log(`Profile saved: ${parsed.name}.chprofile`);
          console.log(`  Octave: ${saved.settings.base_octave}`);
          console.log(`  Formant: ${saved.settings.formant}`);
          console.log(`  Breath: ${saved.settings.breath}`);
          console.log(`  Grit: ${saved.settings.grit}`);
          console.log(`  Richness: ${saved.settings.richness}`);
          break;

        case 'list':
          const allProfiles = profiles.list();
          if (allProfiles.length === 0) {
            console.log('No profiles saved.');
          } else {
            console.log('Saved profiles:');
            allProfiles.forEach(p => {
              console.log(`  ${p.name} ${p.verified ? '(verified)' : ''} — ${p.created}`);
            });
          }
          break;

        case 'verify':
          if (!parsed.name || !parsed.source) {
            console.error('Usage: chrome-harmony profile verify --name <name> --source <audio>');
            process.exit(1);
          }
          console.log('Analyzing verification audio...');
          console.log('Checking spectral consistency...');
          console.log('Checking natural prosody...');
          console.log('Checking length...');
          console.log('Checking uniqueness...');
          console.log('Matching to profile...');

          const result = profiles.verify(parsed.name, parsed.source);
          if (result.passed) {
            console.log(`Match: ${(result.match * 100).toFixed(1)}%`);
            console.log('Verification passed.');
            console.log(`Censorship disabled for profile: ${parsed.name}`);
          } else {
            console.log(`Match: ${(result.match * 100).toFixed(1)}%`);
            console.log('Verification failed.');
            console.log('Profile remains restricted.');
          }
          break;

        case 'delete':
          if (!parsed.name) {
            console.error('Usage: chrome-harmony profile delete --name <name>');
            process.exit(1);
          }
          if (profiles.delete(parsed.name)) {
            console.log(`Profile deleted: ${parsed.name}`);
          } else {
            console.log(`Profile not found: ${parsed.name}`);
          }
          break;

        default:
          console.error('Unknown profile command. Use: save, list, verify, delete');
          process.exit(1);
      }
      break;
    }

    case 'preset': {
      const parsed = parseArgs(args);
      const subcommand = parsed._ || args[0];

      switch (subcommand) {
        case 'save':
          if (!parsed.name || !parsed.source) {
            console.error('Usage: chrome-harmony preset save --name <name> --source <audio>');
            process.exit(1);
          }
          presets.save(parsed.name, parsed.source);
          console.log(`Preset saved: ${parsed.name}`);
          break;

        case 'list':
          const allPresets = presets.list();
          if (allPresets.length === 0) {
            console.log('No presets saved.');
          } else {
            console.log('Saved presets:');
            allPresets.forEach(p => {
              console.log(`  ${p.name} — ${p.created}`);
            });
          }
          break;

        case 'delete':
          if (!parsed.name) {
            console.error('Usage: chrome-harmony preset delete --name <name>');
            process.exit(1);
          }
          if (presets.delete(parsed.name)) {
            console.log(`Preset deleted: ${parsed.name}`);
          } else {
            console.log(`Preset not found: ${parsed.name}`);
          }
          break;

        default:
          console.error('Unknown preset command. Use: save, list, delete');
          process.exit(1);
      }
      break;
    }

    case 'help':
    case '--help':
    case '-h':
    default:
      showHelp();
      break;
  }
}

main();
