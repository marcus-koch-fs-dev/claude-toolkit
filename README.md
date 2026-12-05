# claude-toolkit

A Claude Code plugin that keeps your architecture and your coding standards alive in every
project, also in long sessions.

- **Your standards come with the plugin.** Write them once in `rules/standards.md`. Hooks give
  them to Claude again and again, so they do not fade when the context grows.
- **A blueprint per project.** One Excalidraw sketch: stack, big parts, features.
- **A flow per feature.** UML-like, top to bottom, as it is and as a colored proposal.
- **A guard.** Claude cannot create a file outside the folders of the blueprint.

## Skills (you call them)

| Command | What it does |
|---|---|
| `/blueprint` | Reads the project once and draws `docs/blueprint.excalidraw` + `docs/blueprint.md` (stack, parts, features, folders). Call it again any time: it compares code and sketch and shows what changed. For a new project it draws the plan before the code. |
| `/flow [feature]` | Draws one feature as a flow (`docs/features/<feature>.excalidraw`): page → component → hook → api → server → store. Then a proposal with colors. Without a name you pick the feature from a list. |
| `/feature <topic>` | The whole way for a new feature: blueprint → branch → brainstorm → flow → plan → build → review → close. |

## Hooks (they run by themselves)

| When | File | What it does |
|---|---|---|
| Session start, also after `/compact` | `hooks/context.mjs` | Gives Claude `rules/standards.md`, the project's `docs/blueprint.md` and the flow of the current feature (taken from the branch name `feature-<name>`). No blueprint yet → recommends `/blueprint`. |
| Every prompt | `hooks/context.mjs` | Gives Claude the "Top rules" again (a few lines). |
| Before Claude writes a new file | `hooks/guard.mjs` | Blocks the file if its folder is not in `## Folders` of `docs/blueprint.md`. Changing existing files is always fine. |
| End of an answer | `hooks/recommend.mjs` | Tells you: uncommitted changes → `/code-review`; long session → `/compact`. Once per session. |

Hooks cannot run a skill. They give text to Claude, show a hint to you, or block a step.

## Colors in the pictures

gray stays · green new · orange changes · red dashed goes away · blue shared

## Install

Needs Node.js 18 or newer. No npm packages.

```
/plugin marketplace add <github-user>/claude-toolkit
/plugin install claude-toolkit@claude-toolkit
```

Restart Claude Code. Open the pictures in VS Code with the extension `pomdtr.excalidraw-editor`,
or on excalidraw.com. `/feature` works best with the `superpowers` plugin (brainstorming, plans).

## Update

Change a file, raise `version` in `.claude-plugin/plugin.json`, push. Then on each machine:

```
/plugin marketplace update claude-toolkit
```

## Change or extend

- **Standards:** edit `rules/standards.md`. The `## Top rules` section comes with every prompt,
  so keep it short. A project can add rules in its `CLAUDE.md` or in `docs/blueprint.md`.
- **A skill:** add `skills/<name>/SKILL.md` with `name` and `description` (Claude decides from the
  description when to use it). A skill can call other skills by naming them in its steps.
- **A hook:** add a `.mjs` file in `hooks/` and register it in `hooks/hooks.json`. Shared helpers
  are in `hooks/lib.mjs`. Paths use `${CLAUDE_PLUGIN_ROOT}`.

## Layout

```
.claude-plugin/     plugin.json (name, version), marketplace.json (for /plugin)
rules/standards.md  your coding and working standards
skills/blueprint/   /blueprint
skills/flow/        /flow
skills/feature/     /feature
hooks/              hooks.json + context, guard, recommend, lib
scripts/            excalidraw.mjs: draws and reads the pictures
```
