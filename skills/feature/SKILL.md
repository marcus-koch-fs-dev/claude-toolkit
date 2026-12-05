---
name: feature
description: Use when the user starts a new feature or a larger change, in any project. One entry point that reads the blueprint, brainstorms, draws the flow, plans, builds and reviews while protecting the architecture.
---

# Feature

A wrapper: it calls other skills in a fixed order. Call each one with the Skill tool when you
reach its step. The user's rules (plugin standards, `CLAUDE.md`, `docs/blueprint.md`) win over
every step, also over what a called skill says. Talk briefly.

Create one todo per step.

1. **Blueprint.** Read `docs/blueprint.md`. If it is missing, run `blueprint` first.
2. **Branch.** Create `feature-<topic>` from `main`. The hook knows the feature by this name.
3. **Brainstorm** with `superpowers:brainstorming`. Read only the files the feature touches.
4. **Flow.** Run `flow` for this feature: as it is, then the colored proposal. Wait for the OK.
5. **Plan** with `superpowers:writing-plans`. Every new file goes into a folder from the blueprint.
6. **Build.** Run tests only when the user says so.
7. **Review** with `code-review`. Also check: new files and imports match blueprint and flow.
8. **Close.** Flow back to gray, blueprint updated. Tell the user what to try by hand. Recommend
   `/compact` or a new session.

For a very small change (a few lines, one file, no structure change) say so and skip steps 3–5.
