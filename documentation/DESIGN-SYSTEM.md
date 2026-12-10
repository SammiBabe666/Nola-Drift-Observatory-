# Design system

The Observatory is a room inside the existing Nola Drift house, not a new building. It uses
noladrift.com's tokens and fonts and adds only what a star map needs.

**Direction:** gothic celestial cartography, antique astronomical instruments, dark academia,
archive typography. Light is used for navigation, not decoration.

## Colour

From noladrift.com:

| Token | Value | Use |
| --- | --- | --- |
| `--void` | `#09080c` | page background |
| `--char`, `--char-2` | `#16141b`, `#1e1b25` | cards, inputs, panels |
| `--midnight` | `#121833` | the map's sky |
| `--violet`, `--violet-2` | `#241a36`, `#3a2b56` | hover, hero atmosphere |
| `--silver` | `#cfccd8` | body text |
| `--silver-dim` | `#9c98a8` | secondary text |
| `--lavender` | `#b3a6c9` | links |

Observatory additions:

| Token | Value | Use |
| --- | --- | --- |
| `--parchment` | `#e3d3b0` | headings in the Index, numerals, region names on the map, the subtitle |
| `--cyan` | `#8fd3dc` | lit threads, focus rings, Experiments |
| `--magenta` | `#c0679a` | only the "unfinished experiment" badge |

**Category colours, always paired with a shape** so colour is never the only signal:

| Domain | Colour | Shape |
| --- | --- | --- |
| Instruments | silver `#cfccd8` | circle |
| Experiments | pale cyan `#8fd3dc` | diamond |
| Ideas | lavender `#b3a6c9` | four-point star |
| Archives | parchment `#e3d3b0` | square |

## Type

From noladrift.com, loaded by its `site.css`:

- **Grenze Gotisch** (`--f-black`): the Observatory title, entry titles in the panel. Use sparingly.
- **IM Fell** (`--f-serif`): body text and star labels.
- **IM Fell SC** (`--f-sc`): section headings and card titles.
- **Monospace** (`--f-mono`): labels, eyebrows, buttons, the map's region names.

## Light rules

- Stars glow only when they're featured, hovered or selected. Never all of them at once.
- Threads are faint by default. They light up in cyan only for the selected star.
- When something is selected, everything unrelated dims to about 16%.
- No idle animation. The camera glides on selection, and with reduced motion it jumps instead.

## Components

- **Chip** (`.obs-chip`): a domain filter. Pressed means visible. The first press shows only that
  domain; pressing the only visible one shows all again.
- **Panel** (`.obs-panel`): the side panel on desktop and tablet, a bottom sheet under 768px.
  Its top border takes the category colour.
- **Card** (`.obs-card`): a featured or category item. The whole card is the link target.
- **Glyph** (`.obs-glyph-<category>`): the category shape, used wherever the category appears.
- Buttons reuse noladrift.com's `.btn` and `.btn-ghost`.

## Touch and accessibility

- Minimum target size 44px (2.75rem) for every control.
- Visible focus everywhere. The canvas has its own focus ring.
- Body text contrast at least 4.5:1 against its background.
- Map announcements go to an `aria-live` region. The Index carries the same information as the map.

## Don'ts

Generic SaaS dashboards, neon, AI-style space imagery, glowing everything, decorative type for
body text, crowded toolbars.
