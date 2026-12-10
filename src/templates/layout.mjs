// Shared page frame: head, the Nola Drift masthead (mirroring noladrift.com's
// navigation, with The Observatory added under "Explore the Drift"), and footer.

export const esc = (s = '') => String(s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

export const SITE = 'https://noladrift.com';

// Google Tag Manager: the one container for every Nola Drift page. Production builds include
// it (built from NolaDrift.com, its own layout adds the same tags); standalone previews don't,
// so local testing never sends data. Official snippet: script high in <head>, noscript right
// after <body>.
export const GTM_ID = 'GTM-NVW5WT8J';
// Consent defaults (Google Consent Mode v2), identical to NolaDrift.com's: they must run before
// GTM. The banner itself is the main site's /js/consent.js.
export const CONSENT_DEFAULTS = `<!-- Consent defaults: must run before Google Tag Manager (see /js/consent.js) -->
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}
gtag('consent','default',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',wait_for_update:500,region:['AT','BE','BG','HR','CY','CZ','DK','EE','FI','FR','DE','GR','HU','IE','IT','LV','LT','LU','MT','NL','PL','PT','RO','SK','SI','ES','SE','IS','LI','NO','GB','CH']});
gtag('consent','default',{analytics_storage:'granted',ad_storage:'granted',ad_user_data:'granted',ad_personalization:'granted'});
(function(m){if(m){var v=m[1];gtag('consent','update',{analytics_storage:v,ad_storage:v,ad_user_data:v,ad_personalization:v});}})(document.cookie.match(/(?:^|;\\s*)nd_consent=(granted|denied)/));</script>`;
export const gtmHead = (id = GTM_ID) => `${CONSENT_DEFAULTS}
<!-- Google Tag Manager -->
<script>(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
})(window,document,'script','dataLayer','${id}');</script>
<!-- End Google Tag Manager -->`;
export const gtmBody = (id = GTM_ID) => `<!-- Google Tag Manager (noscript) -->
<noscript><iframe src="https://www.googletagmanager.com/ns.html?id=${id}"
height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>
<!-- End Google Tag Manager (noscript) -->`;

// Mirrors `nav` in NolaDrift.com/src/data/site.mjs, plus The Observatory.
export const NAV = [
  { path: '/drift/', label: 'The Drift' },
  { path: '/artist/', label: 'The Artist' },
  { path: '/sound/', label: 'The Sound' },
  { path: '/discography/', label: 'Discography' },
  {
    id: 'explore', label: 'Explore the Drift', items: [
      { path: '/field-guide/', label: 'The Field Guide', note: 'the reference manual' },
      { path: '/observatory/', label: 'The Observatory', note: 'the living map' },
      { path: '/the-low-way/', label: 'The Low Way', note: 'the philosophy' },
      { path: '/altar/', label: 'The Altar', note: 'the instruments' },
      { path: '/workshop/', label: 'The Workshop', note: 'what she builds' },
      { path: '/tarot/', label: 'The Tarot Room', note: 'draw three cards' },
      { path: '/daily/', href: 'https://daily.noladrift.com/', label: 'Daily Drift', note: 'an omen a day' },
      { path: '/archive/', label: 'The Archive', note: 'everything left behind' },
    ],
  },
  { path: '/contact/', label: 'Contact' },
];

// When built from NolaDrift.com (build.mjs --site-data=…/src/data/site.mjs), the main site's own
// nav is used so the two can never drift apart; The Observatory is added if it isn't there yet.
let activeNav = NAV;
export function useSiteNav(nav) {
  if (!Array.isArray(nav) || !nav.length) return;
  const copy = nav.map((i) => (i.items ? { ...i, items: [...i.items] } : { ...i }));
  const group = copy.find((i) => i.items && i.id === 'explore') || copy.find((i) => i.items);
  if (group && !group.items.some((s) => s.path === '/observatory/')) {
    const at = group.items.findIndex((s) => s.path === '/field-guide/');
    group.items.splice(at + 1, 0, { path: '/observatory/', label: 'The Observatory', note: 'the living map' });
  }
  activeNav = copy;
}

function navHtml() {
  return activeNav.map((item) => {
    if (!item.items) return `<a href="${item.href || item.path}">${esc(item.label)}</a>`;
    const links = item.items.map((s) => {
      const here = s.path === '/observatory/';
      return `<li><a href="${s.href || s.path}"${here ? ' aria-current="page"' : ''}>${esc(s.label)}${s.note ? `<span class="nav-note">${esc(s.note)}</span>` : ''}</a></li>`;
    }).join('');
    return `<details class="nav-d nav-group is-here"><summary class="nav-sum">${esc(item.label)}<span class="nav-caret" aria-hidden="true"></span></summary><ul class="nav-sub">${links}</ul></details>`;
  }).join('\n        ');
}

const SHARE_IMAGE = `${SITE}/images/og-nola-drift.jpg`;
const SHARE_ALT = 'The Nola Drift blackletter wordmark, Nola above drift, in distressed black letters on white';

// Descriptions must be 50–300 characters on noladrift.com; short ones get a closing phrase.
export function fitDescription(d) {
  let out = String(d || '').trim();
  if (out.length < 50) out = `${out} Part of the Observatory, a living map of Nola Drift.`;
  return out.length > 300 ? out.slice(0, 297).replace(/\s+\S*$/, '') + '…' : out;
}

function structuredData(title, desc, path, trail) {
  const url = SITE + path;
  const graph = [{ '@type': 'WebPage', '@id': url + '#page', url, name: title, description: desc, inLanguage: 'en',
    isPartOf: { '@type': 'WebSite', '@id': SITE + '/#page', name: 'Nola Drift', url: SITE + '/' } }];
  if (trail && trail.length) {
    graph.push({ '@type': 'BreadcrumbList', itemListElement: [{ name: 'Nola Drift', path: '/' }, ...trail]
      .map((x, i) => ({ '@type': 'ListItem', position: i + 1, name: x.name, item: SITE + x.path })) });
  }
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c');
}

export function page({ title, description, path, body, assets, standalone, bodyClass = '', extraHead = '', trail = [] }) {
  const fullTitle = title === 'The Observatory' ? 'The Observatory · A Living Map of Nola Drift' : `${title} · The Observatory · Nola Drift`;
  description = fitDescription(description);
  return `<!doctype html>
<html lang="en" class="no-js">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  ${standalone ? '' : gtmHead()}
  <title>${esc(fullTitle)}</title>
  <meta name="description" content="${esc(description)}">
  <link rel="canonical" href="${SITE}${path}">
  <meta name="color-scheme" content="dark">
  <meta name="theme-color" content="#09080c">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Nola Drift">
  <meta property="og:title" content="${esc(fullTitle)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${SITE}${path}">
  <meta name="robots" content="index, follow, max-image-preview:large">
  <meta property="og:locale" content="en_US">
  <meta property="og:image" content="${SHARE_IMAGE}">
  <meta property="og:image:secure_url" content="${SHARE_IMAGE}">
  <meta property="og:image:type" content="image/jpeg">
  <meta property="og:image:alt" content="${SHARE_ALT}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(fullTitle)}">
  <meta name="twitter:description" content="${esc(description)}">
  <meta name="twitter:image" content="${SHARE_IMAGE}">
  <meta name="twitter:image:alt" content="${SHARE_ALT}">
  <script type="application/ld+json">${structuredData(fullTitle, description, path, trail)}</script>
  <script>document.documentElement.classList.replace('no-js','js')</script>
  ${standalone ? '' : '<link rel="stylesheet" href="/css/site.css">'}
  <link rel="stylesheet" href="${assets.css}">
  <link rel="preload" href="${assets.data}" as="fetch" crossorigin>
  ${extraHead}
</head>
<body class="obs ${bodyClass}">
  ${standalone ? '' : gtmBody()}
  <a class="skip obs-skip" href="#main">Skip to content</a>
  <header class="masthead">
    <div class="masthead-in">
      <a class="logo obs-logo" href="/" aria-label="Nola Drift, home"><span class="obs-logo-mark">Nola Drift</span><span class="obs-logo-sub">haunted comfort music</span></a>
      <button class="menu-btn" type="button" aria-expanded="false" aria-controls="site-nav" data-obs-menu>Menu</button>
      <nav class="site-nav" id="site-nav" aria-label="Main">
        ${navHtml()}
      </nav>
    </div>
  </header>
  <main id="main" tabindex="-1">
${body}
  </main>
  <footer class="obs-footer">
    <p class="obs-footer-line">The Observatory is part of <a href="/">Nola Drift</a> · The Static Oracle · Cincinnati, Ohio</p>
    <p class="obs-footer-line"><a href="#" data-consent-open>privacy choices</a></p>
    <p class="obs-footer-line obs-dim">Every star here is documented. Imagination is welcome; it never passes as fact.</p>
  </footer>
  <script src="${assets.js}" defer></script>
  ${standalone ? '' : '<script src="/js/consent.js" data-theme="dark" defer></script>'}
</body>
</html>
`;
}
