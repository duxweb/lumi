# @duxweb/lumi-ui

Owned shadcn-style UI for native json-render. Import definitions from `@duxweb/lumi-ui/catalog`, React components and uiRegistry from `@duxweb/lumi-ui`, and compiled CSS from `@duxweb/lumi-ui/style.css`.

Pass uiRegistry directly to upstream JSONUIProvider and Renderer. Plain UI has no Lumi data-service dependency. JSX and JSON use the same controlled components; bindings update before events. Add custom components with upstream defineCatalog/defineRegistry.

Set `striped` for alternating data row backgrounds, `columnDividers` for vertical lines between columns and `headerBold` for bold column labels. These optional booleans default to `false` independently on `Table` (JSON) and `LumiTable` (React). `bordered` controls only the outer frame: `<LumiTable rows={rows} columns={columns} striped columnDividers bordered={false} />` keeps the dividers without a frame or bold labels.

`hoverHighlight` is an independent boolean on `Table` and `LumiTable`. Its default `false` keeps normal hover. Set it to `true` for high contrast on the hovered data row: white text on the brand color in light mode, black text on white in dark mode. Headers and footers do not change.

Use `defaultAlign` (`left`, `center`, `right`) unless a column sets `align`. `columns[].bold` applies weight 600 to data text or the primary entity title, not to controls. For `kind: "number"` and `kind: "percent"`, set `precision` (an integer from 0 through 20), `thousands` (grouping, off by default), `prefix` or `suffix`. A `percent` value of `0.125` displays as `12.50%` with precision 2 in English. For a value already scaled to `12.5`, use `kind: "number"`, `precision: 2`, `suffix: "%"`. Pass raw decimal strings when exact sums matter.

Enable `showSummary` for a page total, `showGrandSummary` for a supplied `grandSummary`, or both. Both switches default to `false`. Override the localized “Page total” and “Grand total” with `summaryLabel` and `grandSummaryLabel`. Set `summaryBold={false}` for regular text or `summaryFixed` to pin the rows while scrolling (defaults: bold, not fixed).

- Each column's `summary` is `sum`, `avg`, `count`, `min`, `max` or `none`. The page calculation uses only top-level rows, skips invalid numeric inputs and computes the arithmetic mean for `avg`. With no valid inputs, sums and counts are zero; averages and extrema show a dash. Counts omit units.
- `grandSummary` is a `Record<string, number | string | null>` keyed by column field. In JSON, `"grandSummary": { "$state": "/stats/totals" }` reads it from page state. The host supplies all matching totals; `Table` never fetches them. The existing `summary` text and `totals` items remain separate.

Only `/catalog` is framework-free and imports without React. React, Radix, TanStack Table and the other React-side libraries are required peers of the root entry (the create-lumi template supplies them); `@visactor/vchart` stays optional for charts.

Use semantic CSS tokens and applyLumiTheme for theme seeds. The component definitions in `/catalog` are the source for runtime, author tools and docs. Requests, uploads and routing belong in Lumi services or Admin; LumiUpload receives an onUpload callback and URLs.

Optional charts: import LumiChart/chartRegistry from `@duxweb/lumi-ui/charts` and install @visactor/vchart. The engine loads on demand. Public chart props describe points, formatting and accessibility, not VChart internals. Heavy modules (`LumiMarkdown` and the extended HugeIcons pack) load lazily with automatic retry on transient chunk errors.

Selection controls and empty states: `LumiSelect` renders localized empty and loading states (including non-searchable selects with zero options), `LumiCascader` displays localized empty states and clears stale paths cleanly, and `LumiEmpty` provides unified empty/error state surfaces.

Radix, shadcn and MIT ReUI implementations remain private. HugeIcons uses the free Stroke Rounded set. See LICENSES, THIRD_PARTY_NOTICES.md and upstream-manifest.json for source provenance. No Pro assets are distributed.

Public design tokens are defined in `src/tokens.css` and included in `style.css`: `--lumi-fs-*` for semantic typography, `--lumi-font-weight-*`, `--lumi-radius-control/panel/overlay`, `--lumi-space-*`, and `--lumi-control-sm/md/lg/touch`. UI components and Admin consume this same scale. Default controls and panels use a 6px radius, overlays use the larger step, and existing theme radius/font seeds remain configurable. The neutral workspace surface is `--lumi-surface-workspace`; applications should consume it instead of inventing their own gray palette.

Default typography, spacing and control sizes use rem and scale with the root font size. Explicit `fontSizes` theme seeds override individual type steps.
