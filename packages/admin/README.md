# @duxweb/lumi-admin

Admin configuration and React application foundation built on Lumi services and Lumi UI.

The `@duxweb/lumi-admin` root exports createAdmin, Shell, page components, adminCatalog and adminRegistry. The framework-free `/catalog` subpath exports app/menu/route/manifest schemas, menu helpers, remote manifest loading and component/action definitions. Load UI and Admin compiled style.css in your application.

createAdmin receives a Lumi context, manifest, optional theme, and optional native catalog/registry/handlers. A route's page is one of `{ spec }` (inline), `{ src }` (a JSON page, loaded and validated), `{ module }` (an ES module from your own site, loaded with `import()`) or `{ iframe }` (another site, limited by `frameOrigins`). Custom components use upstream registration; a JSON page never carries executable code.

No-build deployments use the prebuilt base in `dist/base`. Keep `THIRD_PARTY_NOTICES.json` beside `lumi-admin.js`, `lumi-admin.css` and the lazy chunks when copying the base. Review its flagged dependencies before distribution. One `config.json` describes the backends, sign-ins, permission rules and one or several panels, and plain ES extension modules add components, actions and providers. Compiled hosts call the same `mountAdmin(config, extensions)`. The built-in AI UI Bridge exposes `ui_snapshot`, portal controls, exact `id` / `rowId` targeting, stacked `registerState`, and automatic `lumi:data-mutated` refresh.

Admin UI includes Dashboard, List, Form, Detail and Settings pages, shared grids/filters/states, guarded routed drawers, login, menu search, tabs and theme selection. Shell state is separate from native editable page StateStore and remote QueryClient cache; `useShellChrome` isolates static shell chrome from fast-changing `useShellSearch` keystrokes, while lazy page panels (`lazyPanel` and base chunks) recover from transient chunk failures with retryable error boundaries. Apps can directly compose public React components or render the native Admin registry.

Use `app.layout: "single"` for a 240px sidebar with 42px menu rows. The desktop toggle switches to a 64px icon rail with tooltips and nested menu popovers. Lumi remembers the preference for the shell. Set `app.sidebar.collapsible: false` to keep the sidebar open. Below 768px the mobile drawer takes over. Set `app.title`, `app.subtitle` and `app.logo` for branding. The dual layout keeps its module rail.

Default pages fill the available shell width unless a user has selected a bounded layout. The bounded `LumiPage` measure centers content at up to 1280px including side gutters and shrinks to fit smaller screens. Titles, toolbars and content stay aligned across page types, and nested pages do not duplicate gutters. Override `--lumi-admin-content-max-width` on the application container to change this limit once for all pages. In the account menu, Layout switches default pages between that limit and the full available width. Dual layouts also offer Show module names below the icons. These preferences persist in this browser alongside the theme. The Brand color swatches set a personal accent for this app. The first swatch clears the override and follows the site setting again. Explicit `Page.width="content"` narrows a reading surface to 880px; `full` fills its parent for custom layouts.

Forms use independent section cards with an optional `aside` for every layout (`centered`, `publish`, `tabs`, `steps`). Lists separate summary cards, filters and results; saved views lead the results panel. Short lists keep their natural height. The workspace, typography, radii and spacing consume public Lumi UI tokens. Entity names and metric values use weight 400. The primary page heading and visible table summaries use a heavier weight by default.

## Page size

`ListPage` starts at 20 rows per page. Its footer offers 10, 20, 30, 50, 100 and `Custom`. To use another size, choose `Custom`, enter a positive integer such as 35, then press Enter or click the confirm button. Press Escape to cancel. Changing the size preserves filters and returns to the first page.

In a `ListPage` Spec, `pageSize` sets the initial size. A nonempty `pageSizeOptions` array of positive integers replaces the presets but keeps **Custom**. Set `pageSizeOptions` to `false` to hide the entire chooser. Standalone `Pagination` also offers **Custom** whenever its size chooser is visible.

## User statistics: page and grand totals

`ListPage`, `DataGrid` and `Table` share the same table options. Headers and data cells default to weight 400. Summary rows default to weight 600 (`summaryBold: true`); the examples below explicitly set `summaryBold` to `false` for weight 400. Set `striped` for alternate row shading, `columnDividers` for vertical separators and `headerBold` for bold headings. Each defaults to `false`. Set `defaultAlign` to `left`, `center` or `right`; an individual column's `align` takes precedence. `columns[].bold` gives data text or an entity title weight 600, not its secondary text or controls.

Set `hoverHighlight` to `true` for high-contrast row hover. In light mode, data text turns white on the brand color. In dark mode, it turns black on white. Headers and footers are unaffected. The default `false` keeps the normal hover effect.

In this example, a `win_rate` of `0.125` and a `commission_rate` of `12.5` both display as `12.50%` in English. `percent` scales a ratio by 100; a `number` with `suffix: "%"` does not. At precision 3, the same raw `0.125` therefore displays as `12.500%` or `0.125%`, respectively. `precision` sets 0–20 decimal places. `thousands` defaults to `false` for both kinds. Use `prefix` or `suffix` for literal units, and `currency` for locale-aware money. Send exact decimal strings without units or grouping so the table can aggregate before rounding.

### Native JSON Spec

The page requests `user-statistics` and uses `aggregate` for the matching grand totals. Add the same message keys to other locales in `translations` or the app's message catalog.

```json
{
  "root": "users",
  "translations": {
    "en-US": {
      "stats.title": "User statistics",
      "stats.id": "#",
      "stats.username": "Username",
      "stats.usage": "Uses",
      "stats.recharge": "Top-ups",
      "stats.consume": "Spending",
      "stats.win": "Win rate",
      "stats.commission": "Commission rate",
      "stats.page": "Page total",
      "stats.grand": "Grand total"
    }
  },
  "elements": {
    "users": {
      "type": "ListPage",
      "props": {
        "title": { "$t": "stats.title" },
        "resource": "user-statistics",
        "statePath": "/users",
        "rowKey": "id",
        "pageSize": 20,
        "aggregate": { "url": "user-statistics/totals", "method": "GET" },
        "striped": true,
        "columnDividers": true,
        "hoverHighlight": true,
        "defaultAlign": "center",
        "showSummary": true,
        "summaryBold": false,
        "summaryLabel": { "$t": "stats.page" },
        "summaryFixed": true,
        "showGrandSummary": true,
        "grandSummaryLabel": { "$t": "stats.grand" },
        "columns": [
          {
            "field": "id",
            "label": { "$t": "stats.id" },
            "sortable": true,
            "fixed": "left",
            "width": "80px"
          },
          {
            "field": "username",
            "label": { "$t": "stats.username" }
          },
          {
            "field": "usage_count",
            "label": { "$t": "stats.usage" },
            "kind": "number",
            "precision": 0,
            "thousands": true,
            "sortable": true,
            "summary": "sum"
          },
          {
            "field": "recharge_amount",
            "label": { "$t": "stats.recharge" },
            "kind": "number",
            "precision": 2,
            "prefix": "￥",
            "thousands": true,
            "sortable": true,
            "summary": "sum"
          },
          {
            "field": "consume_amount",
            "label": { "$t": "stats.consume" },
            "kind": "currency",
            "currency": "CNY",
            "sortable": true,
            "summary": "sum"
          },
          {
            "field": "win_rate",
            "label": { "$t": "stats.win" },
            "kind": "percent",
            "precision": 2,
            "sortable": true,
            "summary": "avg"
          },
          {
            "field": "commission_rate",
            "label": { "$t": "stats.commission" },
            "kind": "number",
            "precision": 2,
            "suffix": "%",
            "sortable": true,
            "summary": "avg"
          }
        ]
      },
      "children": []
    }
  }
}
```

`showSummary` and `showGrandSummary` are independent and both default to `false`. The localized labels default to “Page total” and “Grand total”. `summaryFixed` defaults to `false`. Set `summaryFixed: true` to pin the visible totals to the bottom of the table’s scroll viewport. Use `fixed: "left"` or `fixed: "right"` with a width on edge columns. When hosting a React table yourself, put `LumiTableScrollOwner` around `LumiTable` inside one height-constrained `LumiScrollArea` with `orientation="both"`. Keep pagination outside the scroll area. These options leave `Table.summary`, `Table.totals` and the `ListPage` `summary` slot intact.

- **Page total:** `columns[].summary` accepts `sum`, `avg`, `count`, `min`, `max` or `none`. Only the current page's top-level records contribute. Invalid numeric values are ignored. With no contributing values, `sum` and `count` return zero; `avg`, `min` and `max` display a dash. `count` has no units. `avg` is the arithmetic mean of the individual values, not a weighted rate.
- Omit `columns[].summary` to skip the page calculation but keep the server's value for that field. An explicit `summary: "none"` hides both values, even if `aggregate` or `grandSummary` supplies one. Other fields still display their totals.
- **Grand total:** the server computes over all matching records, not the current page or an average of page averages. The `ListPage` Spec passes `aggregate: { url, method?, totalKey? }` to `useTable`. The provider's `custom` method receives the same filters without pagination. Return raw values keyed by field in `data`, e.g. `{ "data": { "usage_count": 1200, "recharge_amount": "2345.67", "consume_amount": "812.10", "win_rate": "0.125", "commission_rate": "12.5" } }`. `totalKey` optionally writes the list's matching record count to that key, replacing any value there.
- **Already have totals?** Instead of `aggregate`, pass `grandSummary` as a field map of numbers, strings or `null`, or bind it with `"grandSummary": { "$state": "/stats/totals" }`. Explicit `grandSummary` values take precedence over the aggregate. `DataGrid` and `Table` take the same map without fetching anything.

### React TSX

Use `useTable` inside the existing Lumi providers to keep rows, sorting, pagination and totals together. Register the same translation keys with the app's i18n provider. Pass the table options directly to `LumiListPage`, `LumiDataGrid` or `LumiTable`. Page options override their `grid` counterparts individually, including an explicit `false`. Custom `results` are unaffected.

```tsx
import { useTable, useTranslate } from '@duxweb/lumi'
import { LumiListPage } from '@duxweb/lumi-admin'

export function UserStatistics() {
  const t = useTranslate()
  const table = useTable({
    resource: 'user-statistics',
    statePath: '/users',
    pagination: { pageSize: 20 },
    aggregate: { url: 'user-statistics/totals', method: 'GET' },
  })

  // Hide the previous totals while either request is refreshing.
  const ready =
    table.query.isSuccess &&
    !table.query.isPlaceholderData &&
    table.query.fetchStatus === 'idle' &&
    table.aggregateQuery?.isSuccess &&
    table.aggregateQuery.fetchStatus === 'idle'

  // The endpoint may also return chart series. Only scalar values go in cells.
  const grandSummary = Object.fromEntries(
    Object.entries(table.aggregate ?? {}).map(([field, value]) => [
      field,
      typeof value === 'number' || typeof value === 'string' ? value : null,
    ]),
  )

  return (
    <LumiListPage
      title={t('stats.title', {}, 'User statistics')}
      striped
      columnDividers
      hoverHighlight
      defaultAlign="center"
      showSummary
      summaryBold={false}
      summaryLabel={t('stats.page', {}, 'Page total')}
      summaryFixed
      showGrandSummary
      grandSummaryLabel={t('stats.grand', {}, 'Grand total')}
      grandSummary={ready ? grandSummary : undefined}
      grid={{
        rowKey: 'id',
        rows: table.rows,
        page: table.page,
        pageSize: table.pageSize,
        total: table.total,
        loading: table.query.isPending,
        onPageChange: table.setPage,
        pageSizeOptions: [10, 20, 30, 50, 100],
        onPageSizeChange: table.setPageSize,
        sorters: table.sorters,
        onSort: table.setSorters,
        columns: [
          {
            field: 'id',
            label: t('stats.id', {}, '#'),
            sortable: true,
            fixed: 'left',
            width: '80px',
          },
          {
            field: 'username',
            label: t('stats.username', {}, 'Username'),
          },
          {
            field: 'usage_count',
            label: t('stats.usage', {}, 'Uses'),
            kind: 'number',
            precision: 0,
            thousands: true,
            sortable: true,
            summary: 'sum',
          },
          {
            field: 'recharge_amount',
            label: t('stats.recharge', {}, 'Top-ups'),
            kind: 'number',
            precision: 2,
            prefix: '￥',
            thousands: true,
            sortable: true,
            summary: 'sum',
          },
          {
            field: 'consume_amount',
            label: t('stats.consume', {}, 'Spending'),
            kind: 'currency',
            currency: 'CNY',
            sortable: true,
            summary: 'sum',
          },
          {
            field: 'win_rate',
            label: t('stats.win', {}, 'Win rate'),
            kind: 'percent',
            precision: 2,
            sortable: true,
            summary: 'avg',
          },
          {
            field: 'commission_rate',
            label: t('stats.commission', {}, 'Commission rate'),
            kind: 'number',
            precision: 2,
            suffix: '%',
            sortable: true,
            summary: 'avg',
          },
        ],
      }}
    />
  )
}
```

## Search and content lists

For ranked search, pair `LumiSearchBar` (`value`, `onChange`, `onSearch`, optional `scope`, `onFilter` and removable `filters`) with `LumiSearchResults` in a stacked `LumiPage`. Supply `items` with stable `id`, `title`, full `content` and optional `highlight`, `answer`, `heading`, `tags`, `source`, `sourceColor`, localized `position` and numeric `score`. Use a fresh React key for each submitted result set. Pass `total`, `documentCount` and `durationMs` when available. Results preserve server order. Hosts handle filters, data, loading and retries. `scope.icon` accepts a bundled icon name. For a search landing page, stretch the page and pass `landing={{ title, suggestionLabel, suggestions }}` only before submission. Keep one mounted search bar. Pass `minimumScore={{ label, value, onChange }}` beside `scope` instead of a separate settings row. For cursor pagination supply `firstRank` and `topScore` to the results, and render `LumiPagination` below them with `hasNextPage`, so a page count is never mistaken for a global total. Remove `landing` on submission, restore it on clear. Only no matches and no searchable collections need a full-width `LumiEmptyState surface="dashed"` with the search illustration or a collection icon respectively.

Pass `LumiBookshelf` or `LumiContentList` as `LumiListPage.results`. The host owns queries, permissions and navigation. Both accept `getActions(row)` returning permitted `CollectionAction` commands (`key`, `label`, `icon`, `onSelect` and optional `disabled`, `danger`). Commands share a single `LumiMenu` with no visible group title; an empty list hides the trigger. The host must confirm destructive actions.

- `LumiBookshelf`: supply `getTitle`, `getImprint`, `getIcon`, `getAccent` and `onOpen`. Only `getCountLabel` (plain text), `getStatus` (`{ label, active }`) and the menu occupy the attached footer. Do not add extra controls or a details link.
- `LumiContentList`: the component renders `titleField`, `getStatus`, `getAvailability`, `sourceField` and `sizeField`. `renderBody(row, index)` is for body content only. The list can own `search` and `pager`; do not duplicate them on `LumiListPage`. Keep technical fields out of the reading pane and use table mode for bulk work.

Set `app.profile` to a registered page path such as `/account/center` to show the Profile button beside the current user in the account menu and mobile drawer. The page can be hidden from the sidebar. Omit this option to hide the button.

Right-click a page tab or press Shift+F10 to lock it or close neighboring tabs. Locks persist with the open tabs for the browser session. The home page stays fixed. Closing tabs on either side or keeping only the selected page preserves every locked tab.

When tabs are enabled and the menu has multiple sections, turn on **Tabs follow menu** in the account menu to show only the current module (dual layout) or top-level menu entry (single layout). This is off by default. Home and pages outside the menu stay visible. Switching sections preserves all open pages; closing tabs affects only visible ones. Custom shells can use `tabs.canFollowMenu`, `display.set({ tabsFollowMenu: true })` and `tabs.items` from `useShell()`.

Set `app.notices.page` to a hidden route to open the full inbox from the bell without selecting a sibling menu item.

For `data.live` the built-in bearer provider shares one stream across same-origin tabs with the same endpoint and signed headers, including tenant and locale. Web Locks elect a reader, and BroadcastChannel delivers events to the other tabs. Browsers without these APIs or Web Crypto, cookie sessions, custom authentication and request hooks keep independent streams.

Keep settings form headings and field labels text only. Use icons for section navigation only. The legacy `icon` prop on settings forms, rows and toggle rows is ignored.

Settings use horizontal category tabs and independent group cards. `LumiSettingsRow` places its heading above the fields and its `actions` in a separate footer. Give each editable group its own form values and save/reset actions, and combine their dirty flags for `LumiSettingsPage`. Page-level actions appear once in the footer; read-only sections can set `actions: false`.

The React Admin demo includes Profile, Notifications, Preferences and Security examples, with left-aligned descriptions and right-aligned switches inside each group. Each group saves its own fields through the mock data provider and restores them on reload. Notification delivery and applying saved preferences to a real application's language, tabs or guards are host responsibilities; the demo illustrates the settings form and persistence flow.

Lumi is React-only. React and the other React-side libraries are required peers; only `/catalog` imports without React.

## Account layouts

Set `panels.login.variant` to `"signal"` for the layered Aula mark and unframed form. The mark and submit button follow the panel theme. Use `panels.brand` to override the color with a six-digit hex value on both public account pages and authenticated screens. A custom `panels.login.heroImage` replaces the mark in Signal or enables the illustrated layout for the default variant. Set `heroImageDark` for separate night artwork and `formTitle` to override the sign-in heading. Image URLs resolve relative to the manifest.

Use `panels.login.page` and `panels.login.registerPage` to replace the layout with a trusted public page from your application. Each accepts `{ "src": "./login.json" }` or `{ "module": "./login.js" }`. Include one `AuthForm` in the JSON tree or render `admin.LumiAuthForm` from the base runtime. The active form keeps its provider, validation and success handler. Registration still requires the provider's register method.
