# @duxweb/lumi-ui

Owned shadcn-style UI for native json-render. Import definitions from `@duxweb/lumi-ui/catalog`, React components and uiRegistry from `@duxweb/lumi-ui`, and compiled CSS from `@duxweb/lumi-ui/style.css`.

Pass uiRegistry directly to upstream JSONUIProvider and Renderer. Plain UI has no Lumi data-service dependency. JSX and JSON use the same controlled components; bindings update before events. Add custom components with upstream defineCatalog/defineRegistry.

Table headers and data cells use weight 400 by default. Summary rows use weight 600 by default (`summaryBold: true`). The site examples explicitly set `summaryBold: false` to keep totals at 400.

Set `striped` for alternating data row backgrounds, `columnDividers` for vertical lines between columns and `headerBold` for bold column labels. These optional booleans default to `false` independently on `Table` (JSON) and `LumiTable` (React). `bordered` controls only the outer frame: `<LumiTable rows={rows} columns={columns} striped columnDividers bordered={false} />` keeps the dividers without a frame or bold labels.

`hoverHighlight` is an independent boolean on `Table` and `LumiTable`. Its default `false` keeps normal hover. Set it to `true` for high contrast on the hovered data row: white text on the brand color in light mode, black text on white in dark mode. Headers and footers do not change.

Use `defaultAlign` (`left`, `center`, `right`) unless a column sets `align`. `columns[].bold` applies weight 600 to data text or the primary entity title, not to controls. For `kind: "number"` and `kind: "percent"`, set `precision` (an integer from 0 through 20), `thousands` (grouping, off by default), `prefix` or `suffix`. A `percent` value of `0.125` displays as `12.50%` with precision 2 in English. For a value already scaled to `12.5`, use `kind: "number"`, `precision: 2`, `suffix: "%"`. The suffix does not scale the input: at precision 3, the same raw `0.125` renders as `0.125%` instead of `12.500%`. Pass raw decimal strings when exact sums matter.

Enable `showSummary` for a page total, `showGrandSummary` for a supplied `grandSummary`, or both. Both switches default to `false`. Override the localized “Page total” and “Grand total” with `summaryLabel` and `grandSummaryLabel`. `summaryFixed` defaults to `false`.

- Each column's `summary` is `sum`, `avg`, `count`, `min`, `max` or `none`. The page calculation uses only top-level rows, skips invalid numeric inputs and computes the arithmetic mean for `avg`. With no valid inputs, sums and counts are zero; averages and extrema show a dash. Counts omit units.
- Omit `columns[].summary` to skip page calculation but display a supplied grand total for that field. Set it to `"none"` to leave both values blank, even if the field is present in `grandSummary`. The other columns are unaffected.
- `grandSummary` is a `Record<string, number | string | null>` keyed by column field. In JSON, `"grandSummary": { "$state": "/stats/totals" }` reads it from page state. The host supplies all matching totals; `Table` never fetches them. The existing `summary` text and `totals` items remain separate.

Set `fixed: "left"` or `fixed: "right"` and a width on edge columns. Set `summaryFixed` to keep visible summary rows at the bottom of the table's scroll viewport, not the browser window. For an externally scrolled React table, use one bounded viewport for both axes: `<LumiScrollArea height="24rem" orientation="both"><LumiTableScrollOwner><LumiTable rows={rows} columns={columns} showSummary summaryBold={false} summaryFixed /></LumiTableScrollOwner></LumiScrollArea>`. Keep pagination outside that viewport.

`Pagination` and `LumiPagination` take `pageSizeOptions` such as `[10, 20, 30, 50, 100]` to offer presets plus `Custom` (for example, 35). Omit the prop to hide the chooser. Pass the full matching record count as `total` and supply only the requested rows to the table. On a size change, update the size and reset the page to 1 in `onPageSizeChange`. In JSON, bind `page` and `pageSize` with `$bindState` and reset the page with `setState` in `on.pageSizeChange`.

Only `/catalog` is framework-free and imports without React. React, Radix, TanStack Table and the other React-side libraries are required peers of the root entry (the create-lumi template supplies them); `@visactor/vchart` stays optional for charts.

Use semantic CSS tokens and applyLumiTheme for theme seeds. The component definitions in `/catalog` are the source for runtime, author tools and docs. Requests, uploads and routing belong in Lumi services or Admin; LumiUpload receives an onUpload callback and URLs.

Optional charts: import LumiChart/chartRegistry from `@duxweb/lumi-ui/charts` and install @visactor/vchart. The engine loads on demand. Public chart props describe points, formatting and accessibility, not VChart internals. Heavy modules (`LumiMarkdown` and the extended HugeIcons pack) load lazily with automatic retry on transient chunk errors.

Selection controls and empty states: `LumiSelect` renders localized empty and loading states (including non-searchable selects with zero options), `LumiCascader` displays localized empty states and clears stale paths cleanly, and `LumiEmpty` provides unified empty/error state surfaces.

Radix, shadcn and MIT ReUI implementations remain private. HugeIcons uses the free Stroke Rounded set. See LICENSES, THIRD_PARTY_NOTICES.md and upstream-manifest.json for source provenance. No Pro assets are distributed.

Public design tokens are defined in `src/tokens.css` and included in `style.css`: `--lumi-fs-*` for semantic typography, `--lumi-font-weight-*`, `--lumi-radius-control/panel/overlay`, `--lumi-space-*`, and `--lumi-control-sm/md/lg/touch`. UI components and Admin consume this same scale. Default controls and panels use a 6px radius, overlays use the larger step, and existing theme radius/font seeds remain configurable. The neutral workspace surface is `--lumi-surface-workspace`; applications should consume it instead of inventing their own gray palette.

Default typography, spacing and control sizes use rem and scale with the root font size. Explicit `fontSizes` theme seeds override individual type steps.
