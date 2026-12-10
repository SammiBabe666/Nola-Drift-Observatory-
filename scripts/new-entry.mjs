#!/usr/bin/env node
// Scaffolds a new draft entry:  npm run new-entry -- <category> <id> "<Title>"
// e.g.  npm run new-entry -- experiments tape-loop-study "Tape loop study"
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DATA, loadCategories } from '../src/lib/data.mjs';

const [category, id, ...titleParts] = process.argv.slice(2);
const title = titleParts.join(' ');
const cats = loadCategories().map((c) => c.id);
if (!category || !id || !title) { console.error('Usage: npm run new-entry -- <category> <id> "<Title>"\nCategories: ' + cats.join(', ')); process.exit(1); }
if (!cats.includes(category)) { console.error(`Unknown category "${category}". Use one of: ${cats.join(', ')}`); process.exit(1); }
if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) { console.error('The id must be lowercase words joined by hyphens, like tape-loop-study'); process.exit(1); }
const file = join(DATA, 'entries', category, `${id}.json`);
if (existsSync(file)) { console.error(`${file} already exists.`); process.exit(1); }
const today = new Date().toISOString().slice(0, 10);
const entry = {
  id, title, category, status: 'draft', featured: false,
  shortDescription: 'One or two sentences: what this is and why it matters.',
  fullDescription: ['First paragraph.', 'Second paragraph (optional).'],
  details: [], tags: [], relationships: [], websiteLinks: [], externalLinks: [], image: null,
  dateUpdated: today,
  sourceNotes: ['Where this information comes from (a page, a repository, or "Stated directly by Nola Drift").'],
};
mkdirSync(join(DATA, 'entries', category), { recursive: true });
writeFileSync(file, JSON.stringify(entry, null, 2) + '\n');
console.log(`Created ${file}\nIt is a draft: fill it in, set "status" to "published", then run npm run validate.`);
