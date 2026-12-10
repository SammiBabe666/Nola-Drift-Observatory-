// Loads the Observatory's content and turns it into one connected graph.
// Content lives in src/data; nothing here knows about HTML.
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, basename, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const DATA = join(ROOT, 'src', 'data');
export const BASE = '/observatory/';

/** Statuses that are shown publicly. Drafts stay in the repo but never build. */
export const PUBLIC_STATUSES = ['published', 'in-progress'];
export const ALL_STATUSES = ['published', 'in-progress', 'draft', 'archived'];

const readJSON = (file) => JSON.parse(readFileSync(file, 'utf8'));

/** Every entry file under src/data/entries/<category>/<id>.json, with where it came from. */
export function loadRawEntries(dataDir = DATA) {
  const dir = join(dataDir, 'entries');
  const out = [];
  if (!existsSync(dir)) return out;
  for (const cat of readdirSync(dir).sort()) {
    const catDir = join(dir, cat);
    if (!statSync(catDir).isDirectory()) continue;
    for (const f of readdirSync(catDir).sort()) {
      if (!f.endsWith('.json')) continue;
      const file = join(catDir, f);
      let data;
      try { data = readJSON(file); } catch (err) {
        out.push({ __file: relative(dataDir, file), __folder: cat, __parseError: String(err.message) });
        continue;
      }
      out.push({ ...data, __file: relative(dataDir, file), __folder: cat, __stem: basename(f, '.json') });
    }
  }
  return out;
}

export function loadCategories(dataDir = DATA) { return readJSON(join(dataDir, 'categories.json')); }
export function loadRelationTypes(dataDir = DATA) { return readJSON(join(dataDir, 'relationships', 'types.json')); }

export const entryUrl = (e) => `${BASE}${e.category}/${e.id}/`;

/**
 * Build the public graph: visible entries, an edge list, and for each entry
 * its threads in both directions (a relationship is written once, on either end).
 */
export function buildGraph({ entries, categories, types }) {
  const visible = entries.filter((e) => !e.__parseError && PUBLIC_STATUSES.includes(e.status));
  const byId = new Map(visible.map((e) => [e.id, e]));
  const typeById = new Map(types.map((t) => [t.id, t]));
  const catById = new Map(categories.map((c) => [c.id, c]));

  const edges = [];
  const seen = new Set();
  const threads = new Map(visible.map((e) => [e.id, []]));

  for (const e of visible) {
    for (const rel of e.relationships || []) {
      const other = byId.get(rel.id);
      const type = typeById.get(rel.type);
      if (!other || !type || other.id === e.id) continue; // validator reports these
      const key = [e.id, other.id].sort().join('|');
      if (seen.has(key)) continue;
      seen.add(key);
      edges.push({ source: e.id, target: other.id, type: rel.type, note: rel.note || '' });
      threads.get(e.id).push({ id: other.id, type: rel.type, label: type.label, note: rel.note || '', direction: 'out' });
      threads.get(other.id).push({ id: e.id, type: rel.type, label: type.inverse, note: rel.note || '', direction: 'in' });
    }
  }

  const nodes = visible.map((e) => {
    const cat = catById.get(e.category);
    const t = threads.get(e.id).map((th) => ({ ...th, title: byId.get(th.id).title, category: byId.get(th.id).category, url: entryUrl(byId.get(th.id)) }));
    t.sort((a, b) => a.title.localeCompare(b.title));
    return {
      ...e,
      url: entryUrl(e),
      categoryLabel: cat ? cat.label : e.category,
      threads: t,
      search: [e.title, e.shortDescription, (e.fullDescription || []).join(' '), cat?.label, cat?.plural,
        (e.tags || []).join(' '), t.map((x) => x.title).join(' ')].join(' ').toLowerCase(),
    };
  });
  nodes.sort((a, b) => a.title.localeCompare(b.title));
  return { nodes, edges, categories, types, byId: new Map(nodes.map((n) => [n.id, n])) };
}

/** The compact JSON shipped to the browser for the constellation and search. */
export function clientPayload(graph) {
  return {
    version: 1,
    generated: new Date().toISOString().slice(0, 10),
    categories: graph.categories.map(({ id, label, plural, color, symbol }) => ({ id, label, plural, color, symbol })),
    entries: graph.nodes.map((n) => ({
      id: n.id, title: n.title, category: n.category, short: n.shortDescription, url: n.url,
      tags: n.tags || [], featured: !!n.featured, status: n.status, updated: n.dateUpdated,
      threads: n.threads.map((t) => ({ id: t.id, label: t.label, note: t.note })),
      search: n.search,
    })),
    edges: graph.edges.map((e) => [e.source, e.target, e.type]),
  };
}

export function loadAll(dataDir = DATA) {
  const entries = loadRawEntries(dataDir);
  const categories = loadCategories(dataDir);
  const types = loadRelationTypes(dataDir);
  return { entries, categories, types };
}
