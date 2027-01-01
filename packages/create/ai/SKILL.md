---
name: lumi
description: Write, change or fix Lumi pages in this project. Use when adding or editing a page Spec under src/pages, when asked which components or actions exist, when a page fails lumi-check, or when wiring data, forms or actions into a page.
---

# Writing Lumi pages

A Lumi page is a native json-render Spec: plain JSON that the app renders with the components and actions in `src/catalog.mjs`. You change the JSON, not React code, and nothing needs to be built to see the result. The Catalog is the boundary: a page may only use what it lists. That keeps every page inside the same design system and the same backend contract.

Work in this order and do not skip the last step.

## 1. Look up what exists

Never guess a component, prop, event or action from memory or from other libraries.

Look them up on the command line. Both commands print JSON and read the same Catalog as the app:

```sh
# Every component and action, with a one-line description (--kind components or actions narrows it)
npx -y @duxweb/lumi-check@{{LUMI_VERSION}} catalog --catalog src/catalog.mjs
# One component: its props as JSON Schema, slots and events
npx -y @duxweb/lumi-check@{{LUMI_VERSION}} describe Table --catalog src/catalog.mjs
# One action with its params
npx -y @duxweb/lumi-check@{{LUMI_VERSION}} catalog --kind actions --name submitForm --catalog src/catalog.mjs
```

Describe each component you use before writing its props.

If the app needs something the Catalog lacks, stop and add it to `src/catalog.mjs` and the registry in `src/App.tsx` (step 4) instead of approximating it with other components.

## 2. Write the Spec

```json
{
  "root": "page",
  "state": { "filters": { "status": "paid" } },
  "elements": {
    "page": { "type": "Stack", "props": {}, "children": ["orders-query", "orders"] },
    "orders-query": {
      "type": "Query", "children": [],
      "props": { "resource": "orders", "operation": "list", "resultPath": "/orders" }
    },
    "orders": {
      "type": "Table", "children": [],
      "props": { "rows": { "$state": "/orders/data" }, "loading": { "$state": "/orders/loading" }, "columns": [{ "field": "number", "label": "Order" }] }
    }
  }
}
```

- Every element has `type`, `props` and `children` (ids of other elements). Ids are unique within the page.
- Read state with `{ "$state": "/path" }`; two-way bind an input with `{ "$bindState": "/path" }`. Initial values go in the top-level `state`.
- Reads: a `Query` element loads on mount and when its props change, and writes `{ data, total, loading, error }` to its `resultPath`. Point display props at that path.
- Writes and effects: `on: { "<event>": { "action": "...", "params": { ... } } }`, or an array of steps. Use the actions the Catalog lists (`create`, `update`, `delete`, `invalidate`, `request`, `toast`, `notify`, `submitForm`…).
- Forms: save with `submitForm` (`resource`, `valuesPath`, optional `id`). It awaits business validation, keeps field errors and saves once. Do not chain a validation step and a `create` instead.
- JSON only: no functions, no expressions in strings, no component instances. If logic does not fit an action, it belongs in a registered action, not in the page.

### Admin page rules

- **Every list or search page uses `ListPage` (JSON) / `LumiListPage` (JS) in one of two layouts only:**
  1. **Top `FilterBar` + results (default):** In JSON Specs, `ListPage` uses `filterFields` + `filterLayout` (`"inline"` / `"panel"`, or `toolbar` slot) + `columns`. In JS pages, `LumiListPage` uses `filters` (two-tier `LumiFilterBar`: `primary: true` controls in the toolbar, secondary fields in the expandable panel where ≤6-option enums use `chips` rather than `select`) or `panel`, paired with `grid` or `results` (`card-list` / `search-list`). Never hand-roll custom multi-row top filter boxes.
  2. **Left sidebar filter + right list:** `ListPage` / `LumiListPage` with `aside` (fixed-width `TreeFilter` or persistent filter form that stacks on narrow screens) paired with `columns` (JSON) or `grid` / `results` (JS). Never invent custom CSS Grid split layouts or stack glowing card switches in a filter sidebar.
- **Pagination (Lumi v0.2.2):** JSON `ListPage` starts at 20 rows. `pageSizeOptions` offers `[10, 20, 30, 50, 100]` plus a custom positive integer; `false` hides the chooser. Changing size resets to page one with filters intact. Use `syncWithLocation` for page, size and sort in the URL.
- **Runtime and Catalog:** Aula still embeds v0.2.1. Check the deployed runtime and matching `lumi-check` Catalog before using v0.2.2 options. `LumiSearchBar`, `LumiSearchResults`, `LumiBookshelf`, `LumiContentList` and cursor mode (`LumiPagination.hasNextPage`) are React-only. Never invent JSON equivalents; JSON `Pagination` requires `page`, `pageSize` and `total`.
- **Table appearance:** `striped` shades alternate rows, `columnDividers` separates adjacent columns and `headerBold` makes column labels bold only when requested. All three are independent optional booleans, default `false`. Set them beside `columns` in JSON `ListPage`, `DataGrid` or `Table` props, or directly on `LumiListPage`, `LumiDataGrid` or `LumiTable` in React. Page props override matching `grid` options, even when `false`.
- **Row hover:** Set `hoverHighlight` beside `headerBold` for high-contrast data row hover: white text on the brand color in light mode, black text on white in dark mode. Headers and footers stay unchanged. Default `false` keeps normal hover.
- **Columns and totals:** Use `defaultAlign` with per-column `align`, and `columns[].bold` for requested data or entity title emphasis. `percent` takes ratios; `number` with `suffix: "%"` takes percentage points. Use raw decimals with `precision` (0–20), `thousands` and `prefix` / `suffix`. Use `showSummary` for top-level page rows (`summary: "sum" | "avg" | "count" | "min" | "max" | "none"` on each column). Omitting a column's `summary` skips page calculation but permits a supplied grand total; `summary: "none"` hides both values. For all matching rows use `showGrandSummary` and a `grandSummary` field map, or configure `aggregate` on a `ListPage` Spec or `useTable`. Both rows default off. Use `summaryLabel`, `grandSummaryLabel`, `summaryBold` (default true) and `summaryFixed` (default false), not custom footers.
- **Create and edit open over the list.** Use a modal (`openDrawer` with `mode: "modal"`) for up to about 5 short fields. Use a drawer (`mode: "drawer"`) for larger forms or any form with a textarea. Only long content such as an article or a product gets its own page. Close the layer with `closeDrawer` in `on.saved`.
- **Fields go inside `FormPage`, `SettingsForm` or `FormSection`.** They own spacing, labels and errors, so never add gaps or wrappers between fields.
- **Form controls always use default (`md`) size and full (`100%`) width.** Never use `size="sm"` or compact toolbar filter widgets inside forms, modals or drawers; in JS pages, segmented controls (`LumiSegmented`) inside modals/drawers must use `fullWidth` (JSON Catalog `Segmented` is strict `{ options, value, ariaLabel }` with no `fullWidth` prop). Multi-level/hierarchical choices (menu groups, departments, categories, folders, regions) must use `Cascader` (`ui.LumiCascader`, with `changeOnSelect` when non-leaf groups are selectable; falls back to placeholder for unmatched values and renders an empty state when options are empty) backed by tree `{ value, label, children }` options — never flatten paths with `" / "` in `Select`. `Select` (`ui.LumiSelect`) natively renders localized empty and loading states inside its dropdown popover.
- **Text-only settings labels**. NEVER add icons to settings form titles, field labels or toggle names. Omit `icon` from SettingsForm, LumiSettingsRow and LumiToggleRow. Align each label with its description. Section navigation and action buttons may use icons.
- **Settings descriptions are required**. NEVER leave a setting without localized help. Give each section and card a description and every field, switch, upload or repeater a visible help line explaining its effect, limit or fallback. Aim for one line at normal desktop width in every locale. Allow wrapping on narrow screens and never truncate guidance.
- **No terminal punctuation in UI copy**. NEVER end interface text with sentence punctuation or an ellipsis, including headings, labels, descriptions, hints, placeholders, button text and feedback. Apply this to all locales and fallbacks. Preserve punctuation inside text, technical values and user content.
- **No idle settings footer**. Default to automatic saving on selection or on blur or Enter for text. NEVER show a permanent saved status, separator or empty footer. Show manual actions only for pending changes that require confirmation. Keep validation and failure feedback visible. Keep settings navigation dimensions stable when opening or switching sections.
- **No manual refresh buttons by default**. NEVER add a manual refresh button to any page or component unless the user explicitly requests one. This includes text and icon-only buttons in JSON and JS/TS. Reload data on filter changes and after mutations, and use visibility-aware polling where needed.
- **Settings use one `SettingsPage`** with a tab per group, and `SettingsForm` cards inside.
- **Never write bare `<p>` / `<div>` empty-state text — always use Lumi empty components.** Standalone page empty states use `EmptyState` (`admin.LumiEmptyState`) with `surface="dashed"` (empty collections) or `surface="card"` (status/recoverable errors); empty states inside an already-framed card, inspector, or popover use `ui.LumiEmpty` with `surface="plain"` (`size="sm"` for cards/inspectors, `size="xs"` for popovers). Keep one concise title + optional single-line reason, and do not duplicate Create/Import buttons already present in the page header.
- **Relational data MUST use async selectors in forms/drawers/filters and relation display in lists (NEVER raw IDs).** NEVER use plain `Input` or `NumberInput` for foreign-key IDs (`*_id`) — bind async remote selectors: `Select` / `MultiSelect` with remote `source` (`{ resource, valueField, labelField, searchField, pageSize, dependsOn }`, `filterable: true`, and explicit `clearable: true` on every optional picker), `RecordPicker` for large multi-column searchable tables, or `TreeSelect` / `Cascader` for hierarchies. For read-only context/summary fields inside action drawers/modals (current balance, quota, profile), render `DescriptionList` / `StatStrip` / `MetricCard` — NEVER disabled `Input` fields with placeholders. In `ListPage` / `Table` columns, NEVER display raw foreign-key IDs — preload relations on the backend and render display fields with `kind: "entity"` (return `""` for unbound rows, never `"-"`). Put KPI / `StatStrip` summaries in `ListPage.slots.summary`, and use `kind: "code"` with `copyable: true` for copyable keys/tokens/order numbers.
- **List media + text columns MUST use `kind: "entity"` + `imageField` (uniform crop & placeholder).** Whenever a list table shows a thumbnail/cover image alongside title/description, use `kind: "entity"` with `imageField` (+ optional `descriptionField`, `imageFit: "cover" | "contain"` defaulting to `"cover"` center-crop fill, and `imageRatio: "square" | "landscape" | "portrait"`). Set `imagePreview: true` on the column for native lightbox previews of loaded thumbnails and avatars (off by default). Missing or broken images render a uniform placeholder frame automatically so every row aligns cleanly — never omit the media slot or hand-roll custom `<img>` cells.
- **Leading `id` column & default list ordering.** Recommend placing `id` as the **first column** of standard list tables (compact numeric column). Standard business tables (records, logs, orders, users) default to **`id DESC`** (newest first); categories, menus, departments, dictionaries, and other ordered/hierarchical collections default to **ascending** order (**`sort ASC, id ASC`**, or **`id ASC`** when no `sort` field exists).
- **Dynamic flat / parallel field settings MUST use dynamic data form components (`Repeater` + `RepeaterRow` or `SchemaFields`) — NEVER raw JSON `CodeEditor` or `Textarea`.** Use `Repeater` (`ui.LumiRepeater`) for dynamic key-value pairs, extra headers/params, metadata maps, or structured rows, and `SchemaFields` for backend-schema-driven config fields (reserve `CodeEditor` strictly for real code, SQL, templates, YAML, or complex nested DSLs). Use card switches (`ui.LumiSwitch` `variant="card"`) for boolean toggles in drawer/modal forms, keep action button labels concise (`New`, `Add`, `Upload`, `Import`, `Sync`, `Test`), and confirm deletes with `Popconfirm`.
- **The shell is monochrome.** Colour marks status only. Static info cards use neutral surfaces (`bg-subtle` / `bg-card` + `border-border` or `.lumi-box` / `.lumi-box-subtle` / `.lumi-box-dashed`, with `text-sm text-foreground` for body text and `text-caption text-muted-foreground` for muted metadata — **never use `.text-body`**, as it compiles to `color: var(--background)` and is invisible on page surfaces in both light and dark themes); active/selected/drop brand surfaces consume `--lumi-brand-tint`, `--lumi-brand-tint-strong`, and `--lumi-brand-border`. For custom JSON/JS layout styling, use Lumi's pre-compiled public Tailwind utilities (`bg-background`, `bg-card`, `bg-subtle`, `bg-error/10`, `border-error`, `text-error`, `text-foreground`, `text-muted-foreground`, `text-sm`, `text-caption`, `rounded-panel`, `flex`/`grid`/`grid-cols-{1..6}`/`gap-{0..6,8,10,12}`/`p-{0..6,8,10,12}`) or `--lumi-*` CSS variables — never arbitrary un-safelisted Tailwind classes, fractional spacing (`px-3.5`, `gap-1.5`), or literal colours. Use one solid button per view and no nested cards.
- **Aula defaults:** Only the primary page title may be bold by default. Keep card and dialog titles, KPIs, headers and cells regular. Leave `headerBold` and `columns[].bold` off unless explicitly requested. On a supporting runtime, explicitly set `summaryBold: false` whenever displaying either total row. Use shared components and semantic tokens, not hard-coded visual values or CSS overrides.
- **Never bold non-body UI chrome.** Navigation menus (active and inactive), menu badges, tabs, segmented controls, breadcrumbs, buttons, badges, keyboard hints, table headers, field/panel labels, filter chips, dropdown/list options, sidebar group headers, and toasts MUST stay regular weight (`font-normal` / `var(--lumi-font-weight-normal)`, 400) unless explicitly specified. Show active/selected state with surface fill and foreground contrast, never bold text. Preserve user-authored prose emphasis. Use component props, not custom weights, for requested table emphasis.
- **Never use middle-dot (`·`) separators.** Do not concatenate metadata, metrics, badges, headings, or inline labels with `·` or `•`; separate them with **icon + text** pairs, badges, or clean layout spacing (`gap-*` / `--lumi-space-*`).
- **Never put counts in tabs.** Do not display numbers or count badges inside `LumiTabs`, `LumiPresetTabs`, `LumiListPage.views`, or `LumiSegmented`; keep tab labels plain text only.
- **Translate all user-facing text** with `{ "$t": "key" }`. Keep all source code, comments, prompts, English fallbacks, and test names/fixtures in English; non-English UI strings belong strictly in locale files.

## 3. Validate every page you changed

Validation uses the same Catalog as the app, so a valid page is one the app can render.

```sh
npx -y @duxweb/lumi-check@{{LUMI_VERSION}} src/pages/<page>.json --catalog src/catalog.mjs --json
```

`npm run check` does the same for the home page. Exit code 0 is valid, 1 is invalid, 2 is a file or catalog problem.

Each issue has a JSON path such as `/elements/orders/props/columns/0/kind`. Fix that spot and validate again until the result is valid. Do not report a page as finished while it fails, and do not "fix" an error by deleting the feature it belongs to.

## 4. Adding a component or action

Add the definition (zod props, slots, events, a one-line description) to `src/catalog.mjs` and its React implementation to the registry in `src/App.tsx`. The definition file stays free of React, because `lumi-check` loads it in Node. Then the new type is available to pages, to validation and to the lookup commands at once.

## 5. Look at it

Run the app (`npm run dev`) and open the page. Check the first load, an empty result, a failed request and, for forms, a rejected save. Validation proves the page is well formed, not that it does what was asked.
