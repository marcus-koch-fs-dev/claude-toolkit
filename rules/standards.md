# Standards

The hook gives these to Claude at every session start and after `/compact`. The "Top rules" also
come with every prompt. A project's `CLAUDE.md` or `docs/blueprint.md` may add to them or
override one.

## Top rules

- Unclear request: ask first, plan together, never guess a feature. Build nothing that was not asked for.
- Respect `docs/blueprint.md`: new files only in folders listed there; a new folder, module or dependency is drawn as a proposal (`/flow`) and agreed first.
- Run tests only when the user says so. Typecheck and lint of touched files are fine.
- Never commit or push without the user's OK. One branch per feature (`feature-<topic>`), never work on `main`.
- Plain, boring code: small functions, one job each, no classes of our own, no loops (array methods), no `any`.

## Working

- Create the branch before the first edit. Merge with `git merge --no-ff`, never squash or rebase.
- Conventional Commits (`feat:`, `fix:`, `refactor:`, `docs:`, `test:`, `chore:`), one short title line.
- Rebuilding or restarting the app so the user can try a change is fine. Never delete the user's data.
- Before a merge: code review, fix the findings, run the tests of the changed files and what they affect. All tests before a push.
- Talk to the user briefly: the gist and one question.

## Code

- Modern JavaScript/TypeScript (ES2023): `const`, destructuring, spread, `?.`, `??`, `async`/`await`, `.at(-1)`.
- No `for`, `while` or `for await` loops. State from step to step goes into `reduce` or a small recursive function.
- No classes of our own: state lives in factory functions with closures (`createX`). Library classes are fine.
- Single responsibility for functions, modules, hooks and components. Split at about 8 inner functions or 120 lines, or when there are two unrelated pieces of state.
- Pure logic goes into separate, tested functions, away from UI, network, files and database.
- No mutable state at module level. No n² work where a Map, grouping or sorting does it.
- A pattern that shows up a second time becomes one shared, tested helper.
- Strict types, no `any`. Fixed mappings from a union are `Record` maps, not `switch`.
- Guard clauses over nesting. Descriptive names, no abbreviations. Magic values become named constants.
- Never swallow errors. Errors users see are short and clear, no stack traces.
- Exported functions get a 1–2 line doc comment. Don't fight the linter.

## React

- One responsibility per component; no logic in components.
- One job per hook, named after it. Small `useEffect`/`useState`; don't store what can be derived. Merge hooks that do the same job; make repeated ones generic.
- Server data (e.g. TanStack Query) and client state stay separate.
- A component with many props takes one settings object and one `onChange(patch)`.

## UI

- Accessible (WCAG 2.2 AA): labels on every control, enough contrast, full keyboard use.
- Respect `prefers-reduced-motion`. Sizes in `rem`, icons in `em`.
- UI texts through translation keys.

## Tests

- `describe('Topic') > describe('when …') > it('outcome')`, present tense, no "should".
- Arrange, Act, Assert, visibly separated. Unit tests next to their file. Made-up test data only.
