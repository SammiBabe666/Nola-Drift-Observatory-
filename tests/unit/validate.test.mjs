import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validate } from '../../src/validation/validate.mjs';

const categories = [{ id: 'ideas' }, { id: 'instruments' }];
const types = [{ id: 'expresses', label: 'embodies', inverse: 'is embodied by' }];
const base = (over = {}) => ({
  id: 'a', title: 'A', category: 'ideas', status: 'published', featured: false, shortDescription: 'Short.',
  fullDescription: ['Body.'], tags: [], relationships: [], externalLinks: [], websiteLinks: [],
  dateUpdated: '2026-12-10', sourceNotes: ['Known from somewhere.'], __file: 'entries/ideas/a.json', __folder: 'ideas', __stem: 'a', ...over,
});
const run = (entries) => validate({ entries, categories, types });
const has = (res, text) => res.errors.some((e) => e.includes(text));

test('duplicate ids', () => assert.ok(has(run([base(), base({ __file: 'entries/ideas/a2.json', __stem: 'a' })]), 'duplicate id')));
test('broken relationships', () => assert.ok(has(run([base({ relationships: [{ id: 'nope', type: 'expresses', note: 'n' }] })]), 'broken relationship')));
test('relationship without a reason', () => assert.ok(has(run([base({ relationships: [{ id: 'b', type: 'expresses' }] }), base({ id: 'b', __stem: 'b', __file: 'b' })]), 'needs a "note"')));
test('invalid relationship type', () => assert.ok(has(run([base({ relationships: [{ id: 'b', type: 'loves', note: 'n' }] }), base({ id: 'b', __stem: 'b', __file: 'b' })]), 'invalid type')));
test('relationship written twice', () => {
  const a = base({ relationships: [{ id: 'b', type: 'expresses', note: 'n' }] });
  const b = base({ id: 'b', __stem: 'b', __file: 'b', relationships: [{ id: 'a', type: 'expresses', note: 'n' }] });
  assert.ok(has(run([a, b]), 'written twice'));
});
test('missing title', () => assert.ok(has(run([base({ title: '' })]), 'missing required "title"')));
test('missing descriptions', () => {
  assert.ok(has(run([base({ shortDescription: '' })]), 'shortDescription'));
  assert.ok(has(run([base({ fullDescription: [] })]), 'fullDescription'));
});
test('invalid category', () => assert.ok(has(run([base({ category: 'songs', __folder: 'songs' })]), 'invalid category')));
test('broken internal routes', () => assert.ok(has(run([base({ websiteLinks: [{ label: 'x', url: '/not-a-page/' }] })]), 'not a known noladrift.com route')));
test('invalid external URLs', () => assert.ok(has(run([base({ externalLinks: [{ label: 'x', url: 'notaurl' }] })]), 'invalid external URL')));
test('entries need a source', () => assert.ok(has(run([base({ sourceNotes: [] })]), 'sourceNotes')));
test('excluded names are refused', () => assert.ok(has(run([base({ fullDescription: ['From The Witch Beneath the Bell Tower.'] })]), 'excluded name')));
test('id must match file name', () => assert.ok(has(run([base({ __stem: 'b' })]), 'must match its file name')));
test('a clean entry passes', () => assert.deepEqual(run([base()]).errors, []));
