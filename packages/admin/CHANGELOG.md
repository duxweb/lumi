# @duxweb/lumi-admin

## 0.3.0

### Patch Changes

- b1405af: Add an optional Tabs follow menu preference to single and dual layouts. Keep other sections open when closing visible tabs, and avoid repeating module names in tooltips when labels are shown.

## 0.2.2

### Patch Changes

- e4e972e: Add a Custom option to the Pagination page size chooser. Enter a positive integer and press Enter or confirm to apply it, or press Escape to cancel. ListPage now offers 10, 20, 30, 50 and 100 rows per page by default and still starts at 20.
- 4e78630: Add independent `striped`, `columnDividers` and `headerBold` options to ListPage, DataGrid and Table for alternating row backgrounds, vertical column separators and bold headers. All three default to `false`, preserving existing tables.

  Add `hoverHighlight` to ListPage, DataGrid and Table for high-contrast data row hover in light and dark modes. It defaults to `false`, preserving normal hover without changing headers or footers.

  Allow a ListPage Spec to omit its title and state path. Keep panel filter labels, icons and counts together in narrow toolbars.

  Add column emphasis, default alignment, number and percentage formatting, and optional page and grand totals to Table, DataGrid and ListPage. Summarize decimal values before rounding and allow ListPage Specs to load matching totals through the existing table aggregate request.

- b328849: Keep sticky table headers, summaries and pinned columns flush with the scroll viewport. Preserve fractional column offsets in scaled containers and prevent scrolling cells from showing through pinned edges.

## 0.2.1

### Patch Changes

- Ship bookshelf, content-list and search components, improve workspace navigation, table controls and empty states, and preserve the app basename while sorting and paging.

## 0.2.0

### Minor Changes

- Remove idle settings footers and prevent navigation resizing animations when settings open. Soften light theme selection and hover backgrounds across lists and navigation. Give the notification bell compact previews, right-aligned timestamps and a detail dialog for messages without a link. Add a date-grouped inbox with theme artwork, notice details and undo. Support locking pages and closing neighboring tabs through the shared context menu. Use the caption token for secondary entity text in tables.
- Add an optional profile destination to the account menu and mobile drawer. Render settings headings and toggle labels as text, preserving section navigation icons.

  Add the Signal account layout, shared panel brand overrides and a language menu before a protected manifest loads. Support illustrated account pages with theme-specific artwork and a configurable sign-in heading. Custom JSON and JavaScript layouts can embed the provider-backed AuthForm on sign-in and registration routes.

  Use regular-weight alert titles and vertically center single-line alerts, including their icons and close buttons. Tint ghost buttons with the alert text color on hover, focus and press.

### Patch Changes

- Share the bearer event stream across matching browser tabs to keep HTTP/1.1 connections available for page requests. Give the bell's hidden notices page its own breadcrumb and selection.
- Combine open tabs and header controls in one row, align workspace and navigation surfaces, and give sidebar items more room. Add action icons to the tab context menu. Animate the assistant as it enters and leaves the workspace. Give light shell panels a faint shadow and dark shell panels a subtle edge. Use distinct borders on content cards and tables while preserving their backgrounds and internal dividers.

## 0.1.11

### Patch Changes

- Replace large page loading blocks with a short title placeholder and four quiet rows. Avoid shimmer, respect reduced motion, and keep the accessible loading label.
- f59196a: Refresh the single sidebar with theme-aware 42px menu rows and a persistent desktop icon rail. Set `app.sidebar.collapsible` to `false` to keep it expanded. Fix the `text-body` utility so body text inherits its foreground colour.

## 0.1.10

### Patch Changes

- Add grouped vertical columns, automatic chart height, optional legends and fixed decimal precision. Keep horizontal bar charts compatible. Use one point per label and series in grouped columns. Update Lumi UI alongside Admin.

## 0.1.9

### Patch Changes

- Update the fixed Lumi release group. Pin the free icon peer and React starter to 4.3.3 and rebuild Admin with react-remove-scroll-bar 2.3.9. Both archives include their MIT notices. Keep the bundled license review with the Admin assets and verify the selected license options and source evidence during packaging.

## 0.1.8

### Patch Changes

- Improve stream cancellation, request lifecycles and on-demand icon loading. Include third-party notices and verify the published package contents.

## 0.1.7

### Patch Changes

- Sync workspace package versions to `0.1.7`.

## 0.1.6

### Patch Changes

- Tighten vertical spacing between collapsed sidebar menu groups (`data-collapsed` drops trailing header margin and following group padding).

## 0.1.5

### Patch Changes

- Lift `LumiDetailPage` header, description, and actions into `LumiDrawer` sticky header/footer with an internally scrollable body.
- Add busy-state disabling during refetch and a Retry action on `ListPage` load errors; polish `LumiDataGrid` and `LumiRecordPicker`.

## 0.1.4

### Patch Changes

- Add automatic row-level "Reference in chat" quick icon button before row actions in `LumiDataGrid` and `LumiListPage` (controlled by `aiReference`, default `true`) when the AI assistant is enabled.
- Preserve `LumiSelectionExtras` inside `LumiListPage` via `hideSelectionBar` on `LumiDataGrid` without duplicating the selection bar.

## 0.1.3

### Patch Changes

- Add `ListPage` `summary` slot with `.lumi-list-page__summary` wrapper and spacing rules.
- Filter empty-string entries in multi-select `LumiRecordPicker` and add `overscroll-behavior: contain` to import dialog scroll containers.

## 0.1.2

### Patch Changes

- Add `ChoiceMatrix` component with grouped rows, search, collapsible sections, embedded variant, and `rowStatus`/`rowActions` slots.
- Add right-aligned `LumiTooltip` hints to the dual-shell module rail and shell icon buttons, and unify selected nav background with `--sidebar-accent`.
- Bridge global `ai` config from `config.json` into `RichText`.

## 0.1.1

### Patch Changes

- 43a2a8c: Translate API-backed record title/status keys and format timestamps in the active locale. Keep query-backed records and charts renderable while data is still loading.
- 43a2a8c: Show server field errors beside bound JSON form fields and run native field checks before saving settings forms.
- 43a2a8c: Expose successful FormPage responses at resultPath before saved actions, allow a custom multipart upload to replace inherited signing, and let empty date-time fields write ISO instants with valueFormat.
- 43a2a8c: Add what a database-backed menu needs. Tree takes `draggable` and emits `move` with `{ id, parentId, beforeId }` (bind `moved`; `onMove` in React), with before, after and inside drop zones, `droppable: false` nodes and a `tag` after the label. `{ "$can": "system.role.delete" }` checks a permission in any element's `visible` or prop value, `useAccess()` gives JavaScript pages the same check, and `lumi-check` validates it. Manifest menu entries, groups, modules and route menus accept `labels` per locale, shown before the `labelKey` translation; `link` entries open another site and `iframe` entries show one inside the shell without a route. Switching the language refetches cached data, so text the backend translates follows it.
- 43a2a8c: Support recursive directory navigation from backend manifests, including nested route filtering, localization, search, breadcrumbs, and active-page tracking. Preserve route-relative sign-in redirects when Admin runs below a router basename, and accept an explicit input type on JSON form fields.

## 0.1.0

### Minor Changes

- Isolate remote document caches and editable page state across account and tenant changes, and share document loading, signing and invalidation helpers.
- `ListPage` has a `toolbar` slot between its header and the results, where a JSON page puts a `FilterBar`; the list's `filters` read the value the bar binds.
- A JSON page on a route with path params reads them from page state at `/route/params` (`/orders/:id` gives `/route/params/id`), as the `Include` and `Iframe` descriptions already said; opening another record starts the page over. A page's own `state.route` gives way to it.
- A colour mode chosen on the sign-in page of a protected manifest follows the reader into the app.
- Closing the open tab leaves its page first and removes the tab once the reader is on the next one, so choosing to keep editing unsaved changes keeps the tab.
- The router provider writes an array query value as a repeated key.
- `config.json` takes `packKey`, and `createAdmin({ packKey })`: the key of packed manifests, pages and themes when the backend masks them with one (see `/lumi`). Packed answers without a key need no setting.
- A drawer address containing a space or control character is refused: a URL parser trims or drops them, so `?drawer=%20https://…` or `/%09/host` used to pass the same-site check and load a page from another site.
- Manifest, page and theme requests reach the signed client only at this site and the API: an API root written as a path (`/api`) no longer makes every origin count as the API.
- Signing out or losing the session forgets every loaded page, drawers and included pages too, and the reader's open tabs, so the next reader in the same browser tab starts clean.
- Menu items follow the access of the nearest ancestor route when their own route sets none, so a child of a refused parent is no longer offered. `flattenAdminRoutes` entries carry that `access`.
- Links below a router basename route correctly whether written as the address (`/admin/users`) or the route (`/users`).
- A handler named like a built-in Admin action (`navigate`, `openDrawer`, `closeDrawer`) is refused by name when the Admin is created, instead of failing every page at render.
- With several panels each keeps its own shell storage (tabs, preferences, language) unless `shellStorageKey` is set; `basename` must be a path such as `/console`.
- A console warning says so when the manifest sets `access` on routes but there is no access provider (for example after an extension replaced the sign-in without `accessProviders`).
- `ListPage` shows its `state`; header actions translate `labelKey`; closing two unsaved drawer layers and keeping the lower one no longer lets the next navigation through unasked; a malformed address fragment (`#100%`) no longer breaks the shell. `matchesAdminPath`, which nothing used, is removed.
- Another site inside a page. A route's `page` may be `{ "iframe": "https://bi.example.com/sales" }`: the frame fills the page area, titled by the menu label, with menus, tabs and access as for any route; relative paths resolve against the manifest (or `config.json` for an inline one). `config.json` takes `frameOrigins` (https origins), and `createAdmin({ frameOrigins })`, limiting `page.iframe` routes and `Iframe` elements to those sites and this one.
- `adminMessages` is `adminTranslations`.
- `config.json` renames `i18n.messages` to `i18n.translations`: the translations every page shares, per locale, inline or by URL. A page's own text goes in its `translations` (see `/lumi`).
- Pages written in JavaScript. A route's `page` may be `{ "module": "/pages/report.js" }`: an ES module loaded with native `import()` when the route first opens, once per URL (a failed load retries on the next visit), and rendered with the route's `params` and `query` (`AdminModulePageProps`). In the prebuilt base the module's default export receives the runtime and returns the page component, like an extension module; `createAdmin({ loadPageModule })` decides for compiled hosts, `import()` and the default export by default. Modules are static public files: never sent through `pages`, and only a manifest route can name one — drawer `src` and `Include` open JSON pages only. An inline manifest's `module` paths resolve against `config.json`, and its page `src` values stay as written when the panel has `pages`, so they reach the endpoint as the `path` the backend expects.
- `Include` shows another JSON page in place of an element, for a block several pages share. `src` is written like a route's `page.src` (and goes through `pages` when the panel has it); the page loads when first shown and is cached by `src`. Its state is its own, with `params` at `/include/params`; bound params that change start it afresh. A page that includes itself, directly or further down, or includes nested deeper than `MAX_INCLUDE_DEPTH` (8), shows an error in place. React hosts get `AdminInclude` and `AdminIncludeProvider`.
- Pages served by the backend. A panel (or `createAdmin`) takes `pages: { endpoint, method, data }`: every page `src` that is not a full URL — route pages and drawer pages alike — is sent as `path`, with `data` beside it, to `endpoint` through the default data provider, so it is signed, refreshed and unwrapped like any other request. `method` is `POST` by default; `GET` sends the values as the query. Each page still loads once and is cached by its `src`; a page the backend refuses shows as failed to load; a full URL is still fetched directly. The manifest, extension modules and images are not proxied.
- Shared drawers and modals from any JSON page. `openDrawer` takes `src` (a site or manifest-relative page address) as well as a registered `name`, with `id`, `params`, `title`, `mode` (`drawer` or `modal`) and `size`. The document loads and caches by its address alone; `id` and `params` reach it as page state at `/drawer/id` and `/drawer/params`. Opening from inside a drawer stacks a layer on top (three at most, deeper replaces the top); `closeDrawer` and a layer's close button close that layer and those above it, each layer asking about its own unsaved changes. The address carries every layer (`drawer`, `record`, `drawerParams`, `drawerTitle`, `drawerMode`, `drawerSize`, repeated per layer), so a shared link or a refresh reopens the stack; an address on another site is ignored. `useAdminDrawer()` exposes `layers` and `open(target, { id, params, title, mode, size })`; `readDrawerLayers`, `writeDrawerLayers` and `isDrawerPageSource` are exported. The unsaved-changes scope `routed-drawer` becomes `routed-drawer:<layer>`.
- One config shape for one back office or several. `config.json` loses `api`: `data`, `auth`, `access` and `panels` sit at the root, each one object (named `default`) or a list of items told apart by `name`. `data` items are backends (`url`, `live`, `auth: false`, the old `api.url` and `api.sources`); `auth` items are sign-ins (`mode`, `tokenKey`, `csrf`, `data`, and the endpoints under `endpoints`); `access` items are permission rules; `panels` are the back offices, each with its `path`, `manifest`, `manifestAuth`, `theme`, `login`, `auditLog`, `menuBadges`, `shellStorageKey` and the names of the `data`, `auth` and `access` it uses. One page serves every panel: the address picks the panel whose path holds it (the longest wins), any other address opens `defaultPanel` (else the first) at its own path; a page of its own names one with `data-panel` on the base script or `mountAdmin(config, extensions, { panel })`. Each panel has its own session and cache, a token key per auth name unless `tokenKey` is set, and panels naming the same auth share a sign-in. `selectAdminPanel` and `adminConfigItems` (in `/catalog`) expose the choice. Extensions get `{ config, panel, http }`, and replace providers by name with `authProviders` and `accessProviders` instead of `authProvider` and `accessProvider`; `dataProviders.default` is the mounted panel's backend. `MountedAdmin` adds `panel`. `resolveAdminBaseConfig` also takes a function of the loaded JSON, for a host that fills in part of a panel.
- An extension's `dataProviders` entry may give only `{ onRequest, onResponse }`: the provider the config builds for that name keeps its address and gains the hooks. On `default` (the mounted panel's backend) they reach every request to it — data, sign-in, uploads, the agent, the event stream and served menus and pages; another backend gets only hooks named for it, and hooks for a name `data` lacks fail the mount.
- Extension modules define their actions. `AdminExtension.actions` maps a handler name to `{ params, description }` (zod params), so a page that calls the action is validated like one calling a built-in action, and authoring tools describe it. Every name in `handlers` joins the catalog; a handler without a definition is still accepted, with its params unchecked.
- Menus and pages a backend serves per reader: the manifest, page and theme loaders send requests to the page's own origin or the API's through the app's signed client (credentials, locale, tenant, one refresh on a 401); other origins get a plain fetch, so a token never reaches a CDN.
- Permission strings in the backend's own shape. `createSimpleAuthProvider({ permission: { separator, format } })` builds the string a `{ resource, action }` check looks for: `system/users` + `delete` is `system:users:delete` by default (each `/` of the resource becomes the separator), `system.users.delete` with `separator: '.'`, and `format` reorders it, e.g. `{action}{separator}{resource}`. Every granted segment may be `*` and a trailing `*` covers everything below, so `system:*`, `*:users:delete`, `*` and the existing `orders:*` and `*:*` all work. A nested resource's permission is now `shop:orders:delete` rather than `shop/orders:delete`. `createPermissionMatcher` exposes the same rule for custom access providers.
- Table rows carry their own buttons. `Table`, Admin `DataGrid` and `ListPage` take a `rowActions` slot: its elements (plain `Button`, `Popconfirm`, …) are drawn in every row of the `kind: "actions"` column, each with its own `on`, so Edit can `setState` a dialog open while Delete runs `delete` behind a confirmation. Props read the row through native `$item` and `$index`; before a control's action runs the row is written to the bound `activeRow`, so params read it with `{ "$state": "/table/row/id" }` (native `$item` in action params is a state path, not a value). A click on a control does not also fire `rowClick`. Without the slot, the column's `actions` menu and `rowAction` work as before. React hosts pass `renderRowActions(row, index)` to `LumiTable`; `rowActionsRenderer` builds it from slot children inside a native repeat scope.
- The demo adds “CRUD”, the CRUD guide's JSON page, and its mock refuses a duplicate customer name with a field error.
- One request path, with the credentials owned by the auth provider. `createHttpClient` (in `@duxweb/lumi`) sends every request: it asks the `AuthProvider` for the request's credentials through the new optional `authorizeRequest({ url, method })`, which returns headers and/or fetch `credentials`, so a bearer token, an API key, a signature or a cookie session with a CSRF header are all written once, in the provider that keeps them. It adds `Accept-Language` and the tenant header, encodes JSON, and on a 401 calls the provider's new optional `refresh()` once (shared by concurrent requests) before sending again; a non-2xx answer becomes a `DataProviderError`. Headers a request names itself never override the auth's. `http.extend({ baseUrl, auth: false, headers })` reaches another backend without the app's credentials, and a 401 from such a client does not sign the reader out.

  `createSimpleDataProvider` takes `http` instead of `getToken`, `tokenHeader`, `getLocale`, `getTenant` and `fetcher`, and exposes it as `DataProvider.http`; uploads, the agent and `createSseLiveProvider({ http })` sign through the same client, so `upload.headers` and `agent.headers` are only for extra headers and `agent.credentials` is gone. `createLumi` takes and exposes `http` (built from `authProvider`, `i18nProvider` and `tenantProvider` when not given). `createSimpleAuthProvider` runs its own sign-in requests through an HttpClient (`http` option) and gains `mode: 'cookie'` with `csrf: { cookie, header }`, and `endpoints.refresh`; `SimpleAuth.getToken` is removed. `dataProviderAuth`, `withSourceAuth` and `DataProviderAuth` are removed.

  In Admin, an `auth` entry takes `mode`, `csrf` and `endpoints.refresh`, and each `data` entry takes `auth: false`. Extension options are flat: `authProviders`, `accessProviders`, `i18nProvider`, `tenantProvider`, `liveProvider`, `auditLogProvider`, `toastProvider`, `notificationProvider`, `validator`, `upload`, `agent` and `env` sit beside `dataProviders` instead of under `providers`, and a module's `dataProviders.default` replaces the panel's provider. Extension module functions receive `{ config, panel, http }`, `http` being the app's signed client at the panel's backend. `getToken` is removed from the extension options and from `MountedAdmin`, which exposes `http`. The demo mock answers cookie sessions as well.

- Menu items without a `group` or `module` share a default one whose label is translated (`lumi.admin.workspace`, 工作台 in Chinese) instead of always reading "Workspace".
- Account pages beyond sign-in. `AuthProvider` gains optional `register`, `forgotPassword` and `updatePassword`, with the `useRegister`, `useForgotPassword` and `useUpdatePassword` hooks; registering goes through the same session queue as `login`, so a provider that signs the new account in resets cached session data the same way. `createSimpleAuthProvider` offers each one only when its endpoint is set (`endpoints.register`, `forgotPassword`, `updatePassword`), and the base config takes them under an `auth` entry's `endpoints`.

  Admin adds `/register`, `/forgot-password` and `/reset-password` for an auth provider that implements the matching method, as `LumiAdminRegister`, `LumiAdminForgotPassword` and `LumiAdminResetPassword`. Sign-in links to them: "Create an account" (hidden with `login.register: false`) and "Forgot password?" opening the reset page instead of the administrator toast. The reset request never says whether an address has an account, and a reset link without its token asks for a new one.

  All four share `LumiAuthLayout`: the brand and display tools along the top with an optional help link, and beside the card the host's own copy: an optional badge, a headline with a phrase drawn in the brand colour, a description and a list of points (icon, title, one line), over a thin wash of the brand colour. New `login` options: `badge`, `heroHighlight`, `help`, `register` and `assignedNote`. The sign-in page's class names move from `lumi-login__*` to `lumi-auth__*`.

- Lumi UI adds the `ActivityFeed` component: an avatar, one sentence with the actor and target in strong text, a context line with an optional status badge, and the time at the end of the first line; a phrase can place `{actor}` and `{target}` for languages with another word order. `Timeline` puts the time at the end of the title's line by default (`datePlacement: "below"` stacks it), centres its markers on the title line, threads one continuous rule through them, and draws current as a brand ring on a halo and upcoming as a hollow ring. Lumi Admin adds `valueTone: "muted"` to `ProportionList` for a secondary count, and the detail page timeline keeps the time under the title. Lumi ships English and Chinese text for the feed's empty and loading states.
- 1b99427: No-build base mode. `@duxweb/lumi-admin` ships a prebuilt base (`dist/base/lumi-admin.js` and `.css`) that boots a complete Admin from JSON: `adminBaseConfigSchema` describes the API, manifest, theme, messages and extension modules, read from `window.LumiAdminConfig`, a JSON script block or a `data-config` URL. Callbacks JSON cannot hold go in `window.LumiAdminSetup`; plain ES extension modules receive the base runtime (React, Lumi, UI, Admin, json-render, zod) and register components with zod props. `mountAdmin(config, extensions)` and `composeAdminExtensions` serve compiled hosts the same way. `@duxweb/lumi` adds `createSimpleAuthProvider`, the bearer-token auth and `resource:action` access convention behind the base's defaults. The sign-in page takes `heroTitle`, `heroDescription` and `highlights` through `createAdmin({ login })`.

  A config read from a URL resolves its relative URLs (manifest, theme, messages, modules, API root) against that file, so a deployment below a subpath works on every route; `resolveAdminBaseConfig(source, overrides)` merges what a compiled host supplies in code before validation, and the mounted Admin exposes `config` and `getToken()`.

- Add `LumiCodeExample`, a documented example frame: a title and short explanation, then the source and its live result side by side once the example is wide enough (stacked otherwise), with the code always visible.
- 1d9b6fc: Dashboard widgets (DashboardCard, MetricCard, StatStrip, MatrixChart, BarChart, ProportionList, Pipeline, Segmented) are in the Admin Catalog and registry, so a backend can serve a whole dashboard as a native Spec. Derived Admin tokens now follow any `[data-theme]` element, so a theme scoped with `applyLumiTheme(config, element)` restyles Admin components too.
- 218f591: Admin record workflows close the loop:

  - The Shell routes same-origin `<a href>` clicks client-side, so library links (Button `href`, Card `href`, RecordCard `href`) no longer reload the app. New-tab, modified, download and external clicks keep the browser default, and a handler that already called `preventDefault` wins. Only clicks inside the Shell's React tree (portaled drawers and dialogs included) are routed; links of a host page that embeds the Shell, such as a site header above a live demo, keep their own navigation.
  - `LumiFormPage` calls `onSaved` after the saved draft has rendered. Navigating away from `onSaved` no longer triggers the unsaved-changes prompt.
  - `LumiRecordCard` gains `href`: the title link stretches over the card, so the whole card opens the record.
  - UI `Card` no longer overrides a `data-link` attribute passed by a host when it has no `href` of its own.

- New agent UI components in `@duxweb/lumi-ui`, each with a Catalog definition and native Registry binding so JSON Specs (including model-written ones) can use them: `PromptInput` (auto-growing message box with attachment and @-context chips, a compact model picker, prompt starters, Enter to send, Shift+Enter for a new line, and a stop button while `streaming`), `ChatMessage` and `MessageActions` (Markdown answers with a streaming caret, citation chips that preview their source on hover or focus, copy, regenerate, thumbs up/down and follow-up suggestions), `Thinking` (a working pill with phase and elapsed time that settles to a check with the time taken, plus foldable steps), `ToolCall` (status, duration and JSON input/output in `CodeBlock`), `Approval` (human-in-the-loop confirmation before a registered action, with a narrowable item list, risk tone and approved/rejected/expired states), `AgentPlan`, `ChangeDiff` (record field changes, or a line diff of two texts in the `CodeBlock` style), `ContextChips` (viewed page with a share switch, removable context items and a usage meter) and `ChatThread`, which renders an array of messages. Interactions go through bound state and events: bound `messages` keep ratings and approval decisions, and `activeEvent` receives `{ type, messageId, partId?, value? }` before each event. The spinner is the only motion; the caret stops for readers who prefer reduced motion.

  The components share one documented message contract, exported framework-free from `@duxweb/lumi-ui/catalog` (`agentMessageSchema`, `agentMessagePartSchema` and a schema per part): `{ id, role, parts, status? }` with `text`, `reasoning`, `tool-call`, `approval`, `plan`, `diff`, `source`, `file` and `context` parts. Names follow the Vercel AI SDK `UIMessage` where they mean the same thing, so backends convert with a small mapping. `LumiMarkdown` renders the safe Markdown subset the answers use: no raw HTML, and only http(s), mailto, tel and relative links.

  `LumiAssistantPanel` is recomposed from these components. `LumiAssistantMessage` is now the message contract (`parts`, `status`, `feedback`, `suggestions`) plus an optional host-rendered `content`; the `steps`, `citations` and `action` fields are replaced by `reasoning`, `source` and `approval` parts, with approval decisions, ratings, regenerate and source clicks passed through the new `thread` prop. New props: `streaming`/`onStop`, `models`/`onModelChange`, `references`/`onReferencesChange` and `attachments`/`onAttachmentsChange`; `onAttach` now receives `File[]`.

  Controls that sit in a line of text or a chip (inline citations, chip remove buttons) carry `data-hit-area`: the Admin touch rules leave their size alone and they reach the 44px target through their own hit area.

  Adds the `lumi.agent.*` messages in English and Chinese.

- Agent UI redesign. Consecutive thinking and tool calls in a message gather under one activity line that shimmers with the current phase while working and folds to "Thought for 3.8s, used 2 tools" once settled; steps, tool calls and plan steps share a timeline with connector lines. New `AgentQuestion` component and `question` message part (single, multiple or written answers, skippable, folds to one line once answered). Approval gains `lines`, `fields` and `total` for order-style confirmations, plus `running` and `failed` states, folds to one line once decided and hides items beyond five. ToolCall gains `summary`. DescriptionList gains `bordered`. Answers drop the assistant mark; follow-ups read as quiet links, a failed answer as one line with Try again, and actions show on the latest answer and on hover elsewhere. Sources fold into one counted line; user messages offer copy and edit (`onEditMessage`, the `edit` event with the message text); a scrolled-up thread offers Jump to latest; the composer is a soft rounded card with a round send button, capped to the thread column. New `AgentMentionPicker` (the @ picker: search, a tab per kind, highlighted results, keyboard picking; picks become context items; in Admin, `sources` searches one DataProvider resource per tab) and `AgentSessionList` (compact or detailed, status dot slot, groups, search, New chat). Context and file chips are soft filled. Approval items read as a framed list with row lines.

  Agent session service in `@duxweb/lumi`: `createAgentSession` streams replies in the AI SDK UI message stream format (SSE, `x-vercel-ai-ui-message-stream: v1`) and merges the chunks into agent messages — text, reasoning with its duration, tool calls, sources, files, suggestions and `data-approval` / `data-question` / `data-plan` / `data-diff` cards. It sends, stops, retries, edits, and continues after approvals and answers, refusing a second send while a reply is under way. `createHttpAgentTransport` posts the AI SDK chat body with the configured `agent` headers; `useAgentChat` and the JSON `AgentSession` component share one session, and the `agentSend`, `agentStop`, `agentRetry` and `agentEvent` actions drive it from a Spec. With `resource` a conversation loads through the DataProvider and the resource refreshes after each reply. Admin passes its auth headers as `agent.headers`.

  Admin `AgentWorkspace`: a full-page conversation over one agent session — the conversations from the `agent-sessions` DataProvider resource, the streamed thread and the composer, with the open conversation in the `?session=` query parameter. In the dual layout the conversations take the shell's second column in place of the module menu; a page claims that column with the new `ShellContextPanel` (or `useShellContextPanel`) and falls back to drawing the content itself where the column is absent, collapsed or too narrow. A decision on an approval or question that arrives before its reply ends is kept and sent once the reply is done, and a thread that stops overflowing drops its jump-to-latest button.

  Admin `useAgentConversation` wraps one conversation and its list — the agent session, the debounced conversation search over the DataProvider, the draft, sending with context, opening and starting conversations — and returns props to spread onto ChatThread, PromptInput and AgentSessionList; the open conversation can be kept by the host (`sessionId` / `onSessionChange`) or by the hook. `AgentWorkspace` and the new `LumiAgentPanel`, the Shell assistant panel connected to an agent endpoint with the viewed page sent as context while shared, are both drawn from it. Agent chips and the secondary lines of selected sessions and highlighted mention options meet the 4.5:1 contrast ratio, as do toned alert titles, the counts of unselected TagSelect options, neutral chips inside dark tags inputs and input prefixes and suffixes. A toast's live role moves to its message, so the toast list holds only list items, and an enabled code editor's content is an explicit tab stop.

  `useHideShellAssistant()` lets a page that is itself a conversation hide the Shell's assistant panel and its toggle while mounted; `AgentWorkspace` uses it. The session list's "New chat" is a primary button, and compact rows show the time beside the title.

  Layout polish: mention options are taller with a framed icon tile that stays visible on the highlighted row; approval and question cards have a tighter head with the action line under the title, roomier item rows and options, and numbered keys distinct from multiple-choice checkboxes (`data-mode` on AgentQuestion); a purchase approval puts Reject beside a wider Pay under a larger total; timeline and plan rows are taller. The ChangeDiff gutter draws old and new line numbers in two equal columns on a quiet band with a hairline before a centred sign column, tints changed rows' numbers, and folded unchanged lines read as one bordered row.

  PromptInput gains @ references and slash commands. With `mentions` (`types`, static `options`, `placeholder`), an @ typed at the start of a word or the @ button opens the reference picker over the box; a pick becomes a `context` chip in place of the typed @, and Escape keeps the @ as text. With `commands` (`value`, `label`, `description`, `icon`, `prompt`), a box holding only `/` and part of a name lists them; arrow keys, Enter or Tab pick, Escape closes; a command with a `prompt` fills the box, others write `command` and emit `command`. `connectPromptInput(mentionPicker)` builds the registry body with a host's picker. In Admin, PromptInput `mentions.sources` searches one DataProvider resource per tab, and `useAgentConversation`, `AgentWorkspace` and `LumiAgentPanel` take `mentions` and `commands`: picks go with the next message as context and clear once it is accepted, and a command without a `prompt` reaches `onCommand` or is sent as its label.

  Thinking and activity headers are a compact pill of status and time, the current phase or summary moving to its tooltip. Approval no longer shows its `action` name to the reader; it identifies the decision for the host only.

  Agent bridge: the agent sees the running front end and does light work on it, filling and pointing, with nothing declared per component; business writes belong to backend tools. `LumiSpecPage` registers the page it renders with `lumi.agentBridge` (`agent={false}` opts out): its elements with `$bindState` props, `statePath`, `href` or `on` events, their labels, resources and fields, and the page state; events split into light `events` (only actions in `agent.safeActions`, no `confirm`) and `writes`. The Admin Shell registers the current route, the menu routes and how to open them. `useAgentChat` sends this snapshot as `ui` with every request, with `clientTools` and `approvalMode`. The client tools: `ui_navigate` opens a route and waits for its page, failing when the move is held by an unsaved-changes prompt; `ui_set_state` writes a bound path or below; `ui_trigger` fires light events only and refuses writes. A call answering a page the reader has left is refused, and values the reader changed since the snapshot, or the form field they are typing in, are kept and reported as `kept`. The session runs client tool calls a reply leaves open and goes on with trigger `tool-output`; a client tool may ask first with `approval` in `ask` mode, which the bridge tools never do. The approval mode is for backend tools: PromptInput `approvalMode` shows the permission switch ("Ask every time" / "Full access"), `useAgentApprovalMode()` reads and sets it, and it is kept in local storage.

  A notice's live role moves from its list item to its body, so the notifier list holds only list items, as the toast list already does.

  Table selections and highlights for the agent. `LumiSelectionExtras` adds commands to the selection bars of every table below it (read with `useSelectionExtras`); a table, DataGrid or ListPage shows its bar for them even without bulk actions, and each command gets the selected keys with the loaded row of each. The Admin Shell adds "Reference in chat" while an assistant panel is there: the rows become `record` context chips whose new `data` field carries their fields to the agent, and the panel opens (`bridge.reference` / `bridge.onReference`, kept until a conversation listens). A fourth client tool, `ui_highlight`, points at things: with `keys` Lumi dispatches the `lumi:highlight` window event (`LUMI_HIGHLIGHT_EVENT` in Lumi UI) and every table marks the matching rows with an accent bar, scrolls to the first and lets the mark fade after four seconds; with `element` the visible button, link or tab of that label flashes (`data-agent-flash`, a pulsing accent ring) outside elements marked `data-agent-surface`, such as the assistant panel. The UI snapshot carries the current Admin workspace read only; the agent never switches it.

- 9434d31: Replace the unpublished Lumi page protocol and renderer with native json-render Spec, Catalog, Registry, StateStore and actions. Deliver three product layers with neutral roots and explicit React entrypoints: Lumi services, shadcn-style Lumi UI, and Lumi Admin. Migrate data, form, auth, upload and guarded routing behavior; share Catalog validation across runtime, the TypeScript checker, MCP, docs and React scaffolding.

  This is a breaking pre-1.0 cutover: remove the old core/schema/runtime/react/vue packages, old UI/Admin package names, RendererContract and Rust/WASM engine. Existing consumers must adopt native Spec and the new public entrypoints; no compatibility translator is included.

  Unify Admin forms and lists around separate section, summary, filter and result cards. Share typography, weight, radius, spacing and control tokens with Lumi UI, retain responsive page widths and existing save/validation/dirty guards, and scale default sizes with the root font size.

- 35b253b: Selection and surfaces follow the design draft.

  - Two kinds of selection: rows in a list (options, menu items, days) use a brand tint and brand text without an edge; button-like choices (tabs, segmented options, presets, filter chips, choice cards) use the new `--lumi-choice-*` tokens.
  - Concentric radii: padded containers redeclare `--lumi-radius-item` as their own radius minus their inset.
  - The `info` status follows the brand by default; charts take a separate `--lumi-theme-chart-4` seed.
  - Range calendars show their months side by side from `sm` up; the time panel fits its columns; the preset column's rule reaches the bottom.
  - Buttons in a column Stack or a Card body keep their own width.
  - Overlay bodies that scroll are keyboard-focusable.
  - Admin: the segmented control fits its content; a table list always shows its views band with a record count (`lumi.list.count`); a record list that is a card's whole body runs edge to edge with 12px rows; record cards have tighter footers; RecordList status accepts every Badge tone.
  - Focus: a focused or open field shows a 2px brand edge over a faint brand tint (`--lumi-focus-bg`), with no halo; picker, cascader and select triggers share `FIELD_TRIGGER_CLASS`. Selected chips and presets are an inverse primary fill; selected options on a track are a shadowed pill (an inverse pill in dark); choice cards take a primary edge.
  - Warning bars and dots use a bright amber fill tier derived from the warning seed.
  - Timelines use one marker geometry (9px dots on a 1px rule, 14px between events); steppers show numbers, a check for done steps and a brand rail behind them.
  - Table loading rows keep the data row height (`--lumi-row-height`); date-time panels let the time columns fill the calendar's height.
  - Avatars with initials sit on a tint picked from the name; new `AvatarGroup` stacks overlapping avatars and collapses the rest into a "+N" avatar.

- New `Example` Admin component for documentation pages written in JSON: a card with the live result of its children and a Preview / Code switch whose Code view shows those children as a native Spec (with the state they read), highlighted in `CodeBlock` and sized to the room the result had. `id` anchors the card for in-page links (`#id`). React hosts can use `LumiExample` with their own `source`; `exampleSpec(spec, id)` cuts an Example's subtree out of a page Spec.

  `LumiSpecPage` now names the Spec it renders: `useLumiSpec()` reads it, and `LumiSpecSource` provides one for hosts that render with the plain json-render `Renderer`.

  New `LumiPreviewCard`: a gallery tile with a fixed-ratio preview on a muted surface (inert and hidden from assistive technology, optionally scaled down), a category badge and a one-line description, the whole card linking to its subject. `LumiCardList` takes `minItemWidth` for its narrowest column.

  In-page anchors no longer shift the Shell. The Shell's frame, sidebar, workspace and assistant panels clip their overflow instead of hiding it, so `scrollIntoView` and fragment navigation can only scroll the main area; and the main area brings `location.hash` into view itself, also when the target renders after the page loads.

- Long-form content components: Prose typesets whatever it wraps, Markdown renders headings with anchors, task lists, tables, highlighted code and captioned images, and Html sanitizes an editor's markup with DOMPurify (a private, lazily loaded instance) before drawing it in the same styles. Admin adds Article with tags, byline, cover, a Markdown or HTML body and a sticky table of contents that follows the reading position.

  Pagination gains `variant`: `pages` (default) shows numbered pages with ellipses such as `1 2 3 … 10`, `simple` keeps `3 / 12` between the arrows; the page size picker is the Lumi Select; each ellipsis opens a go-to-page box on hover, click or keyboard. Prose sets hierarchy by colour role and weight (headings and bold strongest, body one step back, captions and markers quieter) with a wider heading scale, and Article's title and lead step up to match. Top and bottom drawers are a centred, width-limited sheet (512 / 640 / 896) without the grip bar, floating off the edge above phone widths. Table drops its count row when every row is already shown. Example cards stretch their last code block so stacked results end with their row. Also: a one-surface Frame, smaller stepper circles with centred connectors, tooltip fades, calendar ranges joined at their inner edges, auto-width advanced filter controls, quieter avatar tags, no zoom icon on image tiles, and messages without trailing punctuation (screen-reader announcements keep their sentence breaks).

- Dashboard charts get real shapes. `BarChart` is now a column chart with a rounded axis, gridlines, optional value labels and one emphasised column (`highlight`, `axis`, `max`). The new `FunnelChart` draws a centred SVG funnel: tapering bands joined by connectors that show stage-to-stage conversion, with `color` and `scale` (`sqrt`/`linear`) props. `ProportionList` becomes a ranking: sorted descending, the `other` item last in a neutral tone, and an optional share column (`sort`, `showShare`). The UI `Chart` bar type draws solid rounded bars instead of the segment meter.
- Data layer: tenants, live updates, mutation modes, permissions in JSON, URL-synced lists, import/export, document titles and an audit log.

  - **Tenants.** `createTenantProvider({ initial, options, storageKey })` and `LumiConfig.tenantProvider`; `useTenant()` reads and switches it. A switch resets every Lumi query in the same frame, so nothing from the previous tenant stays on screen. `createSimpleDataProvider` sends it as `X-Tenant` (`getTenant`, `tenantHeader`). In Admin the sidebar workspace is the tenant: `mountAdmin` stores it per app and adds the header to data, upload and agent requests.
  - **Live updates.** `LiveProvider` (`subscribe`, `publish`) and `createSseLiveProvider({ url, headers })`: one fetch-based SSE stream that carries the request headers and reconnects with backoff. Events on `resources/{resource}` refetch the lists and the records they name (`liveMode`: `auto`, `manual` or `off`, also on the JSON `Query`). `useSubscription` and `usePublish` cover other channels. In Admin, a `data` entry's `live` turns it on, and the stream reopens when the tenant changes.
  - **Mutation modes.** `mutationMode` on update and delete, for hooks, the JSON `update` and `delete` actions, and `LumiConfig.mutationMode`. `optimistic` changes cached lists, pages and records at once and rolls them back on failure. `undoable` also waits `undoableTimeout` with an Undo notice before sending. Forms always wait for the server.
  - **CanAccess.** `<LumiCanAccess resource action fallback>` and the JSON `CanAccess` element, which has a `fallback` slot and writes `{ can, loading, reason }` to `resultPath` so other elements can bind `disabled` or `visible` to it.
  - **URL-synced lists.** `useTable({ syncWithLocation })` and the Admin `ListPage` prop keep page, page size and sort in the query (`page`, `pageSize`, `sort=field:asc`). Reloads, shared links and back/forward restore them, and a string value prefixes the parameter names.
  - **Import and export.**
    - `useExport` and the `exportList` action download every record that matches the filters, page by page, as CSV or JSON. The CSV is UTF-8 with a BOM so Excel opens it, and spreadsheet formulas are neutralized.
    - `useImport` and the `importList` action read a CSV or JSON file. Headers are mapped by field or label, with `number` and `boolean` columns. Records are created one at a time, or in `createMany` batches when `batchSize` is set. Refused rows are skipped, progress goes to `progressPath`, and the result is reported in a notice.
    - The CSV and file logic is shared in core (`toCsv`, `parseCsv`, `readRecords`, `runExport`, `runImport`). The browser's save and pick steps come from `browserTransferHost`.
  - **Document title.** The Admin shell sets the browser title to `{page} · {app}` from the route's label. `app.documentTitle` changes the template, or turns it off with `false`. `useDocumentTitle()` lets a page name its record. Sign-in pages show the app title alone.
  - **Audit log.** An optional `AuditLogProvider` (`create`, `get`, `update`) records every accepted write from hooks and JSON actions, and each import as one event with its counts. Writes that are refused or undone are not recorded, and a log that fails does not fail the write. `createDataAuditLogProvider` keeps the log as a DataProvider resource. `useAuditLogList` reads it and refreshes after writes. In Admin, `AuditLog` / `LumiAuditLog` shows a resource's or record's history as an activity feed, and a panel's `auditLog` turns it on.
  - **Data providers.** One app can use several backends, each a `DataProvider` named in `dataProvider: { default, ... }`; an adapter for another API (Strapi, a legacy envelope) is just another `DataProvider`. `LumiDataProviderScope` sets the provider for a part of the app, and an Admin manifest route's `dataProvider` applies to it and every route below it; hooks, Query and data actions use it unless they name a provider with `dataProviderName`, and each provider keeps its own cache. A backend the app does not sign for is a client with `auth: false`, whose 401 does not sign the reader out. In Admin, a `data` list gives more createSimpleDataProvider addresses by name, and modules register their own providers with `dataProviders`.
  - **Extensions.** The manifest's `app.assistant` describes the Shell assistant (endpoint, @ tabs with their DataProvider sources, / commands, suggestions), and modules add `assistantCommands` and `assistantMentions`. Every module's `onEvent` and `onWorkspaceChange` runs, in order; a command without a prompt reaches them as `assistant.command`. `useAssistantContext` and the JSON `AssistantContext` element offer page context (such as the selected rows) to the assistant as removable chips.
  - Prebuilt base: `window.LumiAdminSetup` takes one extension or an array, and `LumiAdmin.use(extension)` adds more from scripts after the base; all merge before mount in order (config modules, setup, use). An extension may also replace the tenant, live and audit-log providers, and the request headers, sources and event stream follow a replaced tenant provider.

- 9434d31: Adopt the floating-panel design. UI separates two colour roles: `primary` stays the neutral high-contrast main action, and a new `brand` token (theme seed `brand`, default `#2d5bff`) drives the new Button `appearance="brand"`, selection controls, selected rows, focus rings and the first chart colour. The neutral ramp is seeded from zinc, the type scale is denser (13px labels and buttons, 14px titles carried by weight) and radii are 7/10/12px; table headers drop their fill for a single rule above and below. Admin places the rail on a canvas with the context sidebar, workspace and an optional `assistant` panel as separate surfaces, moves menu search into the header, puts theme and account at the rail's foot in the dual layout, and lets bulk actions take over the views row while rows are selected.
- 0e4ceb7: Generic parts that replace app-level CSS:

  - UI `Icon` renders any HugeIcons free icon by name (`delivery-truck-01` or `DeliveryTruck01Icon`); names outside the bundled set load on first use. `LumiIcon`, `useOutlineIcon` and `loadOutlineIcon` are exported, and Button, row and selection-bar actions accept any icon name.
  - UI `Progress`, compatible with the json-render shadcn Progress, with `tone`.
  - UI `Card` gains `icon` (header icon) and `href` (the whole card becomes one link), and omits the empty body when it has no children.
  - UI `Table` gains `highlightField` to tint flagged rows; muted text on highlighted and selected rows steps up to secondary so it keeps 4.5:1 contrast.
  - Admin `LumiAssistantPanel`: a generic assistant thread with confirm-before-run action cards, history and a composer, for the Shell `assistant` slot.
  - Admin `RecordList` rows gain `checked` (a to-do list) and `progress`; `DashboardCard` gains `flush` for edge-to-edge content.
  - Admin `style.css` now carries the document base (box sizing, body background, colour and font) inside `:where()`.

- 1e90575: Every framework string now goes through i18n, and the account menu switches language:

  - New `LumiUiTextProvider` and `useUiText` in `@duxweb/lumi-ui`. UI components take their strings and locale from the provider and fall back to English without one. Calendar month names, weekday names and the first day of the week follow the locale.
  - `@duxweb/lumi` and `@duxweb/lumi-admin` ship the matching `en-US` and `zh-CN` catalogs. A new test fails when a source key is missing from a catalog or its placeholders differ.
  - Admin bridges its i18n provider to the UI package and keeps `<html lang>` and `dir` in step with the locale.
  - `adminAppSchema` gains `locales`. With two or more entries the account menu and the mobile navigation offer a language choice, persisted per app. `useShell()` exposes it as `locale`.
  - `subtitleKey` on the Admin app is now honoured.

- ImageGrid is now an image uploader with the same contract as Upload. The upload tile opens a picker and the grid takes dropped files, checked against `accept` (default `image/*`), `maxSize` and `max`; each file becomes a tile with a progress ring and cancel, failures stay as tiles with retry, and `n/max` shows under the grid. Both fields share one per-file queue (`onUploadFile`, `onUpload`, `onCancel`), and `onFiles` hands accepted files to a host that uploads them itself. Tiles reorder by pointer drag (a long press on touch) over a placeholder with a smooth reflow, or from the keyboard (Space to pick up, arrows to move, Space to drop, Escape to cancel) with live-region announcements; Set as cover moves an image to the front. Items gain an optional `thumbnail`.

  Breaking: the `add` event and `onAdd` are removed; pick files through the grid itself, or pass `onFiles`. `connectUpload` now connects any upload UI (it passes the component's own value shape through and applies `checks`), and Admin registers `ImageGrid: connectUpload(LumiImageGrid)` with the same `upload` prop as Upload.

- a0ba52d: New generic components so pages and Specs need no app CSS:

  - UI: `Stack`, `Grid`, `Separator`, `Heading`, `Text` and `Avatar`, with the same names and props as the json-render shadcn catalog (nullable props accepted), plus `CodeBlock` for read-only source. `Stack` adds `wrap`, `Grid` adds `minColumnWidth`, `Avatar` adds `showName`/`description`.
  - UI: `DescriptionList` gains `layout: "rows"` and full-width items (`span: "full"`) that wrap long text.
  - Admin: `LumiRecordList` (also in the Catalog as `RecordList`) for compact record rows in feeds, drawers and side panels; `LumiPage` gains `stack` to space its sections.

- Sign-in page refresh:

  - The brand panel uses the primary ink instead of an info gradient (a step below the card in dark mode); info stays an accent on the mark, feature icons and the demo shortcut.
  - The brand shows the mark and product name only; the `tagline` prop (the app subtitle under the name) is removed.
  - The "Protected by your organization's access policy" note and its `lumi.login.security` message are removed.
  - The demo account hint moves under the sign-in button as a quiet dashed note, and "Forgot password?" reads as a secondary link.
  - The panel's pitch and features are centred as one block, with only the copyright at the foot.
  - Below 860px the page drops the card and the folded brand band: the brand and the display tools share one top row, the form sits on the page, and the copyright closes it.

- The sign-in page is redesigned: one card on the canvas with the form beside a brand panel drawn from the info colour, folding into a compact header band below 860px. It has a theme switch (light / dark / system) and a language menu in the top-right corner that work before sign-in and save to the Shell's own storage, so the Shell opens in the same mode and language, and signing out keeps them. The form adds a password show/hide toggle, "Remember me" (sent to the auth provider as `remember`), "Forgot password?", `autocomplete` hints, required-field messages, and an inline alert in a live region for rejected credentials; connection failures stay a toast.

  `login` config (and `createAdmin({ login })`) replaces `highlights` with `features` (`icon`, `title`, `description`) and adds `demo` (a demo account hint that fills the form), `forgotPassword` (`false`, `href` or a toast `message`), `remember`, `links` and `copyright`. Configured strings, and the auth provider's error message, are looked up in the app's messages first, so a JSON deployment can translate them. `AdminColorModeProvider` takes `storageBase` to save the chosen mode at once.

  The default logo mark (the title's initial) is now white on the info colour in both themes, in the rail, the workspace head, mobile navigation and the sign-in page; a configured logo image is unchanged. `LumiInput` passes `autoComplete` through to the input.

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

- New `LumiSettingsForm` (JSON `SettingsForm`): one settings card bound to a record with a per-card `saveMode`. `auto`, the default, saves each change through the same form submission: switches, selects and other choices on change, text and number fields on blur or Enter, unchanged values are skipped and invalid ones stay unsent beside their error. Saves run one at a time per card and coalesce to the latest values; a failure rolls the card back, raises the error toast and offers Retry. The heading shows saving, saved (fades after two seconds) or failed in a fixed-width live region, and the card has no footer. The leave guard only stops navigation while a save is running or an invalid value is held. `manual` keeps the Discard / Save footer, disabled while clean, for changes that need confirmation such as passwords.

  `LumiSettingsRow` takes `status` and `ref` and passes other section attributes through; `LumiToggleRow` takes `error`; `LumiSaveStatus` shows a spinner while saving.

- b82b21a: The sidebar head is the menu search or the workspace, chosen by `app.search` (`sidebar` by default, `header` or `none`). With two or more `app.workspaces` the workspace head is a switcher; `createAdmin({ onWorkspaceChange })` receives the choice. The current module on the rail is an inverse primary tile, the rail no longer doubles its gap to the sidebar, shell toggles that are on read in the info colour, and `rounded-lg` in Admin resolves again (it pointed at a removed `--lumi-radius`).

### Patch Changes

- 55ba4ec: New tokens `--lumi-band-height`, `--lumi-tabbar-height`, `--lumi-fs-metric-sm` and `--lumi-fs-micro`. Admin toolbars and action bands share one height, underline tab strips share one height, data grid cells use the body size like the UI table, detail values, timelines and the assistant thread use the body size, chart axes and stat figures read the new type tokens, and the remaining hard-coded radii read role tokens. Login fields and the submit button use the large control height.
- Side-by-side dashboard cards end level. `Pipeline` lists one breakdown row per stage (swatch, name, count, share) under its bar and spreads the rows over a stretched card; containers 640px and wider keep the legend grid. A `Timeline` or `ActivityFeed` that is a `DashboardCard`'s whole body spreads its entries the same way. A `RecordList` status without a figure ends on the trailing edge. `Segmented` grows with its touch-sized options on phones instead of clipping them. On phones, truncating table columns keep an 8rem floor and the table scrolls. The Timeline's screen-reader tone text is translated.
- d1fb343: Dark status tones are re-lit to the design palette: bright green and amber, and soft badges are the tone over a faint wash of it. Lists keep their rows and table chrome while a filter, sort or page refetches, instead of blanking or reshaping the table. A list page shows the selection bar whenever rows are selected, with a localized count, and destructive bulk actions read as red outline buttons.
- New `ColorSwatches` component (`LumiColorSwatches`): a color chosen from an inline row of swatches instead of a popover field. It is a radio group: arrow keys, Home and End move and select with wrap, only the chosen swatch is in the tab order, and every swatch is named by its `label` or its hex. `swatches` takes hex strings or `{ value, label }`; `size` is `sm`/`md`/`lg` (24/28/32px, 32px with a 44px hit area under a coarse pointer) and `shape` is `circle` or `square`. `clearable` starts the row with a slashed "no color" swatch (value `""`); `allowCustom` ends it with a + tile that opens the full ColorPicker panel, and the picked color joins the row as a selected custom swatch that stays offered. The chosen swatch shows a check whose color follows the swatch (light while it clears 3:1, otherwise near-black) and a 2px ring in its own color 2px off its edge; every swatch carries a faint inner edge so black stays visible on dark cards and white on light ones.

  ColorPicker's panel is now a shared internal piece, and its preset checks use the same contrast rule. The Admin touch-size rules leave the swatch add tile at its swatches' size. New UI texts: `lumi.color.none`, `lumi.color.customValue`.

- 9434d31: Use content-sized detail cards with the shared page header and responsive sidebar, size dashboard metrics to their count, correct duplicate navigation icon mappings, and distinguish record tabs using their route labels and identifiers.
- c58c775: Controls read role tokens. Every control at one size shares one height, inset, radius and text size (`--lumi-control-*`, `--lumi-control-px-*`, `--lumi-radius-control`, `--lumi-fs-control`); items inside padded surfaces use `--lumi-radius-item`. A chosen item among peers — an option, a day, a tab, a segmented option, a preset, a filter chip, a choice card — uses the new `--lumi-selected-bg/-border/-fg` tint and edge instead of a solid fill, and pointing uses `--lumi-hover-*`. New public status tokens `--lumi-success/warning/info/danger` and `--lumi-text-info/danger` (Admin chart bars read the first set, which was never defined). Touch sizing follows `(pointer: coarse)` only, so a narrow desktop window or an embedded preview keeps desktop sizes. The private `--lumi-ui-control-*` and `--lumi-ui-font-*` aliases and `--lumi-radius` are removed; read `--lumi-control-*`, `--lumi-fs-*` and `--lumi-radius-control`.
- Dark theme eases its whites: text drops to oklch 0.93 and the primary fill to 0.87; the chosen tab or segment takes the eased primary pair instead of pure white; brand and danger buttons step down to seed depth with foreground labels (no pure white); overview cards are one surface with the preview flush to the edges.
- `Grid` accepts `align: "stretch"` so a row of cards shares one height, and the two dashboard panels of a row now do the same. `createAdmin({ assistantDefaultOpen })` starts the assistant panel closed for readers who have not toggled it. A record list inside a flush dashboard card keeps its rows inside the card instead of shifting past its edge.
- 9434d31: Align the Admin pages with the product design. Fix icons inside buttons, selects, tabs, alerts and pagination rendering at 24px instead of their size token.

  Tables gain `bulkActions` with a `bulkAction` event and a selection toolbar (`LumiSelectionBar`), `labelField` and `initials` columns, and single-line truncation so results fit beside the Assistant panel. Toolbar selects accept `labelPrefix`; the advanced-filter toggle reads "Advanced"; filter presets may carry a `count`; datetime cells use a compact `MM/DD` form.

  Add the dot-matrix trend chart, segmented period control and metric icons/units for dashboards; stat cards with icons and badges; `LumiToggleRow` icons, a `LumiFormRow` label action slot, `LumiSaveStatus` and `LumiFormPage.renderActions` for settings and edit forms; `NumberInput.suffix`. The Admin shell supports a `sidebarFooter` slot and menu badges.

  Rebuild the React Admin demo dashboard, orders, order detail, product edit, settings and workbench pages and the Assistant panel to match the design, with consistent mock data.

- New `Empty` component (`LumiEmpty`, ported from the shadcn `empty` item): a glyph on a soft tint, a title saying why the area is empty, a quieter description of what to do next and an optional action as children. `size` is `sm` for tables, cards and panels, `md` for a whole page and `xs` for one quiet line in dropdowns and narrow columns; `tone` tints the glyph for failures, blocked states and finished work.

  `Table.empty` now takes a title or `{ title, description?, icon? }` and draws the `sm` empty state in the row; `""` still leaves the row out for a host that draws its own. Repeater, Timeline, ActivityFeed, charts, Tree, Listbox, Transfer, Cascader search, the searchable Select and the icon picker use the same figure, the option panels in its one-line size. Chart default texts are translated.

  Admin page states (`LumiEmptyState`, `LumiResultState`) are built on it, so a page-level state and an empty table read as one family; the data grid shows its state at the in-table size. `RecordList`, empty Kanban columns and the assistant history use it too.

  `validateDocument` accepts expressions nested in one branch of a union prop, e.g. `{ "title": { "$t": "…" } }` in `Table.empty`.

- Validation messages no longer name the field: they sit next to it, so `minimum` reads "Must be at least 1" / "不能小于 1" instead of "lowStockThreshold must be at least 1". Issues keep their `{ path, code, params, message }` shape, and `{field}` (the path) is still available to host message overrides.

  `createSimpleDataProvider` takes `getLocale` and sends it as `Accept-Language` unless the call sets one, so a backend can return field errors in the UI language. `mountAdmin` wires it to the i18n provider.

- 9434d31: Keep searchable selects and multi-select options inside compact, keyboard-accessible popovers. Show selected values as chips, honor horizontal checkbox groups, and keep stepper icons aligned. Preserve chart canvas dimensions across theme changes and container resizing.

  Keep checked and mixed control states visible when Admin styles load after UI styles. Fit advanced filters and pagination to narrow containers, and preserve control focus rings without outlining the whole drawer on open.

  Let Dashboard content fill at most two responsive columns, preserve natural card heights, and cap settings fields at two columns. Refine the Admin examples with flowing gallery cards that retain native state and a workbench focused on projects, shortcuts, and recent activity.

- Lumi UI menus, dropdowns and popovers share one frosted surface, `.lumi-glass-panel`, built from the new `--lumi-glass-panel`, `--lumi-glass-panel-filter`, `--lumi-glass-border` and `--lumi-glass-tint` tokens. It is opaque when `backdrop-filter` is unsupported or reduced transparency is requested. Inside the panel, muted and danger text step up to their text-safe tiers and hover fills become foreground alphas, so text keeps 4.5:1 over busy content. Lumi Admin's account, workspace, tabs-overflow and column menus use the same surface.
- 4c082aa: Registry controls without a bound or explicit `value` stay uncontrolled, so a JSON `defaultValue` applies to every control (radio groups ignored it). The Admin `Page` catalog entry accepts `stack`, spacing several sections like `<LumiPage stack>`.
- e9efd48: Circle and square buttons with an icon draw only the icon and carry their label as `aria-label`. Bound tabs and steppers no longer receive field validation props, which leaked to the DOM as `invalid`. A record list that fills a card keeps its title inside the card inset.
  An avatar group's overflow count reads in the foreground colour, so it meets AA contrast on the muted disc.
- `Kanban` columns are recessed lanes and cards the raised surface on them, in light and dark. Column headers are tighter, with the count in a muted pill, and a folded column is a narrow lane of the same surface. A card's priority dot sits on the first line of its title, the move menu shows on hover or focus (always on touch screens), and the assignee rides the last tag or due-date line instead of taking a row of its own. While moving, the target column and the card left behind use the selection tint.
- Sign-in page puts the brand panel on the left with the mark at its head and the form on the right; the current module in the dual rail is a grey tile instead of a solid primary one, and menu counts are small pills.
- 31445bb: Popover panels follow two shapes: list panels (select, cascader columns, time columns, row actions, the Admin columns menu) hug their rows with `--lumi-menu-padding` and `--lumi-menu-min-width`, and content panels (calendars) use `--lumi-popover-padding`. Row actions are option-style menu items, and a danger action is red text instead of a filled button. NumberInput replaces the browser spin buttons with its own steppers sized to the control; they step by `step` or the precision and clamp to `min`/`max`. New messages `lumi.number.increment` and `lumi.number.decrement`.
- 2321174: Quieter metrics and readable component descriptions:

  - `Table` columns gain `kind: 'tags'`, which draws an array value as soft badges.
  - `MetricCard` no longer colours the whole number by tone at `sm`: the change chip and the last bar carry it. Its sparkline is lighter and shorter.
  - `MatrixChart` y-axis ticks default to a compact number in the active locale, e.g. `8K`.
  - The 24 UI components whose Catalog description was a placeholder now say what they are for, which also feeds the docs and MCP.

- Lumi adds two feedback channels: a `ToastProvider` with the `toast` action and `useToast()` for one-line messages, which also report unhandled action, mutation, form submit and upload failures, and a `NotificationProvider` with the `notify` and `closeNotice` actions and `useNotify()` for notice cards with a title, description and actions. It also adds the `{ "$t": "key", "params"?: {} }` directive so JSON text follows the active locale; `validateDocument` accepts it everywhere. Lumi UI adds the `Tooltip`, `Menu` and `Accordion` components, the React `LumiSegmentBar` a top-centre toaster (`toaster`, `createToaster`, `LumiToasterViewport`) and a top-right notifier (`notifier`, `createNotifier`, `LumiNotifierViewport`), and keeps muted copy on an inverse `Frame` at a readable contrast. Lumi Admin dashboard charts share one HTML tooltip and its card lists stretch to the row height.
- A drawer's footer keeps its commit buttons at the trailing edge whether or not `footerStart` is showing, so a routed edit drawer's Save no longer jumps from left to right once the form turns dirty. A popover or popconfirm whose slot trigger is its own button carries the popup state on that button only, not on the wrapper around it. A carousel's scrolling track is keyboard-reachable, and its arrow keys step it once focused. A horizontal stepper short of room hides the step descriptions first, then the names of all but the selected step (each keeps its full accessible name); under touch sizing its rule stays on the indicators' centre, a vertical stepper no longer leaves room under its last step, and a stepper without step content leaves no empty panel. In Lumi Admin a stat strip inside a stacked page takes the page's gap instead of adding its own margin.
- 000a102: Date, time and hierarchical pickers, and steadier selection states:

  - New `TimePicker`, `DateTimePicker`, `DateRangePicker` and `Cascader` components share one field-shaped trigger and show their selection in the primary colour. `FormField` gains the `dateRange` field type and the matching widgets; `datetime` and `time` fields now default to the new pickers.
  - `DatePicker` opens on the selected month, and the calendar no longer paints a surface of its own inside a popover.
  - List filters use the same `Cascader` and `DateRangePicker` as forms.
  - Selected Tabs and segmented options invert to the primary colour and keep one font weight in every state, so selecting one no longer shifts its neighbours.

- Table columns take `wrap: true` for prose such as a description or a contract note: the text wraps inside the column instead of widening the table, with a floor so a narrow table scrolls rather than squeezing it to a word per line.

  A submit button placed directly in a `Form` keeps its own width, as it already does in a `Card` or a vertical `Stack`. The page-size `Empty` (`size="md"`) titles itself like a page section.

  A page that is only a state — a result, an exception or a page that failed to load — now sits at the optical centre of the region the Shell gives it instead of at the top of an empty well. Below 768px the segmented control and tab tracks grow with their touch-sized options instead of clipping them, and number steppers are no longer stretched to the touch height inside one control.

- 04fe79e: Filters no longer lock while a query is in flight: immediate filters stay enabled and focused, and typed filters commit once typing pauses. `useTable` keeps rows, total and aggregate on their last agreed snapshot until both queries answer, so stats and rows never blank between filters. An empty data grid draws one centred empty state under the header with no blank row above it. Grid rows get 12px vertical padding, the shell tab strip keeps one weight for the active tab, and the sign-in page is a split layout with a brand panel (`heroTitle`, `heroDescription`, `highlights`).
- Consistent public API before the first release.

  - **Provider factories** all start with `create`: `createSimpleDataProvider`, `createSimpleAuthProvider`, `createSseLiveProvider`, `createDataAuditLogProvider`, beside `createTenantProvider` and `createI18nProvider`.
  - **Request methods** are upper case everywhere, as in uploads: `GET`, `POST`, `PUT`, `PATCH`, `DELETE` (the JSON `request` action, `custom`, `RequestMethod`).
  - **Audit log** reads use `useAuditLogList` (`UseAuditLogListOptions`), named like the rest of the audit API.
  - **Pagination:** `useTable` takes its first page size as `pagination: { pageSize }`, like `useInfiniteList`; the JSON `ListPage` keeps its flat `pageSize` prop.
  - **Root exports:** the JSON elements `CanAccess`, `Query` and `AgentSession` are reached through `lumiRegistry` only; JSX uses `LumiCanAccess` and the hooks.
  - **Live modes:** an `auto` reader's refetch leaves the queries of `manual` and `off` readers on the same resource alone.
  - **Admin:** the Shell checks the stored workspace in a layout effect instead of during render, still before any page query fetches.
  - **UI:** the agent @ picker cycles kinds with Tab only inside the composer's popover (`cycleTabs`), so on its own it no longer traps focus. Code grammars load per language, so a JSON-only CodeBlock loads about a quarter of what it did, and CodeEditor reconfigures only what changed. Toasts are read once through a list that is a live region from the start, have a close button and pause while hovered or focused. ChatThread keeps its list to messages and stays pinned to the bottom while content grows.

- Fixes from the pre-release review.

  - **Data.** An undoable write whose tenant or session changes during the wait is dropped instead of sent to the new one. Rolling back an optimistic change refetches the resource, so newer changes are not lost under the old copy. Forms always wait for the server, whatever `mutationMode` the app sets. Record ids match as strings everywhere (a route's `"5"` is record `5`). `useTable` and `useSelect` no longer show the previous tenant's or session's rows and labels. The JSON `Query` reads several records like `useMany`, falling back to `getOne` per id. `useInvalidate` and `useUpload` follow `LumiDataProviderScope`. Signing out of a source with its own auth clears that source's cache; `useAuditLogList` failures clear the session cache too; an import stops once a refusal signs the reader out. `LiveProvider.reconnect` is called on a tenant switch, in plain Lumi as in Admin. URL-synced tables no longer bounce back with a router that navigates asynchronously.
  - **UI.** The Enter that confirms an input method candidate (Safari's `keyCode` 229 included) no longer picks a suggestion in Mention, AutoComplete, Select and the agent pickers. The JSON `PromptInput` keeps its own text when `value` is unbound, so suggestions fill it and emit `suggestion`. PromptInput shows the attach and @ buttons only when they do something. `Html` recovers when the sanitizer fails to load. Upload frees a finished file's preview once its URL leaves the value. File sizes read the same in Upload and the agent chips. Markdown links are judged by their real scheme. SignaturePad links its error to the canvas.
  - **Admin.** A replaced `authProvider` no longer gets the bearer-token permission list. `upload` and `agent` options merge over the defaults, field by field. An inline manifest's page and logo paths resolve against the config file. Mounting again unmounts the previous Admin. A component that replaces another is reported. Manifest assistant suggestions send their `prompt`, and context that pages register is offered again after each message. `AssistantContextProvider` is exported.

- 9434d31: Render settings groups as cards with a heading, responsive fields and a dedicated action footer. Show page-level save actions once, preserve dirty navigation guards, and share the existing UI typography, spacing and radius tokens.

  Support divided settings rows with descriptions on the left and switches on the right, and compact category tab spacing on narrow screens. Complete the Admin demo with notification, region, workspace and security preference forms backed by the mock provider.

- A JSON `ListPage` keeps its current rows on screen while a filter, sort or page change is read, like the React list pages: the skeleton only stands in before the first answer. Choosing a node in a `TreeFilter` beside it no longer swaps the table for placeholder rows.

  The `ListPage` side panel is as tall as its own tree (capped at the viewport, scrolling inside) instead of taking the results' height, so a choice in the tree never resizes or rescrolls it and a short result no longer squeezes it. Beside a taller panel the results fill the row with the pager at their foot.

- A standalone success result can offer the next task: `LumiPage` `state={{ kind: 'success', actionLabel, onAction }}` (and `LumiResultState`) draws the same solid action as the recoverable states, so results and exceptions share one composition. Toggle rows stacked straight into a card body are separated by the single line they already carry inside form sections.
- Floating surfaces share one stacking scale, published as `--lumi-z-sticky`, `--lumi-z-overlay`, `--lumi-z-popover`, `--lumi-z-tooltip`, `--lumi-z-notice`, `--lumi-z-toast` and `--lumi-z-lightbox`. Every anchored panel (popover, popconfirm, select lists, menus, date, tree, cascader, color and icon pickers, autocomplete, mention) takes the popover layer, so a panel opened from inside another one stacks above it: a select inside a popover no longer opens behind the popover. Panels sit above dialogs and drawers, tooltips above panels, notices and toasts above both, and the image viewer above everything. Lumi Admin's shell menus, column menu and mobile navigation use the same layers.
