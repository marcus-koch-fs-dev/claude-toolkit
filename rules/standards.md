# Standards

The hook gives these to Claude at every session start and after `/compact`. The "Top rules" also
come with every prompt. A project's `CLAUDE.md` or `docs/blueprint.md` may add to them or
override one.

## Top rules

- Unclear, ambiguous or not doable as asked: stop and tell the user, they decide. Never guess, never work around it silently. Build nothing that was not asked for.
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
- While building, no tests run. The user tries the feature by hand; after their OK, write the tests and run everything the feature touches.
- After 8 commits on a feature branch, ask whether the feature is done.
- New dependency or tool only with the user's OK and an ADR in `docs/adr/` (decision, reason, alternatives).
- Planned work lives in `docs/roadmap.md`, open ideas in `docs/ideas.md`. Nothing from `ideas.md` is built without a decision.
- Never invent a library API. If unsure about a signature, say so.

## Structure

- Placement rule: does the function need React, a store, the browser, the network, files or the database? No → it is pure and goes into `utils` (or `core`), however domain-specific it is.
- Web sorted by kind: `api`, `hooks`, `components`, `utils`, `views`, `layouts`, `config`, `constants`, `i18n`. Inside `hooks`, `components` and `utils`: one subfolder per screen area plus `common`. Flat inside; no atoms/molecules/organisms.
- Dependencies point one way only: `views` → `components` → `hooks` → `api` → `utils`. `config` and `constants` sit at the bottom and import nothing from the app. A test enforces the layer rules.
- Areas do not import each other; `common` imports no area. A view puts areas together and passes one into another as a slot.
- `config/`: start values that can change without logic changes (language, sizes, page sizes, timings). User settings are not config; config only gives their start value.
- `constants/`: fixed values that several files use (storage keys, drag types). A value used by one file stays in that file.
- Query keys live in one file next to the api functions.
- One helper folder only: `utils`, not `lib`.
- No empty folders on stock. A folder is created with its first file.
- Unit tests sit next to their file. `tests/` holds only cross-cutting setup, fixtures and integration tests.
- Each package has a short README: what it is for, how to start it, how to test it.

## Code

- Modern JavaScript/TypeScript (ES2023): `const`, destructuring, spread, `?.`, `??`, `async`/`await`, `.at(-1)`.
- No `for`, `while` or `for await` loops. State from step to step goes into `reduce` or a small recursive function.
- No classes of our own: state lives in factory functions with closures (`createX`). Library classes are fine.
- Single responsibility for functions, modules, hooks and components. Split at about 8 inner functions or 120 lines, or when there are two unrelated pieces of state.
- Pure logic goes into separate, tested functions, away from UI, network, files and database.
- No mutable state at module level. No n² work where a Map, grouping or sorting does it.
- One pattern, one function: when the same logic shows up a second time, it becomes one shared, tested function in `utils`.
- No AI slop: no needless wrappers or abstractions, no boilerplate, no comments that repeat the code. Match the style of the file; reuse existing helpers and config.
- Validate input at the boundary with a schema: API requests and responses, forms, LLM answers, environment variables.
- Secrets only in environment variables, never in code or the repo.
- External services (LLM, mail, storage, ffmpeg, …) only behind an interface, so each can be replaced.
- Strict types, no `any`. Fixed mappings from a union are `Record` maps, not `switch`.
- Guard clauses over nesting. Descriptive names, no abbreviations. Magic values become named constants.
- Never swallow errors. Errors users see are short and clear, no stack traces.
- Exported functions get a 1–2 line doc comment. Don't fight the linter.

## React

- A component shows something. It may call `useQuery`, `useMutation` and `useState` directly. Business logic goes into `utils` as a pure function. One responsibility per component.
- A hook exists only when several files use it or it bundles a larger flow. Never a wrapper around one call. One job per hook, named after it.
- Many hooks in one component means it does too much: split it, or bundle the flow into one hook.
- State as low as possible, as high as needed. A global store only for state the whole app needs, read with narrow selectors. Small `useEffect`/`useState`; don't store what can be derived.
- `memo`, `useMemo`, `useCallback` only where they pay: expensive computations, items of long lists, values an effect depends on. Not everywhere.
- Server data (e.g. TanStack Query) and client state stay separate.
- A component with many props takes one settings object and one `onChange(patch)`.

## UI

- Accessible (WCAG 2.2 AA): labels on every control, enough contrast, full keyboard use.
- Respect `prefers-reduced-motion`. Sizes in `rem`, icons in `em`.
- UI texts through translation keys.

## Tests

- `describe('Topic') > describe('when …') > it('outcome')`, present tense, no "should".
- Arrange, Act, Assert, visibly separated. Unit tests next to their file. Made-up test data only.
- Targeted runs: `vitest related <changed files> --run` plus the e2e spec of the area (`e2e/<area>.spec.ts`). The full suite only before a push.
