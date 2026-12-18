# @duxweb/lumi-admin

Admin configuration and React application foundation built on Lumi services and Lumi UI.

The `@duxweb/lumi-admin` root exports createAdmin, Shell, page components, adminCatalog and adminRegistry. The framework-free `/catalog` subpath exports app/menu/route/manifest schemas, menu helpers, remote manifest loading and component/action definitions. Load UI and Admin compiled style.css in your application.

createAdmin receives a Lumi context, manifest, optional theme, and optional native catalog/registry/handlers. A route's page is one of `{ spec }` (inline), `{ src }` (a JSON page, loaded and validated), `{ module }` (an ES module from your own site, loaded with `import()`) or `{ iframe }` (another site, limited by `frameOrigins`). Custom components use upstream registration; a JSON page never carries executable code.

No-build deployments use the prebuilt base in `dist/base`. Keep `THIRD_PARTY_NOTICES.json` beside `lumi-admin.js`, `lumi-admin.css` and the lazy chunks when copying the base. Review its flagged dependencies before distribution. One `config.json` describes the backends, sign-ins, permission rules and one or several panels, and plain ES extension modules add components, actions and providers. Compiled hosts call the same `mountAdmin(config, extensions)`. The built-in AI UI Bridge exposes `ui_snapshot`, portal controls, exact `id` / `rowId` targeting, stacked `registerState`, and automatic `lumi:data-mutated` refresh.

Admin UI includes Dashboard, List, Form, Detail and Settings pages, shared grids/filters/states, guarded routed drawers, login, menu search, tabs and theme selection. Shell state is separate from native editable page StateStore and remote QueryClient cache; `useShellChrome` isolates static shell chrome from fast-changing `useShellSearch` keystrokes, while lazy page panels (`lazyPanel` and base chunks) recover from transient chunk failures with retryable error boundaries. Apps can directly compose public React components or render the native Admin registry.

Use `app.layout: "single"` for a 240px sidebar with 42px menu rows. The desktop toggle switches to a 64px icon rail with tooltips and nested menu popovers. Lumi remembers the preference for the shell. Set `app.sidebar.collapsible: false` to keep the sidebar open. Below 768px the mobile drawer takes over. Set `app.title`, `app.subtitle` and `app.logo` for branding. The dual layout keeps its module rail.

Default pages fill the available shell width unless a user has selected a bounded layout. The bounded `LumiPage` measure centers content at up to 1280px including side gutters and shrinks to fit smaller screens. Titles, toolbars and content stay aligned across page types, and nested pages do not duplicate gutters. Override `--lumi-admin-content-max-width` on the application container to change this limit once for all pages. In the account menu, Layout switches default pages between that limit and the full available width. Dual layouts also offer Show module names below the icons. These preferences persist in this browser alongside the theme. The Brand color swatches set a personal accent for this app. The first swatch clears the override and follows the site setting again. Explicit `Page.width="content"` narrows a reading surface to 880px; `full` fills its parent for custom layouts.

Forms use independent section cards with an optional `aside` for every layout (`centered`, `publish`, `tabs`, `steps`). Lists separate summary cards, filters and results; saved views lead the results panel. Short lists keep their natural height. The workspace, typography, radii and spacing consume public Lumi UI tokens. Only the primary page heading uses a heavier weight; other admin UI text, including entity names and metric values, uses 400.

For ranked search, pair `LumiSearchBar` (`value`, `onChange`, `onSearch`, optional `scope`, `onFilter` and removable `filters`) with `LumiSearchResults` in a stacked `LumiPage`. Supply `items` with stable `id`, `title`, full `content` and optional `highlight`, `answer`, `heading`, `tags`, `source`, `sourceColor`, localized `position` and numeric `score`. Use a fresh React key for each submitted result set. Pass `total`, `documentCount` and `durationMs` when available. Results preserve server order. Hosts handle filters, data, loading and retries. `scope.icon` accepts a bundled icon name. For a search landing page, stretch the page and pass `landing={{ title, suggestionLabel, suggestions }}` only before submission. Keep one mounted search bar. Pass `minimumScore={{ label, value, onChange }}` beside `scope` instead of a separate settings row. For cursor pagination supply `firstRank` and `topScore` to the results, and render `LumiPagination` below them with `hasNextPage`, so a page count is never mistaken for a global total. Remove `landing` on submission, restore it on clear. Only no matches and no searchable collections need a full-width `LumiEmptyState surface="dashed"` with the search illustration or a collection icon respectively.

Pass `LumiBookshelf` or `LumiContentList` as `LumiListPage.results`. The host owns queries, permissions and navigation. Both accept `getActions(row)` returning permitted `CollectionAction` commands (`key`, `label`, `icon`, `onSelect` and optional `disabled`, `danger`). Commands share a single `LumiMenu` with no visible group title; an empty list hides the trigger. The host must confirm destructive actions.

- `LumiBookshelf`: supply `getTitle`, `getImprint`, `getIcon`, `getAccent` and `onOpen`. Only `getCountLabel` (plain text), `getStatus` (`{ label, active }`) and the menu occupy the attached footer. Do not add extra controls or a details link.
- `LumiContentList`: the component renders `titleField`, `getStatus`, `getAvailability`, `sourceField` and `sizeField`. `renderBody(row, index)` is for body content only. The list can own `search` and `pager`; do not duplicate them on `LumiListPage`. Keep technical fields out of the reading pane and use table mode for bulk work.

Set `app.profile` to a registered page path such as `/account/center` to show the Profile button beside the current user in the account menu and mobile drawer. The page can be hidden from the sidebar. Omit this option to hide the button.

Right-click a page tab or press Shift+F10 to lock it or close neighboring tabs. Locks persist with the open tabs for the browser session. The home page stays fixed. Closing tabs on either side or keeping only the selected page preserves every locked tab.

Set `app.notices.page` to a hidden route for the bell's full inbox. It keeps its own breadcrumb without selecting a sibling menu item.

For `data.live` the built-in bearer provider shares one stream across same-origin tabs with the same endpoint and signed headers, including tenant and locale. Web Locks elect a reader, and BroadcastChannel delivers events to the other tabs. Browsers without these APIs or Web Crypto, cookie sessions, custom authentication and request hooks keep independent streams.

Keep settings form headings and field labels text only. Use icons for section navigation only. The legacy `icon` prop on settings forms, rows and toggle rows is ignored.

Settings use horizontal category tabs and independent group cards. `LumiSettingsRow` places its heading above the fields and its `actions` in a separate footer. Give each editable group its own form values and save/reset actions, and combine their dirty flags for `LumiSettingsPage`. Page-level actions appear once in the footer; read-only sections can set `actions: false`.

The React Admin demo includes Profile, Notifications, Preferences and Security examples, with left-aligned descriptions and right-aligned switches inside each group. Each group saves its own fields through the mock data provider and restores them on reload. Notification delivery and applying saved preferences to a real application's language, tabs or guards are host responsibilities; the demo illustrates the settings form and persistence flow.

Lumi is React-only. React and the other React-side libraries are required peers; only `/catalog` imports without React.

## Account layouts

Set `panels.login.variant` to `"signal"` for the layered Aula mark and unframed form. The mark and submit button follow the panel theme. Use `panels.brand` to override the color with a six-digit hex value on both public account pages and authenticated screens. A custom `panels.login.heroImage` replaces the mark in Signal or enables the illustrated layout for the default variant. Set `heroImageDark` for separate night artwork and `formTitle` to override the sign-in heading. Image URLs resolve relative to the manifest.

Use `panels.login.page` and `panels.login.registerPage` to replace the layout with a trusted public page from your application. Each accepts `{ "src": "./login.json" }` or `{ "module": "./login.js" }`. Include one `AuthForm` in the JSON tree or render `admin.LumiAuthForm` from the base runtime. The active form keeps its provider, validation and success handler. Registration still requires the provider's register method.
