// The Observatory's page templates. Each returns the <main> body; layout.mjs wraps it.
import { esc } from './layout.mjs';
import { BASE } from '../lib/data.mjs';

const INTRO = [
  'Some things are never created in isolation.',
  'An instrument leads to an experiment. An experiment becomes a discovery. A discovery changes the way we see something. And somewhere along the way, all these little things become part of a much larger world.',
  'The Observatory is a living map of that world. A collection of instruments, ideas, experiments, philosophies and connections that continue to evolve.',
  'Nothing here exists entirely on its own. Follow the threads. Discover the relationships. See where curiosity takes you.',
];

const ELSEWHERE = [
  { url: '/altar/', label: 'The Altar', note: 'the instruments, in her words' },
  { url: '/workshop/', label: 'The Workshop', note: 'what she builds' },
  { url: '/the-low-way/', label: 'The Low Way', note: 'the philosophy' },
  { url: '/field-guide/#the-observatory', label: 'The Field Guide', note: 'chapter VI, the Observatory' },
  { url: '/archive/', label: 'The Archive', note: 'everything left behind' },
  { url: '/sound/', label: 'The Sound', note: 'haunted comfort' },
];

export const glyph = (cat) => `<span class="obs-glyph obs-glyph-${esc(cat)}" aria-hidden="true"></span>`;

const statusBadge = (s) => (s === 'in-progress' ? '<span class="obs-badge">unfinished experiment</span>' : '');

function card(n, { showCat = true } = {}) {
  return `<li class="obs-card obs-cat-${esc(n.category)}" data-id="${esc(n.id)}" data-cat="${esc(n.category)}">
          <a class="obs-card-link" href="${n.url}">
            ${showCat ? `<span class="obs-kicker">${glyph(n.category)}${esc(n.categoryLabel)}</span>` : ''}
            <span class="obs-card-title">${esc(n.title)}</span>
          </a>
          <p class="obs-card-text">${esc(n.shortDescription)} ${statusBadge(n.status)}</p>
        </li>`;
}

function indexEntry(n) {
  const threads = n.threads.length
    ? `<p class="obs-ix-threads"><span class="obs-dim">Threads:</span> ${n.threads.map((t) => `<a href="${t.url}">${esc(t.title)}</a>`).join(', ')}</p>`
    : '';
  return `<li class="obs-ix-item" data-id="${esc(n.id)}" data-cat="${esc(n.category)}" data-search="${esc(n.search)}">
              <h4 class="obs-ix-title"><a href="${n.url}">${esc(n.title)}</a> ${statusBadge(n.status)}</h4>
              <p class="obs-ix-text">${esc(n.shortDescription)}</p>
              ${threads}
            </li>`;
}

function discoveryButtons(extra = '') {
  return `<div class="obs-discover" data-discover hidden>
      <button type="button" class="btn btn-ghost obs-btn" data-random>Random discovery</button>
      ${extra}
    </div>`;
}

// ───────────────────────── Landing page ─────────────────────────
export function homePage(graph) {
  const { nodes, categories, edges } = graph;
  const featured = nodes.filter((n) => n.featured);
  const recent = [...nodes].sort((a, b) => b.dateUpdated.localeCompare(a.dateUpdated) || a.title.localeCompare(b.title)).slice(0, 6);
  const counts = Object.fromEntries(categories.map((c) => [c.id, nodes.filter((n) => n.category === c.id).length]));

  const chips = categories.map((c) => `<button type="button" class="obs-chip obs-cat-${c.id}" data-filter="${c.id}" aria-pressed="true">${glyph(c.id)}${esc(c.plural.replace(/^The /, ''))} <span class="obs-count">${counts[c.id]}</span></button>`).join('');

  const index = categories.map((c) => `
          <section class="obs-ix-group" data-cat="${c.id}" aria-labelledby="ix-${c.id}">
            <h3 class="obs-ix-head" id="ix-${c.id}">${glyph(c.id)}${esc(c.plural)}</h3>
            <ul class="obs-ix-list">
            ${nodes.filter((n) => n.category === c.id).map(indexEntry).join('\n            ')}
            </ul>
          </section>`).join('');

  const domains = [
    { url: `${BASE}#map`, numeral: 'I', title: 'The Constellation', text: 'Every entry as a star, every documented relationship as a line of light.', count: `${nodes.length} stars` },
    ...categories.map((c) => ({ url: `${BASE}${c.id}/`, numeral: c.numeral, title: c.plural, text: c.description, count: `${counts[c.id]} entries`, cat: c.id })),
    { url: `${BASE}connections/`, numeral: 'VI', title: 'The Connections', text: 'Every thread across the map, and the documented reason it exists.', count: `${edges.length} threads` },
  ];

  return `
    <section class="obs-hero" aria-labelledby="obs-title">
      <div class="obs-wrap">
        <p class="obs-eyebrow">Explore the Drift</p>
        <h1 class="obs-title" id="obs-title">The Observatory</h1>
        <p class="obs-subtitle">A Living Map of Nola Drift</p>
        <div class="obs-intro">
          ${INTRO.map((p) => `<p>${esc(p)}</p>`).join('\n          ')}
          <p class="obs-welcome">Welcome to the Observatory.</p>
        </div>
      </div>
    </section>

    <section class="obs-explorer" id="map" aria-labelledby="explorer-title" data-view="map">
      <div class="obs-wrap obs-wrap-wide">
        <h2 class="obs-h2 obs-sr-only-mobile" id="explorer-title">The Constellation</h2>
        <div class="obs-toolbar" role="search">
          <div class="obs-search">
            <label class="obs-label" for="obs-q">Search the map</label>
            <input id="obs-q" class="obs-input" type="search" placeholder="Search instruments, ideas, experiments…" autocomplete="off" spellcheck="false" aria-controls="obs-results" aria-autocomplete="list" aria-expanded="false" role="combobox">
            <ul class="obs-results" id="obs-results" role="listbox" aria-label="Search results" hidden></ul>
          </div>
          <div class="obs-filters" role="group" aria-label="Filter by category">
            ${chips}
          </div>
          <div class="obs-viewctl" role="group" aria-label="View" data-js-only>
            <button type="button" class="obs-seg" data-view-btn="map" aria-pressed="true">Map</button>
            <button type="button" class="obs-seg" data-view-btn="list" aria-pressed="false">List</button>
          </div>
        </div>

        <div class="obs-stage" data-js-only>
          <canvas class="obs-canvas" tabindex="0" role="application" aria-roledescription="star map"
            aria-label="Constellation of ${nodes.length} Observatory entries. Use the arrow keys to move between stars, Enter to open one, Escape to clear. A full text list is available with the List button."
            aria-describedby="obs-keys"></canvas>
          <div class="obs-mapctl" role="group" aria-label="Map controls">
            <button type="button" class="obs-iconbtn" data-zoom="in" aria-label="Zoom in">+</button>
            <button type="button" class="obs-iconbtn" data-zoom="out" aria-label="Zoom out">−</button>
            <button type="button" class="obs-iconbtn obs-reset" data-reset aria-label="Reset view to the whole constellation">Reset</button>
          </div>
          <p class="obs-keys" id="obs-keys">Drag to pan · scroll or pinch to zoom · tap a star · keys: ← → stars, ↑ ↓ threads, Enter open, Esc clear, + − zoom, 0 reset</p>
          <p class="obs-empty" data-map-empty hidden></p>
          <aside class="obs-panel" data-panel aria-labelledby="obs-panel-title" hidden>
            <button type="button" class="obs-panel-close" data-close aria-label="Close and return to the whole constellation">×</button>
            <p class="obs-kicker" data-p-cat></p>
            <h3 class="obs-panel-title" id="obs-panel-title" data-p-title tabindex="-1"></h3>
            <p class="obs-panel-text" data-p-text></p>
            <a class="btn obs-btn obs-open" data-p-link href="#">Open the full entry</a>
            <h4 class="obs-panel-sub" data-p-threads-h>Threads</h4>
            <ul class="obs-threads" data-p-threads></ul>
          </aside>
          <p class="obs-sr" aria-live="polite" data-live></p>
        </div>

        <section class="obs-index" id="index" aria-labelledby="index-title">
          <h2 class="obs-h2" id="index-title">The Index <span class="obs-dim obs-h2-note">every star, as text</span></h2>
          <p class="obs-empty" data-list-empty hidden></p>
          ${index}
        </section>
      </div>
    </section>

    <section class="obs-section" aria-labelledby="domains-title">
      <div class="obs-wrap">
        <h2 class="obs-h2" id="domains-title">Six ways in</h2>
        <ul class="obs-domains">
          ${domains.map((d) => `<li class="obs-domain${d.cat ? ` obs-cat-${d.cat}` : ''}"><a href="${d.url}"><span class="obs-numeral">${d.numeral}</span><span class="obs-domain-title">${esc(d.title)}</span><span class="obs-domain-text">${esc(d.text)}</span><span class="obs-dim obs-domain-count">${d.count}</span></a></li>`).join('\n          ')}
        </ul>
        ${discoveryButtons()}
      </div>
    </section>

    <section class="obs-section" aria-labelledby="featured-title">
      <div class="obs-wrap">
        <h2 class="obs-h2" id="featured-title">Featured discoveries</h2>
        <ul class="obs-cards">
        ${featured.map((n) => card(n)).join('\n        ')}
        </ul>
      </div>
    </section>

    <section class="obs-section" aria-labelledby="recent-title">
      <div class="obs-wrap">
        <h2 class="obs-h2" id="recent-title">Recently updated</h2>
        <ul class="obs-recent">
          ${recent.map((n) => `<li><a href="${n.url}">${esc(n.title)}</a> <span class="obs-dim">· ${esc(n.categoryLabel)} · updated <time datetime="${n.dateUpdated}">${fmtDate(n.dateUpdated)}</time></span></li>`).join('\n          ')}
        </ul>
      </div>
    </section>

    ${elsewhere()}`;
}

function elsewhere(exclude = []) {
  return `<section class="obs-section obs-elsewhere" aria-labelledby="elsewhere-title">
      <div class="obs-wrap">
        <h2 class="obs-h2" id="elsewhere-title">Elsewhere in the Drift</h2>
        <ul class="obs-links">
          ${ELSEWHERE.filter((l) => !exclude.includes(l.url)).map((l) => `<li><a href="${l.url}">${esc(l.label)}</a> <span class="obs-dim">${esc(l.note)}</span></li>`).join('\n          ')}
        </ul>
      </div>
    </section>`;
}

export function fmtDate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  return `${d} ${months[m - 1]} ${y}`;
}

function crumbs(items) {
  return `<nav class="obs-crumbs" aria-label="Breadcrumb"><ol>${items.map((i, k) => (k === items.length - 1
    ? `<li aria-current="page">${esc(i.label)}</li>` : `<li><a href="${i.url}">${esc(i.label)}</a></li>`)).join('')}</ol></nav>`;
}

// ───────────────────────── Category page ─────────────────────────
export function categoryPage(graph, cat) {
  const list = graph.nodes.filter((n) => n.category === cat.id);
  return `
    <section class="obs-section obs-top">
      <div class="obs-wrap">
        ${crumbs([{ url: BASE, label: 'The Observatory' }, { label: cat.plural }])}
        <p class="obs-eyebrow">${glyph(cat.id)}Domain ${cat.numeral}</p>
        <h1 class="obs-title obs-title-sm">${esc(cat.plural)}</h1>
        <p class="obs-lede">${esc(cat.description)}</p>
        <p class="obs-actions"><a class="btn btn-ghost obs-btn" href="${BASE}?cat=${cat.id}#map">See them on the map</a></p>
        <ul class="obs-cards">
        ${list.map((n) => card(n, { showCat: false })).join('\n        ')}
        </ul>
        ${discoveryButtons()}
      </div>
    </section>
    ${elsewhere()}`;
}

// ───────────────────────── Entry page ─────────────────────────
export function entryPage(graph, n) {
  const cat = graph.categories.find((c) => c.id === n.category);
  const grouped = new Map();
  for (const t of n.threads) {
    if (!grouped.has(t.label)) grouped.set(t.label, []);
    grouped.get(t.label).push(t);
  }
  const threadsHtml = n.threads.length ? `
        <section class="obs-block" aria-labelledby="threads-title">
          <h2 class="obs-h3" id="threads-title">Threads <span class="obs-dim">${n.threads.length}</span></h2>
          ${[...grouped].map(([label, ts]) => `<h3 class="obs-thread-label">This ${esc(n.categoryLabel.toLowerCase())} ${esc(label)}</h3>
          <ul class="obs-threadlist">
            ${ts.map((t) => `<li class="obs-cat-${esc(t.category)}"><a href="${t.url}">${glyph(t.category)}${esc(t.title)}</a><span class="obs-thread-note">${esc(t.note)}</span></li>`).join('\n            ')}
          </ul>`).join('\n          ')}
        </section>` : '';

  const details = n.details && n.details.length ? `
        <dl class="obs-details">
          ${n.details.map((d) => `<div><dt>${esc(d.label)}</dt><dd>${esc(d.text)}</dd></div>`).join('\n          ')}
        </dl>` : '';

  const image = n.image ? `
        <figure class="obs-figure"><img src="${esc(n.image.src)}" alt="${esc(n.image.alt)}" loading="lazy" decoding="async"${n.image.width ? ` width="${n.image.width}" height="${n.image.height}"` : ''}>${n.image.caption ? `<figcaption>${esc(n.image.caption)}</figcaption>` : ''}</figure>` : '';

  const linkList = (links, external) => `<ul class="obs-links">${links.map((l) => `<li><a href="${esc(l.url)}"${external ? ' rel="noopener"' : ''}>${esc(l.label)}</a></li>`).join('')}</ul>`;
  const resources = (n.externalLinks || []).length ? `
        <section class="obs-block" aria-labelledby="res-title"><h2 class="obs-h3" id="res-title">Resources</h2>${linkList(n.externalLinks, true)}</section>` : '';
  const site = (n.websiteLinks || []).length ? `
        <section class="obs-block" aria-labelledby="site-title"><h2 class="obs-h3" id="site-title">Elsewhere in the Drift</h2>${linkList(n.websiteLinks, false)}</section>` : '';

  const related = JSON.stringify(n.threads.map((t) => t.url));
  const follow = n.threads.length ? `<button type="button" class="btn obs-btn" data-follow='${esc(related)}'>Follow a connection</button>` : '';

  return `
    <article class="obs-section obs-top obs-entry obs-cat-${esc(n.category)}" data-entry="${esc(n.id)}">
      <div class="obs-wrap obs-entry-grid">
        <header class="obs-entry-head">
          ${crumbs([{ url: BASE, label: 'The Observatory' }, { url: `${BASE}${cat.id}/`, label: cat.plural }, { label: n.title }])}
          <p class="obs-eyebrow">${glyph(n.category)}${esc(n.categoryLabel)} ${statusBadge(n.status)}</p>
          <h1 class="obs-title obs-title-sm">${esc(n.title)}</h1>
          <p class="obs-lede">${esc(n.shortDescription)}</p>
        </header>
        <div class="obs-entry-body">
          ${image}
          ${n.fullDescription.map((p) => `<p>${esc(p)}</p>`).join('\n          ')}
          ${details}
          ${threadsHtml}
          ${resources}
          ${site}
          <section class="obs-block obs-sources" aria-labelledby="src-title">
            <h2 class="obs-h3" id="src-title">How this is known</h2>
            <ul>${n.sourceNotes.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
            <p class="obs-dim">Updated <time datetime="${n.dateUpdated}">${fmtDate(n.dateUpdated)}</time>${(n.tags || []).length ? ` · ${n.tags.map(esc).join(' · ')}` : ''}</p>
          </section>
        </div>
        <nav class="obs-entry-nav" aria-label="Keep exploring">
          <a class="btn btn-ghost obs-btn" href="${BASE}?focus=${esc(n.id)}#map">See it on the map</a>
          <div class="obs-discover" data-discover hidden>${follow}<button type="button" class="btn btn-ghost obs-btn" data-random data-exclude="${esc(n.id)}">Random discovery</button></div>
          <a class="text-link obs-back" href="${BASE}">← Return to the constellation</a>
        </nav>
      </div>
    </article>`;
}

// ───────────────────────── Connections page ─────────────────────────
export function connectionsPage(graph) {
  const { edges, types, byId } = graph;
  const groups = types.map((t) => ({ t, list: edges.filter((e) => e.type === t.id) })).filter((g) => g.list.length);
  const row = (e) => {
    const a = byId.get(e.source); const b = byId.get(e.target);
    return `<li class="obs-conn"><a href="${a.url}">${glyph(a.category)}${esc(a.title)}</a> <span class="obs-conn-verb">${esc(groups.find((g) => g.t.id === e.type).t.label)}</span> <a href="${b.url}">${glyph(b.category)}${esc(b.title)}</a><span class="obs-thread-note">${esc(e.note)}</span></li>`;
  };
  return `
    <section class="obs-section obs-top">
      <div class="obs-wrap">
        ${crumbs([{ url: BASE, label: 'The Observatory' }, { label: 'The Connections' }])}
        <p class="obs-eyebrow">Domain VI</p>
        <h1 class="obs-title obs-title-sm">The Connections</h1>
        <p class="obs-lede">Every thread on the map, grouped by the kind of relationship it records. Each one carries the documented reason it exists. ${edges.length} threads in all.</p>
        <nav class="obs-toc" aria-label="Kinds of connection"><ul>${groups.map((g) => `<li><a href="#rel-${g.t.id}">${esc(g.t.label)} <span class="obs-dim">${g.list.length}</span></a></li>`).join('')}</ul></nav>
        ${groups.map((g) => `<section class="obs-block" id="rel-${g.t.id}" aria-labelledby="rel-${g.t.id}-h">
          <h2 class="obs-h3" id="rel-${g.t.id}-h">${esc(g.t.label[0].toUpperCase() + g.t.label.slice(1))}</h2>
          <ul class="obs-connlist">${g.list.map(row).join('\n          ')}</ul>
        </section>`).join('\n        ')}
        ${discoveryButtons()}
      </div>
    </section>
    ${elsewhere()}`;
}
