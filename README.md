# The Observatory

**A Living Map of Nola Drift**

The Observatory is an interactive, interconnected map of the creative world around
[Nola Drift](https://noladrift.com/): the instruments, experiments, ideas and archives,
and the documented threads between them. It lives at **noladrift.com/observatory/**.

> Some things are never created in isolation. Follow the threads.

This repository is the single source of truth for everything Observatory: content,
code, styles, documentation and tests.

## What's inside

| Domain | What it is | Route |
| --- | --- | --- |
| I. The Constellation | The interactive star map: every entry a star, every relationship a line of light | `/observatory/` |
| II. The Instruments | Machines, tools and software on the Altar | `/observatory/instruments/` |
| III. The Experiments | What was tried, why, with what, and what was found | `/observatory/experiments/` |
| IV. The Ideas | Threads from The Low Way, the Altar and the Field Guide | `/observatory/ideas/` |
| V. The Archives | Guides, references, technical discoveries | `/observatory/archives/` |
| VI. The Connections | Every thread and the documented reason it exists | `/observatory/connections/` |

Every entry has a permanent URL such as `/observatory/experiments/daath/`.

The first collection has **54 entries and 102 threads**. Every one comes from the public
pages of noladrift.com and fx.noladrift.com, or from things Nola Drift stated directly.
Each entry says how it is known.

## Quick start

Needs Node 18 or newer. There are no runtime dependencies.

```bash
npm run preview          # build a standalone copy and open http://localhost:4173/observatory/
npm run validate         # check every entry and relationship
npm test                 # unit tests (no install needed)
npm run build            # production build for noladrift.com → dist/observatory/
npm run check            # validate + check every internal link in the build
```

The browser tests use Playwright (`npm install`, then `npx playwright install chromium`):

```bash
npm run test:e2e
```

## Adding to the map

```bash
npm run new-entry -- experiments tape-loop-study "Tape loop study"
```

This creates a draft in `src/data/entries/experiments/`. Fill it in, add its relationships,
set `"status": "published"`, then run `npm run validate`. The full guide is in
[documentation/ADDING-ENTRIES.md](documentation/ADDING-ENTRIES.md).

The map's layout is worked out from the data each time the page loads, so new entries
and threads find their own place. No code changes are needed.

## Features

- **Constellation:** pan (drag), zoom (scroll, pinch, + and − buttons), tap or click a star to
  light its threads and dim everything else, then jump along threads in the side panel
  (a bottom sheet on phones).
- **Search** across titles, descriptions, categories, tags and related entries, with keyboard support.
- **Filters** by domain. Views are shareable: `?focus=daath`, `?cat=ideas`, `?q=bell`, `?view=list`.
- **List view:** the Index, with the same information as the map. It works without JavaScript.
- **Discovery:** Random discovery, Follow a connection, Explore a category, Recently updated,
  Featured discoveries.
- **Accessible:** keyboard control of the map (← → stars, ↑ ↓ threads, Enter, Esc, + − 0),
  screen-reader announcements, a skip link, visible focus, shapes as well as colours
  for each category, reduced-motion support.
- **Safe content:** the validator refuses duplicate IDs, broken or undocumented relationships,
  missing text, unknown categories, unknown site routes, bad URLs and excluded names.

## Repository layout

```
build.mjs                 static site generator (no dependencies)
src/
  data/
    categories.json       the four content domains
    relationships/types.json  the kinds of thread and how they read in each direction
    entries/<category>/<id>.json  one file per entry
  lib/data.mjs            loads content and builds the graph
  validation/validate.mjs content checks
  templates/              page templates (layout, landing, category, entry, connections)
  client/observatory.js   the constellation engine and discovery features
  styles/observatory.css  the Observatory's styles (uses noladrift.com's design tokens)
public/                   images and other static files, copied into the build
scripts/                  validate, link check, preview server, new-entry scaffold
tests/unit/               node:test unit tests
tests/e2e/                Playwright browser tests (the 15 QA checks)
integration/              files and steps for adding the Observatory to NolaDrift.com
documentation/            architecture, adding entries, relationships, design system, testing
```

## Documentation

- [Architecture](documentation/ARCHITECTURE.md)
- [Adding entries](documentation/ADDING-ENTRIES.md)
- [Relationships](documentation/RELATIONSHIPS.md)
- [Design system](documentation/DESIGN-SYSTEM.md)
- [Integration with NolaDrift.com](documentation/INTEGRATION.md)
- [Testing](documentation/TESTING.md)

## Google Tag Manager (required)

Every Observatory page must include the Nola Drift Google Tag Manager container `GTM-NVW5WT8J`.
When built from NolaDrift.com (`npm run sync-observatory`), the site's own layout adds it. The
fallback production build adds the same tags from `src/templates/layout.mjs`, and standalone
previews leave them out so local testing sends nothing. `npm test` checks it.

## Editorial rules

1. The Observatory belongs to Nola Drift and only records what can be verified.
2. Every connection has a documented reason, written in its `note`.
3. It is a map of tools, ideas and discoveries, not a release catalogue. Named releases,
   compositions and future project names stay out (the validator enforces a list of them).
4. It links to the Altar, Workshop, Low Way, Field Guide, Archive and Sound instead of copying them.
5. Imagination is welcome. It never passes as fact.

© Nola Drift. All rights reserved unless a linked project states its own license.

## Compliance

Self-audited for intellectual property, licensing and trademark issues on 14 December 2026: see [COMPLIANCE_AUDIT.md](COMPLIANCE_AUDIT.md).
