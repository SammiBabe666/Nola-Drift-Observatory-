# Testing

## Commands

| Command | What it checks |
| --- | --- |
| `npm run validate` | every entry and relationship (see the list below) |
| `npm test` | unit tests: data model, graph, payload, validator (Node's built-in test runner, no install) |
| `npm run build && node scripts/check-links.mjs` | every internal link in every built page resolves |
| `npm run test:e2e` | browser tests in Chromium at desktop (1440×900), tablet (820×1180) and mobile (390×844) sizes |

The browser tests need `npm install` and `npx playwright install chromium` once. To use an
installed Chrome instead, set `CHROME=/path/to/chrome`.

## What the validator refuses

Duplicate IDs, IDs that don't match their file name, entries in the wrong folder, missing titles,
missing short or full descriptions, invalid categories, invalid statuses, missing source notes,
broken relationships, relationships with no documented reason, relationships written twice,
unknown relationship types, links to unknown noladrift.com routes, invalid external URLs, missing
image files or alt text, and the excluded release and project names. Entries with no connections
are reported as warnings.

## Results: 10 December 2026

- **Validation:** 54 entries (54 public), 0 errors, 0 warnings
- **Unit tests:** 21 of 21 passed
- **Link check:** 60 pages, 0 broken internal links
- **Browser tests:** 18 of 18 passed

| # | QA requirement | Result |
| --- | --- | --- |
| 1 | Homepage navigation: Explore the Drift lists The Observatory (desktop and mobile menu) | pass |
| 2 | Observatory landing page: constellation shows all 54 stars, Index lists all 54 | pass |
| 3 | Every category filter updates the map, the list and the URL, and returns to all | pass |
| 4 | Search by title, tag and description; results show their type; Enter opens | pass |
| 5 | Random discovery opens a real entry | pass |
| 6 | Follow a connection goes to one of the entry's documented threads | pass |
| 7 | All 60 routes return 200 with a single heading | pass |
| 8 | Related-entry navigation in the panel and on entry pages | pass |
| 9 | Map zoom (wheel, buttons) and pan (drag); Reset | pass |
| 10 | Mobile: tap selects, bottom sheet fits the screen, 44px targets, pinch zooms, no sideways scroll, list view; tablet layout | pass |
| 11 | Keyboard: ← → stars, ↑ ↓ threads, Enter opens, Esc clears; skip link first; works without JavaScript | pass |
| 12 | Refreshing entry URLs and map-state URLs keeps the page and the selection | pass |
| 13 | Broken and missing relationships: the validator refuses them (unit tests); unknown `?focus=` falls back to the whole map; unknown entry URLs return 404 | pass |
| 14 | Empty search results explained in the dropdown, on the map and in the list | pass |
| 15 | Reduced motion: the camera jumps instead of gliding; CSS transitions off | pass |
| – | No console errors or failed requests on any page visited | pass |

Visual checks were made from screenshots at 1440, 1280, 820 and 390 pixels wide: landing page,
constellation (whole map and focused), panel and bottom sheet, list view, category page, entry
page, Connections page and the mobile menu.

### Inside NolaDrift.com

The same 18 browser checks also pass against the integrated site, with its real layout, `site.css`,
fonts and `site.js`:

```bash
SERVE_ROOT=/path/to/NolaDrift.com/dist npm run test:e2e
```

Testing inside the site found a real bug, which is now fixed and covered by a check: on phones, the
click that follows a tap landed on the bottom sheet's "Open the full entry" button as soon as the
sheet opened, jumping straight to the entry. The main site's own checks (`npm test`, 103 pages)
and browser check (77 pages at 3 widths) pass as well.

## Not tested here

- Safari and Firefox engines. The code uses only standard Pointer Events, Canvas 2D and
  ResizeObserver. Checking on an iPhone after deploying is recommended.
