<p align="center">
  <img src="./.github/assets/readme/hero.svg" alt="Lumi — JSON-driven React admin apps built for AI" width="100%" />
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@duxweb/lumi"><img src="https://img.shields.io/npm/v/%40duxweb%2Flumi?color=18181b" alt="npm version" /></a>
  <a href="https://github.com/duxweb/lumi/actions/workflows/ci.yml"><img src="https://github.com/duxweb/lumi/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-18181b" alt="MIT license" /></a>
</p>

<p align="center">
  <a href="https://duxweb.github.io/lumi/en/">Website</a> ·
  <a href="https://duxweb.github.io/lumi/guide/">Docs (中文)</a> ·
  <a href="https://duxweb.github.io/lumi/demo/">Live demo</a> ·
  <a href="https://duxweb.github.io/lumi/playground/">Playground</a>
</p>

<p align="center"><strong>English</strong> · <a href="./README.zh-CN.md">简体中文</a></p>

---

## Live Preview

<a href="https://duxweb.github.io/lumi/demo/">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./.github/assets/readme/dashboard-en-dark.png" />
    <img src="./.github/assets/readme/dashboard-en-light.png" alt="Lumi Admin operations dashboard in light and dark themes with navigation, metrics, charts and order status" width="100%" />
  </picture>
</a>

<p align="center">Real Lumi Admin running with unified light and dark surface tokens. <a href="https://duxweb.github.io/lumi/demo/">Try it in your browser</a> — local mock data, no sign-in required.</p>

---

## What Lumi Is & How It Works

**Lumi** is a React framework for admin applications built directly on native [json-render](https://json-render.dev). Your backend serves pages, menus, and data over JSON/HTTP; Lumi provides the components, application services, and complete Admin shell. Developers and AI coding agents work against the exact same Zod component Catalog and validation rules.

Serve the **prebuilt Admin base** (`dist/base/`) with zero frontend build step, or import the layered packages directly into your own React application.

### Core Capabilities

- **Native `json-render` Foundation.** Uses upstream Spec, Catalog, Registry, and StateStore directly—never translates another page protocol. Unified `LumiUI` + `LumiAdmin` Zod catalogs power both runtime validation and framework-free `/catalog` Node.js tooling.
- **Slimmed 4.8 MB Prebuilt Admin Base.** `dist/base/` has been reduced from **10.7 MB → 4.8 MB** by cutting the icon barrel from **6.0 MB → 134 KB** and lazily loading heavy modules (`LumiMarkdown`, `LumiImportDialog`, `LumiDesigner`, `LumiKanban`, `LumiScheduleCalendar`, `LumiSkuEditor`, `LumiArticle`) with retryable chunk error boundaries.
- **Fast Scoped Permissions & Shell Isolation.** `WeakMap`-backed `$can` permission caching paired with scoped `useSpecAccess` eliminates redundant checks in nested Specs, while `useShellChrome` isolates static shell chrome from sidebar search keystrokes.
- **AI UI Bridge & Agent Tooling.** Built-in `ui_snapshot` inspection, portal controls, exact `id` targeting, `rowId` table action triggers, stacked `registerState`, and automatic `lumi:data-mutated` refresh—plus the `lumi-check` CLI for schema discovery and pre-flight validation.
- **Architectural UI Craft.** Unified dark/light surface ladder (`--lumi-surface-workspace`), 48px aligned shell headers, `LumiSelect` localized empty/loading states, `LumiCascader` empty & stale-value clear, `LumiEmpty`, guarded routed drawers, forms with async validation and unsaved-change guards, and optional VChart visualizations.

---

## Architecture & Pipeline

<p align="center">
  <img src="./.github/assets/readme/pipeline.svg" alt="Lumi runtime and AI authoring pipeline from JSON Spec through Zod Catalog and Admin Runtime to AI UI Bridge" width="100%" />
</p>

---

## Quick Start

### Option 1: Serve the Prebuilt Admin Base (No Build Step)

Drop two tags into your backend's HTML template—no Node.js installation or bundler required:

```html
<link
  rel="stylesheet"
  href="https://cdn.jsdelivr.net/npm/@duxweb/lumi-admin@0.1.0/dist/base/lumi-admin.css"
/>
<div id="app"></div>
<script
  type="module"
  src="https://cdn.jsdelivr.net/npm/@duxweb/lumi-admin@0.1.0/dist/base/lumi-admin.js"
  data-config="/config.json"
></script>
```

> In mainland China, replace `https://cdn.jsdelivr.net/npm/` with `https://s4.zstatic.net/npm/` ([Zstatic](https://s4.zstatic.net)) in both URLs. For intranet or offline deployments, self-host `dist/base/`; see the [deployment guide](https://duxweb.github.io/lumi/guide/deployment/).

`config.json` points to your backend API and `manifest.json`. The manifest defines menus and routes, and each route loads a JSON Spec or plain ES module. See the [getting started guide](https://duxweb.github.io/lumi/guide/getting-started/), [backend contract](https://duxweb.github.io/lumi/guide/backend/), and [base example](./examples/base-admin/).

### Option 2: Scaffold a React Project

With Node.js 22.12+ and pnpm:

```sh
pnpm create @duxweb/lumi my-app --pm pnpm
cd my-app
pnpm dev
```

The starter includes Lumi services, Lumi UI, a native Spec, a shared Catalog, and the Lumi AI skill. Add `@duxweb/lumi-admin` when you need the full Admin shell.

### Minimal JSON Page Spec

Save as `page.json`. The card reads its title from native state; clicking the button triggers `setState`:

```json
{
  "state": { "title": "Hello, Lumi" },
  "root": "home",
  "elements": {
    "home": {
      "type": "Card",
      "props": { "title": { "$state": "/title" } },
      "children": ["button"]
    },
    "button": {
      "type": "Button",
      "props": { "label": "Update title" },
      "on": {
        "press": {
          "action": "setState",
          "params": { "statePath": "/title", "value": "Updated from JSON" }
        }
      },
      "children": []
    }
  }
}
```

### Author & Validate with AI (`lumi-check`)

Inspect the Catalog, describe component props as JSON Schema, and validate specs against the exact same definitions used at runtime:

```sh
pnpm dlx @duxweb/lumi-check catalog
pnpm dlx @duxweb/lumi-check describe Card
pnpm dlx @duxweb/lumi-check page.json
```

Pass `--catalog ./catalog.mjs` for custom components and actions. The scaffold ships the [Lumi skill](./packages/create/ai/SKILL.md) for coding agents.

---

## Packages

| Package | Role | Key Exports |
| --- | --- | --- |
| [`@duxweb/lumi`](https://www.npmjs.com/package/@duxweb/lumi) | Application services, hooks, providers, Spec loaders, `$can` cache & validation | `LumiProvider`, `LumiSpecPage`, `useSpecAccess`, `/catalog` |
| [`@duxweb/lumi-ui`](https://www.npmjs.com/package/@duxweb/lumi-ui) | Owned React components, native UI registry, compiled CSS, lazy markdown & charts | `uiRegistry`, `LumiSelect`, `LumiEmpty`, `/catalog`, `/charts` |
| [`@duxweb/lumi-admin`](https://www.npmjs.com/package/@duxweb/lumi-admin) | Admin shell, routing, page patterns, AI UI Bridge & 4.8 MB prebuilt base | `createAdmin`, `mountAdmin`, `adminCatalog`, `dist/base/` |
| [`@duxweb/lumi-check`](https://www.npmjs.com/package/@duxweb/lumi-check) | Framework-free CLI & library for Catalog lookup and Spec validation | `lumi-check`, `getCatalog`, `describeComponent` |
| [`@duxweb/create-lumi`](https://www.npmjs.com/package/@duxweb/create-lumi) | React project scaffolder with shared Catalog and Lumi AI skill | `pnpm create @duxweb/lumi` |

> All `/catalog` subpaths are framework-free and run in Node.js without React for CLI tools and server-side validation.

---

## Documentation & Resources

| Resource | Description |
| --- | --- |
| [Documentation](https://duxweb.github.io/lumi/guide/) | Setup, backend APIs, configuration, and deployment (Simplified Chinese) |
| [Components](https://duxweb.github.io/lumi/components/) | Component props, events, slots, and interactive previews |
| [Playground](https://duxweb.github.io/lumi/playground/) | Edit, validate, render, and share native JSON Specs |
| [Live Demo](https://duxweb.github.io/lumi/demo/) | Full Admin with browser-local mock data |
| [Examples](./examples/) | Prebuilt base (`base-admin`), compiled host (`foundation-admin`), and React demos |
| [Architecture & Review](./docs/core-review.zh-CN.md) | Performance benchmarks, bundle optimization, and security review |

### AI Agent Skill

Install the Lumi skill into Claude Code, Cursor, Codex, Antigravity, or any Agent Skills client:

```sh
npx skills add duxweb/lumi --skill lumi
```

### Local Monorepo Development

Requires Node.js 22.12+ and pnpm 9.15.4:

```sh
git clone https://github.com/duxweb/lumi.git
cd lumi
pnpm install
pnpm site:dev
```

Opens locally at `http://127.0.0.1:5179`. See [CONTRIBUTING.md](./CONTRIBUTING.md) and [plan/README.md](./plan/README.md) for package boundaries, E2E suites, and release checks.

## License

[MIT](./LICENSE) · DuxWeb

See the [third-party inventory](./docs/license-inventory.md) and [release review](./docs/release-license-review.md) for bundled assets, dependency notices and unresolved version checks.
