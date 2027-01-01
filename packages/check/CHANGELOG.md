# @duxweb/lumi-check

## 0.3.0

### Patch Changes

- Updated dependencies [999912b]
- Updated dependencies [b1405af]
  - @duxweb/lumi-ui@0.3.0
  - @duxweb/lumi-admin@0.3.0
  - @duxweb/lumi@0.3.0

## 0.2.2

### Patch Changes

- 4e78630: Add independent `striped`, `columnDividers` and `headerBold` options to ListPage, DataGrid and Table for alternating row backgrounds, vertical column separators and bold headers. All three default to `false`, preserving existing tables.

  Add `hoverHighlight` to ListPage, DataGrid and Table for high-contrast data row hover in light and dark modes. It defaults to `false`, preserving normal hover without changing headers or footers.

  Allow a ListPage Spec to omit its title and state path. Keep panel filter labels, icons and counts together in narrow toolbars.

  Add column emphasis, default alignment, number and percentage formatting, and optional page and grand totals to Table, DataGrid and ListPage. Summarize decimal values before rounding and allow ListPage Specs to load matching totals through the existing table aggregate request.

- Updated dependencies [e4e972e]
- Updated dependencies [4e78630]
- Updated dependencies [b328849]
  - @duxweb/lumi@0.2.2
  - @duxweb/lumi-ui@0.2.2
  - @duxweb/lumi-admin@0.2.2

## 0.2.1

### Patch Changes

- Ship bookshelf, content-list and search components, improve workspace navigation, table controls and empty states, and preserve the app basename while sorting and paging.
- Updated dependencies
  - @duxweb/lumi@0.2.1
  - @duxweb/lumi-ui@0.2.1
  - @duxweb/lumi-admin@0.2.1

## 0.2.0

### Patch Changes

- Updated dependencies
  - @duxweb/lumi-admin@0.2.0
  - @duxweb/lumi-ui@0.2.0
  - @duxweb/lumi@0.2.0

## 0.1.11

### Patch Changes

- Updated dependencies
- Updated dependencies [f59196a]
- Updated dependencies
- Updated dependencies [f59196a]
  - @duxweb/lumi-admin@0.1.11
  - @duxweb/lumi-ui@0.1.11
  - @duxweb/lumi@0.1.11

## 0.1.10

### Patch Changes

- Updated dependencies
  - @duxweb/lumi-ui@0.1.10
  - @duxweb/lumi-admin@0.1.10
  - @duxweb/lumi@0.1.10

## 0.1.9

### Patch Changes

- Update the fixed Lumi release group. Pin the free icon peer and React starter to 4.3.3 and rebuild Admin with react-remove-scroll-bar 2.3.9. Both archives include their MIT notices. Keep the bundled license review with the Admin assets and verify the selected license options and source evidence during packaging.
- Updated dependencies
  - @duxweb/lumi@0.1.9
  - @duxweb/lumi-ui@0.1.9
  - @duxweb/lumi-admin@0.1.9

## 0.1.8

### Patch Changes

- Improve stream cancellation, request lifecycles and on-demand icon loading. Include third-party notices and verify the published package contents.
- Updated dependencies
  - @duxweb/lumi@0.1.8
  - @duxweb/lumi-ui@0.1.8
  - @duxweb/lumi-admin@0.1.8

## 0.1.7

### Patch Changes

- Sync workspace package versions to `0.1.7`.

## 0.1.6

### Patch Changes

- Sync workspace package versions to `0.1.6`.

## 0.1.5

### Patch Changes

- Sync Catalog schema with `Table` `kind: "metrics"` columns and workspace version `0.1.5`.

## 0.1.4

### Patch Changes

- Sync Catalog schema with `aiReference` on `DataGrid`/`ListPage`, `EntityCell` `imageFit`/`imageRatio`, and workspace version `0.1.4`.

## 0.1.3

### Patch Changes

- Sync Catalog schema with `ListPage` `summary` slot and workspace version `0.1.3`.

## 0.1.2

### Patch Changes

- Update Catalog schemas for `ChoiceMatrix`, `RichText` AI/Markdown options, and `Tabs` visibility props.

## 0.1.1

### Patch Changes

- 43a2a8c: Add what a database-backed menu needs. Tree takes `draggable` and emits `move` with `{ id, parentId, beforeId }` (bind `moved`; `onMove` in React), with before, after and inside drop zones, `droppable: false` nodes and a `tag` after the label. `{ "$can": "system.role.delete" }` checks a permission in any element's `visible` or prop value, `useAccess()` gives JavaScript pages the same check, and `lumi-check` validates it. Manifest menu entries, groups, modules and route menus accept `labels` per locale, shown before the `labelKey` translation; `link` entries open another site and `iframe` entries show one inside the shell without a route. Switching the language refetches cached data, so text the backend translates follows it.
- Updated dependencies [43a2a8c]
- Updated dependencies [43a2a8c]
- Updated dependencies [43a2a8c]
- Updated dependencies [43a2a8c]
- Updated dependencies [43a2a8c]
- Updated dependencies [43a2a8c]
  - @duxweb/lumi-admin@0.1.1
  - @duxweb/lumi@0.1.1
  - @duxweb/lumi-ui@0.1.1

## 0.1.0

### Minor Changes

- Validate native action parameters and required update/delete IDs with the same definitions used by runtime and Catalog lookup.
- `lumi-check catalog` lists the Catalog's components and actions as JSON (`--kind components|actions`, `--name` for one, an action then with its params), and `lumi-check describe <Component>` prints one component's props schema, slots and events; the library exports them as `getCatalog` and `describeComponent`. They replace `@duxweb/lumi-mcp`, which is removed: its three tools were these two lookups and this package's validation.
- `--kind config` checks the prebuilt base's `config.json`, the pages of an inline manifest with it; `checkDocument` takes the same kind and `DOCUMENT_KINDS` lists them.
- Validation no longer skips props or action params that contain a key such as `$state`, and reports a component or action named like an inherited object member as unknown instead of crashing (see `/lumi`).
- 9434d31: Replace the unpublished Lumi page protocol and renderer with native json-render Spec, Catalog, Registry, StateStore and actions. Deliver three product layers with neutral roots and explicit React entrypoints: Lumi services, shadcn-style Lumi UI, and Lumi Admin. Migrate data, form, auth, upload and guarded routing behavior; share Catalog validation across runtime, the TypeScript checker, MCP, docs and React scaffolding.

  This is a breaking pre-1.0 cutover: remove the old core/schema/runtime/react/vue packages, old UI/Admin package names, RendererContract and Rust/WASM engine. Existing consumers must adopt native Spec and the new public entrypoints; no compatibility translator is included.

  Unify Admin forms and lists around separate section, summary, filter and result cards. Share typography, weight, radius, spacing and control tokens with Lumi UI, retain responsive page widths and existing save/validation/dirty guards, and scale default sizes with the root font size.

- 9434d31: Lumi is React-only. Package roots are now the React entries and the `/react` subpaths are removed; the only framework-free layer is each package's `/catalog` subpath, which lumi-check, lumi-mcp and server-side validation import in Node without React. React and the React-side libraries are now required peers of `@duxweb/lumi`, `@duxweb/lumi-ui` and `@duxweb/lumi-admin` (`@visactor/vchart`, `ajv` and `ajv-formats` stay optional).

  | Package              | Old import                                                                                                               | New import                        |
  | -------------------- | ------------------------------------------------------------------------------------------------------------------------ | --------------------------------- |
  | `@duxweb/lumi`       | `/react` subpath                                                                                                         | package root `@duxweb/lumi`       |
  | `@duxweb/lumi`       | root, for definitions, `validateDocument`, `validateConfig`, Spec loaders and `composeDefinitions` in Node without React | `@duxweb/lumi/catalog`            |
  | `@duxweb/lumi`       | root, for services, providers and handlers                                                                               | package root (unchanged)          |
  | `@duxweb/lumi-ui`    | `/react` subpath                                                                                                         | package root `@duxweb/lumi-ui`    |
  | `@duxweb/lumi-ui`    | root, for definitions, `themeConfigSchema` and theme/filter/chart definitions                                            | `@duxweb/lumi-ui/catalog`         |
  | `@duxweb/lumi-ui`    | `/react/charts` subpath                                                                                                  | `@duxweb/lumi-ui/charts`          |
  | `@duxweb/lumi-admin` | `/react` subpath                                                                                                         | package root `@duxweb/lumi-admin` |
  | `@duxweb/lumi-admin` | root, for manifest schema, app/menu/route config, menu/route helpers and the manifest loader                             | `@duxweb/lumi-admin/catalog`      |

  `@duxweb/lumi/catalog` additionally exports `createI18nProvider`, `extendI18nProvider`, `getLocaleDirection`, the i18n types and the `LumiContext` type for the Admin menu helpers; `@duxweb/lumi-admin/catalog` re-exports the `FilterOption` type.

### Patch Changes

- Updated dependencies
- Updated dependencies
- Updated dependencies [55ba4ec]
- Updated dependencies [1b99427]
- Updated dependencies
- Updated dependencies [1d9b6fc]
- Updated dependencies [218f591]
- Updated dependencies
- Updated dependencies
- Updated dependencies
- Updated dependencies [f22bcba]
- Updated dependencies
- Updated dependencies [d1fb343]
- Updated dependencies [9434d31]
- Updated dependencies
- Updated dependencies [ce18374]
- Updated dependencies [86bc9a5]
- Updated dependencies [35b253b]
- Updated dependencies
- Updated dependencies
- Updated dependencies [9434d31]
- Updated dependencies [9434d31]
- Updated dependencies
- Updated dependencies
- Updated dependencies [c58c775]
- Updated dependencies
- Updated dependencies
- Updated dependencies
- Updated dependencies
- Updated dependencies [9434d31]
- Updated dependencies
- Updated dependencies
- Updated dependencies [9434d31]
- Updated dependencies [9434d31]
- Updated dependencies [8234530]
- Updated dependencies
- Updated dependencies [0e4ceb7]
- Updated dependencies [b85982d]
- Updated dependencies [1e90575]
- Updated dependencies
- Updated dependencies [4c082aa]
- Updated dependencies [e9efd48]
- Updated dependencies
- Updated dependencies [a0ba52d]
- Updated dependencies
- Updated dependencies
- Updated dependencies
- Updated dependencies [31445bb]
- Updated dependencies [2321174]
- Updated dependencies
- Updated dependencies
- Updated dependencies [000a102]
- Updated dependencies
- Updated dependencies [04fe79e]
- Updated dependencies [9434d31]
- Updated dependencies [1d9b6fc]
- Updated dependencies
- Updated dependencies
- Updated dependencies [1d9b6fc]
- Updated dependencies
- Updated dependencies [9434d31]
- Updated dependencies [b82b21a]
- Updated dependencies
- Updated dependencies
- Updated dependencies [bd2134b]
- Updated dependencies [118b9d4]
- Updated dependencies
  - @duxweb/lumi@0.1.0
  - @duxweb/lumi-admin@0.1.0
  - @duxweb/lumi-ui@0.1.0
