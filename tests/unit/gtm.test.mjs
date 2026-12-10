import { test } from 'node:test';
import assert from 'node:assert/strict';
import { page, GTM_ID } from '../../src/templates/layout.mjs';

const assets = { css: '/a.css', js: '/a.js', data: '/d.json' };
const render = (standalone) => page({ title: 'T', description: 'A description long enough for the site rules to accept it.', path: '/observatory/', body: '<p>x</p>', assets, standalone });

test('production pages carry the Nola Drift GTM container once, in the official places', () => {
  const html = render(false);
  assert.equal(GTM_ID, 'GTM-NVW5WT8J');
  assert.equal((html.match(/gtm\.js\?id=/g) || []).length, 1);
  assert.equal((html.match(/ns\.html\?id=GTM-NVW5WT8J/g) || []).length, 1);
  assert.ok(html.indexOf("'dataLayer','GTM-NVW5WT8J'") < html.indexOf('</head>'), 'script in <head>');
  assert.match(html, /<body[^>]*>\s*<!-- Google Tag Manager \(noscript\) -->\s*<noscript><iframe src="https:\/\/www\.googletagmanager\.com\/ns\.html\?id=GTM-NVW5WT8J"/);
  assert.doesNotMatch(html, /gtag\/js|gtag\('config'|G-[A-Z0-9]{6,}/);
  assert.ok(html.indexOf("gtag('consent','default'") < html.indexOf("'dataLayer','GTM-NVW5WT8J'"), 'consent defaults before GTM');
  assert.match(html, /<script src="\/js\/consent\.js"/);
});

test('standalone previews send nothing to Google', () => {
  assert.doesNotMatch(render(true), /googletagmanager|consent\.js/);
});
