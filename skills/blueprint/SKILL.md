---
name: blueprint
description: Use when a project has no docs/blueprint.md yet, when the user wants a fresh overview of the whole project, or when the blueprint picture was changed by hand. Draws the project's blueprint (stack, big parts, features) as an Excalidraw sketch plus a short text.
---

# Blueprint

The blueprint is the one-page picture of a project that the user and Claude agree on. Two files:

- `docs/blueprint.excalidraw`: the sketch. The user may edit it. It is the target.
- `docs/blueprint.md`: the same as short text. The hook gives it to Claude at every session start.

Details of a feature are not drawn here. They go into `/flow`.

Talk to the user briefly, in their language. Write the files in the language of the project's docs.

The drawing script sits in the plugin root, two folders above this skill:

```bash
node <this skill folder>/../../scripts/excalidraw.mjs build <spec.json> docs/blueprint.excalidraw
node <this skill folder>/../../scripts/excalidraw.mjs read docs/blueprint.excalidraw
```

## Which case?

| Situation | Do |
|---|---|
| No `docs/blueprint.md` and code exists | First blueprint |
| No code yet (new project) | Plan blueprint |
| Blueprint exists | Update |

## First blueprint (existing code)

1. Read the project once: folders, entry points, who imports whom, API, data stores, jobs,
   containers, external services, `CLAUDE.md`, ADRs, design docs. Do not guess; ask or leave out.
2. Write a spec into the scratchpad (format below) and build `docs/blueprint.excalidraw`.
3. Places where the code breaks a rule (layers, imports) get `"status": "violation"` (red). Report
   them, do not fix them.
4. Write `docs/blueprint.md` (format below).
5. Ask the user to open the sketch (VS Code extension `pomdtr.excalidraw-editor`, or
   excalidraw.com) and correct it. It becomes the target after their OK.

## Plan blueprint (new project)

Same files, but drawn from the user's idea instead of code. Ask for stack, big parts and the first
features. The code then follows the blueprint.

## Update

1. `read` the sketch and compare it with `docs/blueprint.md` and the code.
2. Tell the user the differences in a few lines (sketch changed by hand, new features, new folders,
   new rule breaks).
3. After the OK: update `docs/blueprint.md`. Rebuild the sketch only if the user says so, because
   it would overwrite their hand changes.

## Spec (the sketch)

A plain sketch from left to right, readable in ten seconds. About 40 labels at most, 1–4 words each.

```json
{
  "title": "my-app – blueprint",
  "tree": {
    "id": "app", "label": "App", "note": "Node 24 · React · Postgres · Docker",
    "children": [
      { "id": "server", "label": "Server", "note": "apps/server", "children": [
        { "id": "s-api", "label": "api", "children": [ { "label": "REST /api/v1" } ] } ] },
      { "id": "web", "label": "Web", "note": "apps/web" },
      { "id": "data", "label": "Data", "children": [ { "id": "pg", "label": "Postgres" } ] },
      { "label": "Features", "children": [ { "label": "Swipe" }, { "label": "Scan" } ] }
    ]
  },
  "links": [ { "from": "s-api", "to": "pg" } ]
}
```

- Level 1 `App` with the stack as `note`. Level 2 the big parts, **Data** (where data lives) and
  **Features** (names only). Level 3 main folders. Level 4 at most a few words.
- `links` are dashed arrows for "talks to". `status: "violation"` draws red.
- Give an `id` only to nodes a link points to.

## `docs/blueprint.md`

Keep it under about 100 lines. The section `## Folders` is read by the hook: a new file outside
these folders is blocked. List each folder as a path in backticks.

```markdown
# Blueprint

Sketch: `blueprint.excalidraw`

## Stack
## Parts            <- big parts and allowed directions (who may use whom)
## Features         <- one line each: name, where its code lives, where its data lives, flow file if drawn
## Folders          <- `apps/server/src/api`, `apps/web/src/components`, `docs`, ... (new files only here)
## Rules            <- project rules that add to the plugin's standards
## Known violations
```

## Rules

- Never build over an existing `docs/blueprint.excalidraw` without the user's OK.
- Do not commit without the user's OK.
