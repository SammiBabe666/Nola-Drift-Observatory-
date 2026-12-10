// The Observatory's content checks. Errors stop the build; warnings are printed.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { ALL_STATUSES, PUBLIC_STATUSES, ROOT } from '../lib/data.mjs';

/** Pages on noladrift.com that Observatory entries are allowed to link to. */
export const KNOWN_SITE_ROUTES = [
  '/', '/drift/', '/artist/', '/sound/', '/discography/', '/contact/',
  '/field-guide/', '/the-low-way/', '/altar/', '/workshop/', '/tarot/', '/archive/',
  '/demos/', '/press-kit/', '/observatory/', '/observatory/connections/',
];

/** Names that must never appear in the Observatory (editorial exclusion). */
export const EXCLUDED_NAMES = [
  'the house i left empty', 'the witch beneath the bell tower', 'the bell tower archives',
  'bell tower', 'two mirrors facing', 'breath you forgot to take',
];

const ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const REQUIRED_TEXT = ['id', 'title', 'category', 'shortDescription', 'dateUpdated'];

function isHttpUrl(s) {
  try { const u = new URL(s); return u.protocol === 'https:' || u.protocol === 'http:'; } catch { return false; }
}

export function validate({ entries, categories, types }, { root = ROOT } = {}) {
  const errors = [];
  const warnings = [];
  const err = (file, msg) => errors.push(`${file}: ${msg}`);
  const warn = (file, msg) => warnings.push(`${file}: ${msg}`);

  const catIds = new Set(categories.map((c) => c.id));
  const typeIds = new Set(types.map((t) => t.id));
  const ids = new Map();
  for (const c of categories) if (!ID_RE.test(c.id)) err('categories.json', `category id "${c.id}" must be kebab-case`);

  for (const e of entries) {
    if (e.__parseError) { err(e.__file, `is not valid JSON (${e.__parseError})`); continue; }
    const f = e.__file;
    for (const k of REQUIRED_TEXT) if (typeof e[k] !== 'string' || !e[k].trim()) err(f, `missing required "${k}"`);
    if (e.id && !ID_RE.test(e.id)) err(f, `id "${e.id}" must be lowercase kebab-case`);
    if (e.id && e.__stem && e.id !== e.__stem) err(f, `id "${e.id}" must match its file name "${e.__stem}.json"`);
    if (e.category && !catIds.has(e.category)) err(f, `invalid category "${e.category}" (allowed: ${[...catIds].join(', ')})`);
    if (e.category && e.__folder && e.category !== e.__folder) err(f, `category "${e.category}" does not match its folder "${e.__folder}"`);
    if (!Array.isArray(e.fullDescription) || !e.fullDescription.length || e.fullDescription.some((p) => typeof p !== 'string' || !p.trim())) {
      err(f, 'missing required "fullDescription" (a list of paragraphs)');
    }
    if (e.dateUpdated && !DATE_RE.test(e.dateUpdated)) err(f, `dateUpdated "${e.dateUpdated}" must be YYYY-MM-DD`);
    if (e.dateCreated && !DATE_RE.test(e.dateCreated)) err(f, `dateCreated "${e.dateCreated}" must be YYYY-MM-DD`);
    if (!ALL_STATUSES.includes(e.status)) err(f, `invalid status "${e.status}" (allowed: ${ALL_STATUSES.join(', ')})`);
    if (typeof e.featured !== 'boolean') err(f, '"featured" must be true or false');
    if (!Array.isArray(e.tags)) err(f, '"tags" must be a list');
    if (!Array.isArray(e.relationships)) err(f, '"relationships" must be a list');
    if (!Array.isArray(e.sourceNotes) || !e.sourceNotes.length) err(f, 'needs at least one "sourceNotes" line saying how this is known');
    if (e.shortDescription && e.shortDescription.length > 220) warn(f, 'shortDescription is long; aim for one or two sentences');

    if (e.id) {
      if (ids.has(e.id)) err(f, `duplicate id "${e.id}" (also in ${ids.get(e.id)})`);
      else ids.set(e.id, f);
    }

    for (const l of e.externalLinks || []) {
      if (!l || !l.label || !l.url) err(f, 'every external link needs a "label" and a "url"');
      else if (!isHttpUrl(l.url)) err(f, `invalid external URL "${l.url}"`);
      else if (l.url.startsWith('http:')) warn(f, `external URL uses http, prefer https: ${l.url}`);
    }
    for (const l of e.websiteLinks || []) {
      if (!l || !l.label || !l.url) { err(f, 'every website link needs a "label" and a "url"'); continue; }
      const path = l.url.split('#')[0];
      if (!l.url.startsWith('/')) err(f, `website link "${l.url}" must be a site path starting with "/"`);
      else if (!KNOWN_SITE_ROUTES.includes(path)) err(f, `website link "${l.url}" is not a known noladrift.com route (add it to KNOWN_SITE_ROUTES if the page exists)`);
    }
    if (e.image) {
      if (!e.image.src || !e.image.alt) err(f, 'image needs "src" and "alt"');
      else if (!/^https?:/.test(e.image.src) && !existsSync(join(root, 'public', e.image.src.replace(/^\/?(observatory\/)?/, '')))) {
        err(f, `image file not found: public/${e.image.src}`);
      }
    }
    const text = JSON.stringify([e.title, e.shortDescription, e.fullDescription, e.tags, e.details]).toLowerCase();
    for (const name of EXCLUDED_NAMES) if (text.includes(name)) err(f, `contains the excluded name "${name}" (the Observatory is not a release catalogue)`);
  }

  // Relationships: run once every id is known.
  const byId = new Map(entries.filter((e) => !e.__parseError).map((e) => [e.id, e]));
  const pairs = new Map();
  for (const e of entries) {
    if (e.__parseError || !Array.isArray(e.relationships)) continue;
    for (const rel of e.relationships) {
      const f = e.__file;
      if (!rel || !rel.id) { err(f, 'a relationship is missing its "id"'); continue; }
      if (rel.id === e.id) err(f, 'an entry cannot relate to itself');
      const target = byId.get(rel.id);
      if (!target) err(f, `broken relationship: no entry with id "${rel.id}"`);
      if (!typeIds.has(rel.type)) err(f, `relationship to "${rel.id}" has invalid type "${rel.type}" (allowed: ${[...typeIds].join(', ')})`);
      if (!rel.note || !String(rel.note).trim()) err(f, `relationship to "${rel.id}" needs a "note" giving its documented reason`);
      if (target && PUBLIC_STATUSES.includes(e.status) && !PUBLIC_STATUSES.includes(target.status)) {
        warn(f, `relationship to "${rel.id}" will be hidden because that entry is "${target.status}"`);
      }
      const key = [e.id, rel.id].sort().join('|');
      if (pairs.has(key)) err(f, `relationship between "${e.id}" and "${rel.id}" is written twice (also in ${pairs.get(key)}); write it on one side only`);
      else pairs.set(key, f);
    }
  }

  // Orphans: allowed, but worth knowing about.
  const degree = new Map([...byId.keys()].map((id) => [id, 0]));
  for (const key of pairs.keys()) for (const id of key.split('|')) if (degree.has(id)) degree.set(id, degree.get(id) + 1);
  for (const [id, d] of degree) if (d === 0) warn(byId.get(id).__file, 'has no connections yet; it will float alone on the map');

  return { errors, warnings };
}
