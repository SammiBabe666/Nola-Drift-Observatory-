# Integrating the Observatory into NolaDrift.com

The Observatory is built here and published at **noladrift.com/observatory/** by the main site
(repository `SammiBabe666/NolaDrift.com`, GitHub Pages, built by `build.mjs`).

> **Status:** these steps have not been applied to NolaDrift.com yet. The Observatory repository
> is complete and tested, but noladrift.com does not have an `/observatory/` page until the steps
> below are done in the main site's repository.

## What the main site gets

- `/observatory/` and every page under it, as static files
- **The Observatory** in the **Explore the Drift** menu, straight after The Field Guide
  (the menu grouping already exists on the live site)
- a discovery link on the home page
- links from the Observatory to the Altar, Workshop, Low Way, Field Guide, Archive and Sound.
  Nothing from those pages is copied.

## Steps (in the NolaDrift.com repository)

### 1. Add the sync script

Copy `integration/sync-observatory.mjs` from this repository to `scripts/sync-observatory.mjs`
and add a script to `package.json`, next to `sync-hub` and `sync-field-guide`:

```json
"sync-observatory": "node scripts/sync-observatory.mjs"
```

### 2. Add The Observatory to the menu

In `src/data/site.mjs`, inside the `explore` group's `items`, after The Field Guide:

```js
{ path: '/field-guide/', label: 'The Field Guide', note: 'the reference manual' },
{ path: '/observatory/', label: 'The Observatory', note: 'the living map' },   // ← add
{ path: '/the-low-way/', label: 'The Low Way', note: 'the philosophy' },
```

No other menu item is renamed or removed.

### 3. Add the home page link

Place the snippet from `integration/homepage-link.html` under the two doors on the home page
(its content lives in `src/content/`). It uses the existing `.text-link` style.

### 4. Pull in the Observatory and build

```bash
# once: clone the Observatory next to NolaDrift.com
git clone https://github.com/SammiBabe666/Nola-Drift-Observatory-.git ../Nola-Drift-Observatory-

npm run sync-observatory   # builds it with the site's own nav, copies it to public/observatory/
npm run build              # the site's normal build (public/ is published as-is)
npm run check
npm run preview            # open /observatory/
```

Commit `public/observatory/` along with the other changes and push. The existing deploy workflow
publishes it.

**Check this once:** the sync script assumes `public/` is copied into the site's output as-is, the
same way `public/css/site.css` becomes `/css/site.css`. If the site's checks flag the new pages
(for example a sitemap or link checker that lists pages explicitly), add `/observatory/` there.

### 5. Updating the Observatory later

Edit entries in this repository, push, then in NolaDrift.com run `npm run sync-observatory`,
commit and push.

Optional, to make it automatic: in `.github/workflows/deploy.yml`, before the build step, check
out the Observatory and run the sync:

```yaml
      - uses: actions/checkout@v4
        with:
          repository: SammiBabe666/Nola-Drift-Observatory-
          path: observatory-src
      - run: OBSERVATORY_DIR=observatory-src node scripts/sync-observatory.mjs
```

## Optional cross-links (recommended)

These help visitors find the map from the pages it draws on. Each one is a single link.

| Page | Link to |
| --- | --- |
| The Altar | `/observatory/instruments/`, "see the instruments on the map" |
| The Workshop | `/observatory/experiments/` |
| The Low Way | `/observatory/ideas/the-low-way/` |
| The Archive | `/observatory/archives/` |
| The Field Guide, chapter VI | `/observatory/`, in the chapter's "elsewhere in the drift" links only. The chapter text itself stays exactly as written. |

## How the pages fit the site

- Pages link `/css/site.css` first, so they get the site's fonts, masthead and buttons, and then
  `/observatory/assets/observatory.css`.
- The masthead is built from the site's own `nav` (passed by the sync script), so a menu change on
  the main site appears on the Observatory the next time it is synced.
- Canonical URLs, Open Graph tags, `theme-color` `#09080c` and the dark colour scheme match the site.
