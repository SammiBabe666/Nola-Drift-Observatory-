#!/usr/bin/env node
// Builds the Observatory into dist/observatory/.
//   node build.mjs               → for noladrift.com (links the site's /css/site.css for fonts and header)
//   node build.mjs --standalone  → self-contained preview (no dependency on the main site)
// No dependencies: Node 18+ only.
import { mkdirSync, rmSync, writeFileSync, readFileSync, cpSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { ROOT, BASE, loadAll, buildGraph, clientPayload } from './src/lib/data.mjs';
import { validate } from './src/validation/validate.mjs';
import { page, useSiteNav } from './src/templates/layout.mjs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { homePage, categoryPage, entryPage, connectionsPage } from './src/templates/pages.mjs';

const standalone = process.argv.includes('--standalone');
const siteData = (process.argv.find((a) => a.startsWith('--site-data=')) || '').split('=')[1];
if (siteData) {
  const mod = await import(pathToFileURL(resolve(siteData)).href);
  useSiteNav(mod.nav);
  console.log(`Using the main site's navigation from ${siteData}`);
}
const OUT_ROOT = join(ROOT, 'dist');
const OUT = join(OUT_ROOT, 'observatory');

const data = loadAll();
const { errors, warnings } = validate(data);
for (const w of warnings) console.warn(`  warning  ${w}`);
if (errors.length) {
  for (const e of errors) console.error(`  error    ${e}`);
  console.error(`\nBuild stopped: ${errors.length} content error(s). Fix them and build again.`);
  process.exit(1);
}

const graph = buildGraph(data);
rmSync(OUT_ROOT, { recursive: true, force: true });
mkdirSync(join(OUT, 'assets'), { recursive: true });
mkdirSync(join(OUT, 'data'), { recursive: true });

const hash = (s) => createHash('sha256').update(s).digest('hex').slice(0, 10);
const css = readFileSync(join(ROOT, 'src/styles/observatory.css'), 'utf8');
const js = readFileSync(join(ROOT, 'src/client/observatory.js'), 'utf8');
const json = JSON.stringify(clientPayload(graph));
writeFileSync(join(OUT, 'assets/observatory.css'), css);
writeFileSync(join(OUT, 'assets/observatory.js'), js);
writeFileSync(join(OUT, 'data/observatory.json'), json);
if (existsSync(join(ROOT, 'public'))) cpSync(join(ROOT, 'public'), OUT, { recursive: true });

const assets = {
  css: `${BASE}assets/observatory.css?v=${hash(css)}`,
  js: `${BASE}assets/observatory.js?v=${hash(js)}`,
  data: `${BASE}data/observatory.json?v=${hash(json)}`,
};

const pages = [];
const emit = (path, opts) => {
  const dir = join(OUT_ROOT, path);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'index.html'), page({ ...opts, path, assets, standalone }));
  pages.push(path);
};

emit(BASE, {
  title: 'The Observatory',
  description: 'A living map of the creative world of Nola Drift: instruments, experiments, ideas and archives, and the documented threads between them.',
  body: homePage(graph), bodyClass: 'obs-home',
  extraHead: `<meta name="obs-data" content="${assets.data}">`,
});
for (const cat of graph.categories) {
  emit(`${BASE}${cat.id}/`, { title: cat.plural, description: cat.description, body: categoryPage(graph, cat), extraHead: `<meta name="obs-data" content="${assets.data}">` });
}
for (const n of graph.nodes) {
  emit(n.url, { title: n.title, description: n.shortDescription, body: entryPage(graph, n), bodyClass: 'obs-entry-page', extraHead: `<meta name="obs-data" content="${assets.data}">` });
}
emit(`${BASE}connections/`, {
  title: 'The Connections', description: 'Every documented thread across the Observatory, and the reason it exists.',
  body: connectionsPage(graph), extraHead: `<meta name="obs-data" content="${assets.data}">`,
});

// A list of every route, used by tests and by the main site's sync script.
writeFileSync(join(OUT, 'data/routes.json'), JSON.stringify(pages, null, 2));

if (standalone) {
  // Preview-only conveniences: a root redirect and a 404 page.
  writeFileSync(join(OUT_ROOT, 'index.html'), '<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=/observatory/"><title>Redirecting</title><a href="/observatory/">The Observatory</a>');
}

console.log(`Built ${pages.length} pages, ${graph.nodes.length} entries, ${graph.edges.length} threads → dist/observatory/${standalone ? ' (standalone)' : ''}`);
