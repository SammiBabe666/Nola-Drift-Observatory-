import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadAll, buildGraph, clientPayload, entryUrl } from '../../src/lib/data.mjs';
import { validate, EXCLUDED_NAMES } from '../../src/validation/validate.mjs';

const data = loadAll();
const graph = buildGraph(data);

test('the shipped content passes validation with no errors', () => {
  const { errors } = validate(data);
  assert.deepEqual(errors, []);
});

test('every entry has a unique id and a permanent URL in its category', () => {
  const ids = graph.nodes.map((n) => n.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const n of graph.nodes) assert.equal(n.url, `/observatory/${n.category}/${n.id}/`);
});

test('relationships are written once and appear on both ends', () => {
  for (const e of graph.edges) {
    const a = graph.byId.get(e.source), b = graph.byId.get(e.target);
    assert.ok(a.threads.some((t) => t.id === b.id), `${a.id} lists ${b.id}`);
    assert.ok(b.threads.some((t) => t.id === a.id), `${b.id} lists ${a.id}`);
  }
});

test('every relationship carries a documented reason', () => {
  for (const e of graph.edges) assert.ok(e.note && e.note.length > 5, `${e.source} → ${e.target}`);
});

test('no excluded release or project names appear anywhere in the content', () => {
  const blob = JSON.stringify(data.entries).toLowerCase();
  for (const name of EXCLUDED_NAMES) assert.ok(!blob.includes(name), name);
});

test('the client payload has search text and threads for every entry', () => {
  const p = clientPayload(graph);
  assert.equal(p.entries.length, graph.nodes.length);
  for (const e of p.entries) { assert.ok(e.search.includes(e.title.toLowerCase())); assert.ok(Array.isArray(e.threads)); }
  for (const [a, b] of p.edges) { assert.ok(graph.byId.has(a)); assert.ok(graph.byId.has(b)); }
});

test('drafts are kept out of the public graph', () => {
  const extra = { ...data, entries: [...data.entries, { id: 'secret', title: 'Secret', category: 'ideas', status: 'draft', shortDescription: 's', fullDescription: ['x'], tags: [], relationships: [], sourceNotes: ['x'], featured: false, dateUpdated: '2026-01-01' }] };
  assert.ok(!buildGraph(extra).byId.has('secret'));
  assert.equal(entryUrl({ id: 'x', category: 'ideas' }), '/observatory/ideas/x/');
});
