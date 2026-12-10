# Adding an entry

## 1. Decide whether it belongs

An entry belongs in the Observatory when it is:

- **verifiable:** written about on noladrift.com, fx.noladrift.com or a public repository, or stated
  by Nola Drift herself
- **a tool, experiment, idea or piece of preserved knowledge**, not a release, a composition or an
  unannounced project
- **connected** to at least one thing already on the map, for a documented reason (an entry can
  start alone, but the validator will warn)

If something can't be verified, leave it out rather than guessing.

## 2. Create the file

```bash
npm run new-entry -- <category> <id> "<Title>"
# e.g.
npm run new-entry -- instruments po-32-tonic "PO-32 Tonic"
```

Categories: `instruments`, `experiments`, `ideas`, `archives`.
The id becomes the permanent URL (`/observatory/instruments/po-32-tonic/`), so choose it carefully.

You can also copy an existing file in the same folder and change it.

## 3. Fill it in

```json
{
  "id": "po-32-tonic",
  "title": "PO-32 Tonic",
  "category": "instruments",
  "status": "draft",
  "featured": false,
  "shortDescription": "One or two sentences: what it is and what it does in the making.",
  "fullDescription": [
    "First paragraph.",
    "Second paragraph."
  ],
  "details": [
    { "label": "Kind", "text": "Drum machine" },
    { "label": "Role", "text": "…" }
  ],
  "tags": ["pocket operator", "drums"],
  "relationships": [
    { "id": "small-machines", "type": "expresses", "note": "Why this connection exists, in one sentence." }
  ],
  "websiteLinks": [{ "label": "The Altar", "url": "/altar/" }],
  "externalLinks": [{ "label": "Kit on the FX Mic Hub", "url": "https://fx.noladrift.com/works.html" }],
  "image": null,
  "dateUpdated": "2026-12-10",
  "sourceNotes": ["fx.noladrift.com/works.html, read 2026-12-10"]
}
```

Writing tips:

- **Instruments:** what it is and its role in the making. Not a product review or a spec sheet.
- **Experiments:** what was explored, why, which tools, and what was found. Say honestly if it's
  unfinished, and use `"status": "in-progress"` for the badge.
- **Ideas:** stay close to how Nola Drift has expressed them. Don't invent beliefs.
- **Archives:** what is preserved and where to find it.

## 4. Add relationships

Write each relationship **once**, on either entry. It appears on both ends automatically.
Every relationship needs a `type` (see [RELATIONSHIPS.md](RELATIONSHIPS.md)) and a `note`
giving the documented reason.

## 5. Images (optional)

Put the file in `public/images/` and reference it:

```json
"image": { "src": "/observatory/images/po-32.webp", "alt": "What the photo shows", "width": 1200, "height": 800 }
```

Use your own images: dithered gear photos, pixel art, the wordmark. Keep files small
(WebP, under about 200 KB).

## 6. Check and publish

```bash
npm run validate      # fix anything it reports
npm run preview       # look at it on the map
```

When it's right, set `"status": "published"`, update `dateUpdated`, commit and push.
Featured entries are chosen by setting `"featured": true`.

## Updating and removing

- **Updating:** edit the file and set `dateUpdated` to today. That moves it into Recently updated.
- **Removing:** set `"status": "archived"` to hide it while keeping the file, or delete the file.
  The validator lists any relationships that pointed to it so you can remove them too.
- **Renaming:** change `title` freely. Avoid changing `id`, because links to the old URL would break.

## Linking to noladrift.com pages

`websiteLinks` must point to a known route. If a new page is added to the main site, add its
path to `KNOWN_SITE_ROUTES` in `src/validation/validate.mjs`.
