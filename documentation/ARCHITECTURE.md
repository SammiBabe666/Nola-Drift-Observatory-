# Architecture

## Principles

- **Same shape as NolaDrift.com.** The main site is plain HTML, CSS and a little JavaScript,
  built by one small Node script. The Observatory works the same way, so it can be dropped in
  without a framework or a dependency.
- **Content separate from presentation.** Everything visitors read lives in `src/data/` as JSON.
  Templates and the client never contain entry text.
- **Pages first, map on top.** Every entry, category and the full Index exist as real HTML pages,
  so they work without JavaScript and for search engines. The constellation is a layer over them.
- **Grows without rewrites.** One file per entry, relationships stored with entries, and a layout
  computed at load time mean the hundredth entry is added the same way as the first.

## Data model

### Entry (`src/data/entries/<category>/<id>.json`)

| Field | Required | Notes |
| --- | --- | --- |
| `id` | yes | lowercase kebab-case; must match the file name; never change it once published (it is the URL) |
| `title` | yes | |
| `category` | yes | one of `instruments`, `experiments`, `ideas`, `archives`; must match the folder |
| `status` | yes | `published`, `in-progress` (shown with an "unfinished experiment" badge), `draft` or `archived` (both hidden) |
| `featured` | yes | `true` puts it in Featured discoveries and gives it a label on the zoomed-out map |
| `shortDescription` | yes | one or two sentences; used on cards, the panel and search |
| `fullDescription` | yes | a list of paragraphs |
| `details` | no | `[{ "label", "text" }]`, such as Kind, Role, Explored, Tools, Status, License |
| `tags` | yes (may be empty) | searchable words |
| `relationships` | yes (may be empty) | see [RELATIONSHIPS.md](RELATIONSHIPS.md) |
| `websiteLinks` | no | `[{ "label", "url" }]` pointing to noladrift.com pages (paths like `/altar/`) |
| `externalLinks` | no | `[{ "label", "url" }]` full https URLs |
| `image` | no | `{ "src", "alt", "width"?, "height"?, "caption"? }`; files go in `public/images/` |
| `dateCreated` | no | `YYYY-MM-DD`, only if known |
| `dateUpdated` | yes | `YYYY-MM-DD`; the day the entry was last checked or changed; drives Recently updated |
| `sourceNotes` | yes | at least one line saying how the information is known |

### Categories (`src/data/categories.json`)

`id`, `label` (singular), `plural`, `numeral` (domain number), `color`, `symbol`, `description`.
A new category needs an entry here, a folder under `entries/`, a colour token and glyph in the
CSS, and a shape in the client (`shape()` in `observatory.js`).

### Relationship types (`src/data/relationships/types.json`)

`id`, `label` (how it reads from the entry that declares it) and `inverse` (how it reads
from the other end).

## Build (`build.mjs`)

1. Load every entry, category and relationship type (`src/lib/data.mjs`).
2. Validate (`src/validation/validate.mjs`). Any error stops the build.
3. Build the graph: public entries only, one edge per relationship, and threads in both
   directions on every entry.
4. Write:
   - `dist/observatory/index.html`: the landing page (constellation, Index, discovery)
   - `dist/observatory/<category>/index.html`: one page per domain
   - `dist/observatory/<category>/<id>/index.html`: one page per entry
   - `dist/observatory/connections/index.html`
   - `dist/observatory/data/observatory.json`: the compact graph and search index for the browser
   - `dist/observatory/data/routes.json`: every generated route
   - `dist/observatory/assets/`: CSS and JS, referenced with a content hash (`?v=`) for safe caching
5. Copy `public/` into `dist/observatory/`.

`--standalone` leaves out the link to the main site's `/css/site.css` and adds a redirect at
`dist/index.html`, for previewing without the rest of noladrift.com.

## Routing

Directory-style URLs (`/observatory/ideas/the-low-way/`) served as `index.html` files. They
work on GitHub Pages and any static host, and refreshing any URL works because every page
exists as a file. Map state lives in the query string (`focus`, `cat`, `q`, `view`), so a
refresh keeps the view.

## Client (`src/client/observatory.js`)

One file, no dependencies.

- **Layout:** a deterministic force simulation. Each domain has an anchor on an ellipse; links
  within a domain pull harder than links across. The same data always gives the same map.
  It runs once at load, in a few milliseconds for hundreds of entries.
- **Rendering:** a 2D canvas, redrawn only when something changes (no idle animation loop).
  The starfield is drawn once to an offscreen canvas. Labels are placed by priority, and a
  label that would collide with one already placed is skipped.
- **Input:** Pointer Events for mouse, pen and touch (drag to pan, two-finger pinch, tap to
  select with a larger touch target), wheel zoom about the cursor, and keyboard control.
- **State:** filters, search and selection drive both the canvas and the Index list, so the
  two views always agree.
- **Discovery:** Random discovery fetches the graph and picks any public entry. Follow a
  connection uses the entry's own documented threads, embedded in its page.
- `window.__observatory` exposes a read-only view of the camera and selection for the
  automated tests.

## Styles (`src/styles/observatory.css`)

On noladrift.com, `site.css` loads first and supplies fonts, the masthead and buttons. The
Observatory stylesheet repeats the main site's tokens and adds zero-specificity `:where()`
fallbacks, so standalone previews look right and the live site's rules always win.
See [DESIGN-SYSTEM.md](DESIGN-SYSTEM.md).

## Performance

- Landing page: one HTML file, one CSS file (22 KB), one JS file (33 KB, 10 KB gzipped) and one JSON
  file (72 KB, 15 KB gzipped, for 54 entries). It loads no web fonts of its own; it uses the site's.
- The graph data is preloaded in the `<head>`, so it downloads alongside the CSS.
- Images use `loading="lazy"` and `decoding="async"`.
- The canvas pixel ratio is capped at 2, and drawing happens only on change.
