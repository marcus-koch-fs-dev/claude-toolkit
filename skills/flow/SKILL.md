---
name: flow
description: Use when the user wants to see, plan or untangle one feature, or before a feature changes its structure. Draws the feature as a UML-like flow (page → component → hook → api → server → store) in Excalidraw, as it is today and as a colored proposal.
---

# Flow

One Excalidraw file per feature: `docs/features/<feature>.excalidraw`. Talk briefly.

## Which feature?

If the user gave none (`/flow` alone), read the `## Features` list in `docs/blueprint.md` and let
the user pick one with buttons (AskUserQuestion). If there is no blueprint, recommend `/blueprint`
first.

The drawing script sits in the plugin root:

```bash
node <this skill folder>/../../scripts/excalidraw.mjs build <spec.json> <out.excalidraw>
node <this skill folder>/../../scripts/excalidraw.mjs read <file.excalidraw>
```

## Steps

1. **As it is.** If `docs/features/<feature>.excalidraw` is missing: read only the files of this
   feature and draw the flow, all gray. If it exists: `read` it, the user may have changed it.
2. **Proposal** (when something changes): write `docs/features/<feature>-proposal.excalidraw`
   with colors. Say in 2–3 lines what changes and why. Wait for the OK.
3. **After the build:** the proposal becomes the new flow, colors back to gray. Delete the
   proposal file. A new feature or folder also goes into `docs/blueprint.md`.

Untangling an old, messy project works the same way: one feature at a time.

## How to draw

Top to bottom: `feature → page → component → hook(s) → api → server → store`, helpers dashed to
the side. Show the way the data takes, not every function: about 8–15 boxes per diagram. A second
diagram in the same file may zoom into one layer (e.g. all hooks) to show what could be merged.

| status | color | meaning |
|---|---|---|
| `same` | gray | stays |
| `new` | green | new |
| `changed` | orange | changes or is merged |
| `removed` | red, dashed | goes away |
| `shared` | blue | shared, used by several features |

```json
{
  "title": "Feature: Swipe",
  "diagrams": [
    { "title": "1. Flow",
      "rows": [
        [ { "id": "c", "kind": "component", "label": "SwipeView", "sub": "photo card" } ],
        [ { "id": "h", "kind": "hook", "label": "useSwipeSession" },
          { "id": "u", "kind": "helper", "label": "format-month", "status": "shared" } ],
        [ { "group": "API (web)", "nodes": [ { "id": "a1", "kind": "api", "label": "save place", "status": "new" } ] } ],
        [ { "id": "d", "kind": "store", "label": "Postgres", "sub": "review_positions" } ]
      ],
      "edges": [ { "from": "c", "to": "h" }, { "from": "h", "to": "u", "dashed": true },
                 { "from": "h", "to": "a1" }, { "from": "a1", "to": "d" } ] }
  ]
}
```

Every box shows its kind as a stereotype (`«hook»`), a label and at most one `sub` line. Stores are
ellipses. A `group` draws a dashed frame. The user may draw by hand; `read` still finds boxes,
colors and arrows.

## Rules

- Never build over an existing flow without the user's OK; proposals go into the `-proposal` file.
- Do not commit without the user's OK.
