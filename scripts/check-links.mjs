#!/usr/bin/env node
// Checks every internal /observatory/ link in the built pages points at a page that exists.
// Run after a build: npm run build && npm run check
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { KNOWN_SITE_ROUTES } from '../src/validation/validate.mjs';

const DIST = join(fileURLToPath(new URL('..', import.meta.url)), 'dist');
if (!existsSync(join(DIST, 'observatory'))) { console.error('No build found. Run npm run build first.'); process.exit(1); }
const files = [];
(function walk(d) { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : f.endsWith('.html') && files.push(p); } })(join(DIST, 'observatory'));

const bad = [];
for (const f of files) {
  const html = readFileSync(f, 'utf8');
  for (const [, href] of html.matchAll(/href="([^"]+)"/g)) {
    if (!href.startsWith('/')) continue;
    const path = href.split(/[?#]/)[0];
    if (path.startsWith('/observatory/')) {
      const target = path.endsWith('/') ? join(DIST, path, 'index.html') : join(DIST, path);
      if (!existsSync(target)) bad.push(`${f.replace(DIST, '')} → ${href}`);
    } else if (!KNOWN_SITE_ROUTES.includes(path) && !path.startsWith('/css/') && path !== '/daily/') {
      bad.push(`${f.replace(DIST, '')} → ${href} (unknown site route)`);
    }
  }
}
bad.forEach((b) => console.error(`  broken  ${b}`));
console.log(`${files.length} pages checked, ${bad.length} broken internal link(s)`);
process.exit(bad.length ? 1 : 0);
