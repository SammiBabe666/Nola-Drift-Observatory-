#!/usr/bin/env node
// For the NolaDrift.com repository: copy this file to scripts/sync-observatory.mjs and add
//   "sync-observatory": "node scripts/sync-observatory.mjs"
// to package.json scripts. It works like the existing sync-hub / sync-field-guide scripts.
//
// What it does:
//   1. builds the Observatory (a clone of SammiBabe666/Nola-Drift-Observatory-) through
//      NolaDrift.com's own page layout (src/lib.mjs), so its head, header, menu and footer
//      are exactly the site's;
//   2. replaces public/observatory/ with the fresh build, so the site's normal build
//      publishes it at https://noladrift.com/observatory/.
//
// Where the Observatory clone lives: OBSERVATORY_DIR, or ../Nola-Drift-Observatory- by default.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SITE = resolve(fileURLToPath(new URL('..', import.meta.url)));
const OBS = resolve(process.env.OBSERVATORY_DIR || join(SITE, '..', 'Nola-Drift-Observatory-'));
if (!existsSync(join(OBS, 'build.mjs'))) {
  console.error(`Observatory not found at ${OBS}.\nClone it next to this repo, or set OBSERVATORY_DIR:\n  git clone https://github.com/SammiBabe666/Nola-Drift-Observatory-.git ../Nola-Drift-Observatory-`);
  process.exit(1);
}
execFileSync(process.execPath, ['build.mjs', `--site-root=${SITE}`], { cwd: OBS, stdio: 'inherit' });
const from = join(OBS, 'dist', 'observatory');
const to = join(SITE, 'public', 'observatory');
rmSync(to, { recursive: true, force: true });
cpSync(from, to, { recursive: true });
console.log(`Observatory copied to ${to}`);
