# Contributing

Thanks for helping with Lumi. The short version: read `AGENTS.md` and `plan/README.md` first, keep a change inside the package that owns it, and run the checks before you open a pull request.

## Setup

Node 22.12 or later and pnpm 9.

```sh
pnpm install
pnpm --dir apps/admin mock   # mock API on 3002
pnpm --dir apps/admin dev    # Admin demo on 5176
```

## Where things go

- `packages/lumi`: data, request, auth and upload services (`src/core`, framework-free), React hooks and providers (`src/react`), definitions and validation (`src/catalog`).
- `packages/ui`: React components and their json-render registry. It never fetches or uploads.
- `packages/admin`: the shell, routing and pages. It uses only the public components of `packages/ui`.
- `/catalog` entry points and `src/core` must not import React or DOM modules; ESLint enforces it.

A component's props, events and slots are defined once, in its package's `/catalog`. The runtime, `lumi-check` and the reference docs all read that definition.

## Before a pull request

```sh
pnpm lint && pnpm typecheck && pnpm test && pnpm check:schema
pnpm e2e                    # one key browser path per app
```

- Add a test for a behaviour you fix or add; tests fail on unexpected `console.error` output.
- After changing a Catalog definition or a public export, regenerate the reference docs: `pnpm -F @duxweb/lumi-site generate && pnpm gen:llms`. Hand-written guides live in `apps/site/src/content/docs/guide`; `pnpm -F @duxweb/lumi-site check` validates their code examples.
- Describe user-visible changes with `pnpm changeset`.
- Source comments are in English.

`pnpm verify:ci` runs the checks in `ci.yml`. Run `pnpm e2e:full --retries=0` separately for the entire browser suite without retries.

GitHub reports lint and source checks, TypeScript, unit tests and build checks separately. The same reusable workflow runs for pull requests and `main`, and gates stable-tag publishing. A `main` push whose head commit starts with `chore(release):` skips the four branch checks. The tag still runs them.

Prepare versions with `pnpm run version`. Review the changes, push them to `main`, then push the matching `v<major>.<minor>.<patch>` tag. `Publish` runs the shared CI checks, validates all five versions, consumed changesets and main ancestry, then rebuilds the packages, publishes through Changesets and creates a GitHub Release. Ordinary branch pushes never publish npm packages.

The separate manual E2E workflow in `e2e.yml` uses the same pinned Playwright image as `visual-baselines.yml`. The tag workflow does not run browser tests. To update Linux screenshots, run the manual Visual baselines workflow, inspect its artifact and commit the complete `*-linux.png` set. The full E2E workflow compares committed baselines.

Pages deploys independently for matching pushes to `main`. See the [distribution review](docs/release-license-review.md#pages-site-and-browser-demo) for the website and browser demo checks.
