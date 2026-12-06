#!/usr/bin/env node
// Builds the free web demo for itch.io: Classic variant only, scores kept in the browser.
//
//   npm run build:itch
//
// Output:
//   dist/itch-demo/                     the demo's files, to try locally
//   dist/focus-trainer-itch-demo.zip    upload this to itch.io as an HTML game
//
// Set FULL_GAME_URL to the Steam store page once it is live; while it is empty
// the demo shows no store link.
const FULL_GAME_URL = '';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.join(__dirname, '..');
const publicDir = path.join(root, 'public');
const distDir = path.join(root, 'dist');
const outDir = path.join(distDir, 'itch-demo');
const zipPath = path.join(distDir, 'focus-trainer-itch-demo.zip');

fs.rmSync(outDir, { recursive: true, force: true });
fs.rmSync(zipPath, { force: true });
fs.mkdirSync(distDir, { recursive: true });
fs.cpSync(publicDir, outDir, { recursive: true });

const edition = { demo: true, fullGameUrl: FULL_GAME_URL };
fs.writeFileSync(
  path.join(outDir, 'edition.js'),
  '// Free web demo edition, written by scripts/build-itch-demo.js.\n' +
  'window.FOCUS_TRAINER_EDITION = ' + JSON.stringify(edition) + ';\n'
);

// itch.io wants index.html at the top of the zip, not inside a folder.
try {
  execFileSync('zip', ['-r', '-q', zipPath, '.'], { cwd: outDir, stdio: 'inherit' });
} catch (err) {
  console.error('Could not run "zip". Install it, or zip the contents of ' + outDir + ' yourself.');
  process.exit(1);
}

const files = fs.readdirSync(outDir).sort();
console.log('Built the itch.io demo:');
console.log('  folder: ' + path.relative(root, outDir) + ' (' + files.join(', ') + ')');
console.log('  zip:    ' + path.relative(root, zipPath));
if (!FULL_GAME_URL) console.log('  note:   FULL_GAME_URL is empty, so the demo shows no store link');
