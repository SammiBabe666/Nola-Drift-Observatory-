# Relationships

Relationships are the point of the Observatory. A category says what something *is*;
a relationship says how it *lives* in the world.

## Rules

1. **Every relationship has a documented reason.** The `note` is required and is shown to
   visitors on entry pages, in the panel (as a tooltip) and on the Connections page.
2. **Write it once.** A relationship declared on A automatically appears on B with its inverse
   wording. Writing it on both sides is an error.
3. **No decoration.** Never add a connection to make the map look busier.
4. **Hidden entries hide their threads.** A relationship to a `draft` or `archived` entry is kept
   in the data but not shown. The validator warns about it.

## Format

```json
"relationships": [
  { "id": "op-xy", "type": "runs-on", "note": "A bass engine measured on a real OP-XY." }
]
```

## Types

| `type` | Reads (declaring side) | Reads (other side) | Use when |
| --- | --- | --- | --- |
| `runs-on` | runs on | hosts | software, a plugin or a pack runs on an instrument |
| `requires` | requires | makes possible | it cannot work without the other (firmware, SDK) |
| `modded-with` | is opened up by | opens up | an instrument is modded or extended by a tool |
| `built-with` | is built with | is used to build | material or parts came from the other |
| `records` | records | is recorded by | capture in the signal chain |
| `documents` | documents | is documented by | an archive explains or teaches the other |
| `documented-in` | is documented in | documents | the reverse, declared from the subject's side |
| `contains` | holds | is part of | a larger thing holds a smaller one |
| `expresses` | embodies | is embodied by | a tool or practice embodies an idea |
| `shares-technique` | shares a thread with | shares a thread with | two things share a technique, sound or purpose |

Adding a type: add it to `src/data/relationships/types.json` with `id`, `label` and `inverse`.
Phrase the labels so they read naturally after "This instrument …" or "This idea …",
because that's how entry pages group threads.

## How the map uses them

- Selecting a star lights its threads and the stars at their other ends. Everything else dims.
- Threads within a domain pull stars closer than threads across domains, which keeps the four
  regions readable.
- **Follow a connection** picks one of the current entry's threads at random.
- **↑ / ↓** on the keyboard walk the threads of the selected star one at a time.
