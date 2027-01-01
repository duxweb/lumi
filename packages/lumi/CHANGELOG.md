# @duxweb/lumi

## 0.3.0

### Patch Changes

- Align the core package with Lumi UI, Admin and the checker for the 0.3.0 release. No core API changes.

## 0.2.2

### Patch Changes

- e4e972e: Add a Custom option to the Pagination page size chooser. Enter a positive integer and press Enter or confirm to apply it, or press Escape to cancel. ListPage now offers 10, 20, 30, 50 and 100 rows per page by default and still starts at 20.
- 4e78630: Add independent `striped`, `columnDividers` and `headerBold` options to ListPage, DataGrid and Table for alternating row backgrounds, vertical column separators and bold headers. All three default to `false`, preserving existing tables.

  Add `hoverHighlight` to ListPage, DataGrid and Table for high-contrast data row hover in light and dark modes. It defaults to `false`, preserving normal hover without changing headers or footers.

  Allow a ListPage Spec to omit its title and state path. Keep panel filter labels, icons and counts together in narrow toolbars.

  Add column emphasis, default alignment, number and percentage formatting, and optional page and grand totals to Table, DataGrid and ListPage. Summarize decimal values before rounding and allow ListPage Specs to load matching totals through the existing table aggregate request.

## 0.2.1

### Patch Changes

- Ship bookshelf, content-list and search components, improve workspace navigation, table controls and empty states, and preserve the app basename while sorting and paging.

## 0.2.0

### Minor Changes

- Share the bearer event stream across matching browser tabs to keep HTTP/1.1 connections available for page requests. Give the bell's hidden notices page its own breadcrumb and selection.

### Patch Changes

- Remove idle settings footers and prevent navigation resizing animations when settings open. Soften light theme selection and hover backgrounds across lists and navigation. Give the notification bell compact previews, right-aligned timestamps and a detail dialog for messages without a link. Add a date-grouped inbox with theme artwork, notice details and undo. Support locking pages and closing neighboring tabs through the shared context menu. Use the caption token for secondary entity text in tables.

## 0.1.11

## 0.1.10

## 0.1.9

### Patch Changes

- Update the fixed Lumi release group. Pin the free icon peer and React starter to 4.3.3 and rebuild Admin with react-remove-scroll-bar 2.3.9. Both archives include their MIT notices. Keep the bundled license review with the Admin assets and verify the selected license options and source evidence during packaging.

## 0.1.8

### Patch Changes

- Improve stream cancellation, request lifecycles and on-demand icon loading. Include third-party notices and verify the published package contents.

## 0.1.7

### Patch Changes

- Add `lumi.common.copy` and `lumi.common.copied` translations for `en-US` and `zh-CN`.

## 0.1.6

### Patch Changes

- Sync workspace package versions to `0.1.6`.

## 0.1.5

### Patch Changes

- Raise default `pageSize` from `10` to `20` in `useTable` and `useInfiniteList`.

## 0.1.4

### Patch Changes

- Add built-in `en-US` and `zh-CN` translations (`lumi.agent.tool.ui_*`) for browser UI agent tools.
- Tighten `ui_navigate`, `ui_set_state`, `ui_trigger`, `ui_click`, and `ui_fill` tool descriptions to distinguish UI navigation/filtering from backend data mutations.

## 0.1.3

### Patch Changes

- Sync workspace package versions to `0.1.3` and fix tag-triggered CI release workflow.

## 0.1.2

### Patch Changes

- Add global AI config bridge for connected editor workflows.

## 0.1.1

### Patch Changes

- 43a2a8c: Expose successful FormPage responses at resultPath before saved actions, allow a custom multipart upload to replace inherited signing, and let empty date-time fields write ISO instants with valueFormat.
- 43a2a8c: Add optional folder navigation and kind filters to the file picker, with reusable headless navigation, isolated cross-folder selection drafts, and protection against late upload callbacks from a closed picker.
- 43a2a8c: Add what a database-backed menu needs. Tree takes `draggable` and emits `move` with `{ id, parentId, beforeId }` (bind `moved`; `onMove` in React), with before, after and inside drop zones, `droppable: false` nodes and a `tag` after the label. `{ "$can": "system.role.delete" }` checks a permission in any element's `visible` or prop value, `useAccess()` gives JavaScript pages the same check, and `lumi-check` validates it. Manifest menu entries, groups, modules and route menus accept `labels` per locale, shown before the `labelKey` translation; `link` entries open another site and `iframe` entries show one inside the shell without a route. Switching the language refetches cached data, so text the backend translates follows it.

## 0.1.0

### Minor Changes

- Guard account and tenant changes across async validation, writes, imports, optimistic rollback, placeholder rows and remote page caches. Reject signed redirects that could forward credentials, and check nested Agent actions before executing them.
- Share CRUD parameter mapping between hooks and JSON actions, preserve delete variables, require record IDs, keep list/aggregate refreshes consistent and reset pagination when filters change.
- The default REST convention writes filter operators in brackets and sorting as one parameter: `total[gte]=100`, `status[in][]=paid`, `sort=-createdAt,name` (was `total__gte=100`, `status__in[]=paid`, `sort[]=createdAt:desc`). `eq` stays the plain field, and paging is unchanged.
- While the front end runs an agent reply's tool calls the session stays `streaming`: another message is refused until they answer, a call that answers after the conversation was switched or stopped changes nothing, and a decision taken meanwhile never runs a call twice. `stop()` ends running client calls with the reply.
- `useForm` callbacks kept from before the record changed (an upload finishing, a save going on after an await) no longer pull the form back: a late `setValues` is ignored and a late `submit` is refused.
- A list no longer keeps the previous tenant's rows on screen when the tenant changes while another page is loading.
- `useAgentChat` keeps an unnamed conversation when only its surroundings change (context, resource), instead of emptying it.
- `useTable({ syncWithLocation })` hands other query parameters back as it read them, repeated keys included.
- Signing in or out reopens the live event stream, which was signed for the previous reader; the loader drops expired entries of other keys instead of keeping them for the page's life.
- Packed documents. A server may answer a page, manifest or theme as `{ "packed": "…" }` (the JSON text, raw-deflated, optionally masked with a key, as base64) so its text does not show in the network panel; loaders unpack it before validating and caching. `createSpecLoader` and `createJsonLoader` take `packKey`; `packDocument`, `unpackDocument` and `isPackedDocument` are exported from the root and `/catalog`. It hides a document from a casual look only.
- Direct-to-storage uploads (S3, OSS, COS, R2, MinIO). `upload.sign: { url, data, complete }` asks the backend for an `UploadTicket` (`url`, `method`, `headers`, `fields`, `fileUrl`), sends the file straight to the storage with progress and cancel, never with the reader's credentials, and optionally tells `complete`. `Upload` and `ImageGrid` take it in their `upload` prop. `uploadFiles` and the new `sendFile` move to the framework-free core.
- Exports and imports the backend performs. `exportList` and `useExport` take `url` (and `method`): the endpoint is sent the filters, sorters, columns and format and answers the file as a stream, in any format, saved under the server's file name with byte progress. `importList` and `useImport` take `url`: the chosen file is uploaded as it is with upload progress and the answer `{ total, succeeded, failed, errors }` is the result. `HttpClient.download` returns the unread response; `TransferHost` gains `pickFile` and saves a `TransferDownload`.
- Credentials stay with their backend. An `HttpClient` signs, adds the tenant, default headers and hooks, refreshes and signs out only for its `baseUrl`, the page's own site and the new `trustedOrigins`; a full URL to any other site is sent plain, so a page that names a foreign address in `request` or `Query` no longer carries the reader's token there. `dataProviderHttp` gives the client that reaches a provider's backend.
- `validateDocument` checks props and action params whose own keys look like an expression (`$state`…) instead of skipping them, and reports a component or action named `constructor`, `toString` or `__proto__` as unknown instead of throwing.
- A page reloaded with new `translations` keeps working: its actions write results and `submitForm` saves, where they used to go quiet after the reload.
- `useForm` fills the form with a record that loads after the first render when the page declared state at `valuesPath`, unless the reader already edited it.
- `useTable` keeps following its rows when the aggregate request fails, instead of staying on the last snapshot; the aggregate is then undefined.
- An agent tool call waiting for the reader's approval stays open when the reply ends, instead of showing as failed.
- Exports no longer stop early: a backend that caps the page size is read to its total, and one that sends no `meta.total` is read until a short page.
- `createSimpleDataProvider` has no `createMany` any more (it only looped over `create`), so an import with `batchSize` reports each row truly; `getMany` with no ids answers no records without a request; an empty, `.` or `..` id is refused before any request.
- `createSimpleAuthProvider` ties `me` and `refresh` answers to the session that asked: a late refusal no longer signs out a new login, a late answer no longer puts the previous reader's identity under the new token, and a refresh finishing after sign-out stores nothing. Field checks follow `permission.format` wherever it puts the resource.
- A request whose 2xx body breaks off fails instead of answering an empty success; a query is appended with `&` to a path that already has one.
- `createSseLiveProvider` stays open through keep-alive frames that are not JSON and a listener that throws, backs off when the stream keeps dropping without an event, and `publish` fails on a refusal.
- CSV import reads back formula-guarded cells as they were written, a blank number as null, and keeps text that is not a number instead of sending NaN.
- `createJsonSchemaValidator` reuses compiled rules by content, so a form whose rules carry `$id` can be submitted twice; a `contains` rule without an upper bound reads "at least {min}" (`lumi.validation.contains_min`).
- `formatDateTime` accepts up to nine fractional digits, as Go writes a time.
- Field error paths are dotted (`items.0.sku`), as forms always read them; the `HttpFieldError` doc said slashes.
- English and Chinese text for `lumi.iframe.blocked`.
- One word for translated text: `createI18nProvider({ translations })` replaces `messages`, `extendI18nProvider(provider, translations)` takes the same shape, and the types are `I18nTranslations` (per locale) and `I18nTranslationTable` (one locale), replacing `I18nMessageCatalog` and `I18nMessages`; `PageTranslations` is `I18nTranslations`. Lumi's own text is exported as `translations`. No aliases remain.
- A page carries its own translations. A Spec may have a top-level `translations`, `{ locale: { key: text } }` (flat or nested keys), validated with the document. `LumiSpecPage` renders such a page under `withPageTranslations(provider, translations)`: `$t` reads the page's text for the active locale first, then the shared translations and Lumi's own (active, then fallback locale), then the page's fallback-locale text, then the default. It applies to that page only, so pages, drawer pages and included pages each keep their own, and switching the locale needs no reload. `I18nProvider` gains optional `getFallbackLocale()`, which `createI18nProvider` and `extendI18nProvider` supply. `pageTranslationsSchema` and `withPageTranslations` are exported from the root and `/catalog`.
- `LumiSpecPage` takes `initialState`: top-level entries set over the Spec's own `state` when the page mounts, so one cached document serves callers that each hand it their own values (a drawer's record, for example).
- Request hooks for signing and tamper checks. `createHttpClient`, `http.extend` and `createSimpleDataProvider` take `onRequest(request)` and `onResponse(response, request)`. `onRequest` sees the request as it leaves — absolute URL with its query, final headers after the auth's credentials, locale and tenant, and the encoded body (a JSON string, or FormData for an upload) — and may change it in place or return another; it runs again for the resend after a 401 refresh. `onResponse` sees the final answer whatever its status, may replace it, and fails the request by throwing. `extend` inherits both unless it names them. XHR uploads go through the same hooks: `HttpClient.authorize` is replaced by `prepare(request)`, which applies credentials and `onRequest`, and `receive(response, request)`, which applies `onResponse`.
- Permission strings in the backend's own shape. `createSimpleAuthProvider({ permission: { separator, format } })` builds the string a `{ resource, action }` check looks for: `system/users` + `delete` is `system:users:delete` by default (each `/` of the resource becomes the separator), `system.users.delete` with `separator: '.'`, and `format` reorders it, e.g. `{action}{separator}{resource}`. Every granted segment may be `*` and a trailing `*` covers everything below, so `system:*`, `*:users:delete`, `*` and the existing `orders:*` and `*:*` all work. A nested resource's permission is now `shop:orders:delete` rather than `shop/orders:delete`. `createPermissionMatcher` exposes the same rule for custom access providers.
- A resource has one name: `/shop/orders`, `shop/orders/` and `shop/orders` reach the DataProvider, the query cache, refreshes after writes, live channels and permission checks as `shop/orders`. `normalizeResource` is exported from the root and `/catalog`.
- Each backend's error format is read where its data is: `createSimpleDataProvider({ parseError })`, beside `unwrap`, turns a failed answer's body into `{ message, code?, data?, errors?: [{ path, message }] }`, and `createHttpClient` / `http.extend` take the same `parseError`. Everything downstream keeps one shape: `DataProviderError` with `status`, `message`, `code`, `errors` and the original `raw` body, so field errors still reach forms and the auth provider's `onError` only decides what a failure means for the session. `parseLumiError` is the default and exported, with the `HttpErrorDetails` and `HttpFieldError` types.
- One request path, with the credentials owned by the auth provider. `createHttpClient` (in `@duxweb/lumi`) sends every request: it asks the `AuthProvider` for the request's credentials through the new optional `authorizeRequest({ url, method })`, which returns headers and/or fetch `credentials`, so a bearer token, an API key, a signature or a cookie session with a CSRF header are all written once, in the provider that keeps them. It adds `Accept-Language` and the tenant header, encodes JSON, and on a 401 calls the provider's new optional `refresh()` once (shared by concurrent requests) before sending again; a non-2xx answer becomes a `DataProviderError`. Headers a request names itself never override the auth's. `http.extend({ baseUrl, auth: false, headers })` reaches another backend without the app's credentials, and a 401 from such a client does not sign the reader out.

  `createSimpleDataProvider` takes `http` instead of `getToken`, `tokenHeader`, `getLocale`, `getTenant` and `fetcher`, and exposes it as `DataProvider.http`; uploads, the agent and `createSseLiveProvider({ http })` sign through the same client, so `upload.headers` and `agent.headers` are only for extra headers and `agent.credentials` is gone. `createLumi` takes and exposes `http` (built from `authProvider`, `i18nProvider` and `tenantProvider` when not given). `createSimpleAuthProvider` runs its own sign-in requests through an HttpClient (`http` option) and gains `mode: 'cookie'` with `csrf: { cookie, header }`, and `endpoints.refresh`; `SimpleAuth.getToken` is removed. `dataProviderAuth`, `withSourceAuth` and `DataProviderAuth` are removed.

  In Admin, an `auth` entry takes `mode`, `csrf` and `endpoints.refresh`, and each `data` entry takes `auth: false`. Extension options are flat: `authProviders`, `accessProviders`, `i18nProvider`, `tenantProvider`, `liveProvider`, `auditLogProvider`, `toastProvider`, `notificationProvider`, `validator`, `upload`, `agent` and `env` sit beside `dataProviders` instead of under `providers`, and a module's `dataProviders.default` replaces the panel's provider. Extension module functions receive `{ config, panel, http }`, `http` being the app's signed client at the panel's backend. `getToken` is removed from the extension options and from `MountedAdmin`, which exposes `http`. The demo mock answers cookie sessions as well.

- Account pages beyond sign-in. `AuthProvider` gains optional `register`, `forgotPassword` and `updatePassword`, with the `useRegister`, `useForgotPassword` and `useUpdatePassword` hooks; registering goes through the same session queue as `login`, so a provider that signs the new account in resets cached session data the same way. `createSimpleAuthProvider` offers each one only when its endpoint is set (`endpoints.register`, `forgotPassword`, `updatePassword`), and the base config takes them under an `auth` entry's `endpoints`.

  Admin adds `/register`, `/forgot-password` and `/reset-password` for an auth provider that implements the matching method, as `LumiAdminRegister`, `LumiAdminForgotPassword` and `LumiAdminResetPassword`. Sign-in links to them: "Create an account" (hidden with `login.register: false`) and "Forgot password?" opening the reset page instead of the administrator toast. The reset request never says whether an address has an account, and a reset link without its token asks for a new one.

  All four share `LumiAuthLayout`: the brand and display tools along the top with an optional help link, and beside the card the host's own copy: an optional badge, a headline with a phrase drawn in the brand colour, a description and a list of points (icon, title, one line), over a thin wash of the brand colour. New `login` options: `badge`, `heroHighlight`, `help`, `register` and `assignedNote`. The sign-in page's class names move from `lumi-login__*` to `lumi-auth__*`.

- 1b99427: No-build base mode. `@duxweb/lumi-admin` ships a prebuilt base (`dist/base/lumi-admin.js` and `.css`) that boots a complete Admin from JSON: `adminBaseConfigSchema` describes the API, manifest, theme, messages and extension modules, read from `window.LumiAdminConfig`, a JSON script block or a `data-config` URL. Callbacks JSON cannot hold go in `window.LumiAdminSetup`; plain ES extension modules receive the base runtime (React, Lumi, UI, Admin, json-render, zod) and register components with zod props. `mountAdmin(config, extensions)` and `composeAdminExtensions` serve compiled hosts the same way. `@duxweb/lumi` adds `createSimpleAuthProvider`, the bearer-token auth and `resource:action` access convention behind the base's defaults. The sign-in page takes `heroTitle`, `heroDescription` and `highlights` through `createAdmin({ login })`.

  A config read from a URL resolves its relative URLs (manifest, theme, messages, modules, API root) against that file, so a deployment below a subpath works on every route; `resolveAdminBaseConfig(source, overrides)` merges what a compiled host supplies in code before validation, and the mounted Admin exposes `config` and `getToken()`.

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

- New `Example` Admin component for documentation pages written in JSON: a card with the live result of its children and a Preview / Code switch whose Code view shows those children as a native Spec (with the state they read), highlighted in `CodeBlock` and sized to the room the result had. `id` anchors the card for in-page links (`#id`). React hosts can use `LumiExample` with their own `source`; `exampleSpec(spec, id)` cuts an Example's subtree out of a page Spec.

  `LumiSpecPage` now names the Spec it renders: `useLumiSpec()` reads it, and `LumiSpecSource` provides one for hosts that render with the plain json-render `Renderer`.

  New `LumiPreviewCard`: a gallery tile with a fixed-ratio preview on a muted surface (inert and hidden from assistive technology, optionally scaled down), a category badge and a one-line description, the whole card linking to its subject. `LumiCardList` takes `minItemWidth` for its narrowest column.

  In-page anchors no longer shift the Shell. The Shell's frame, sidebar, workspace and assistant panels clip their overflow instead of hiding it, so `scrollIntoView` and fragment navigation can only scroll the main area; and the main area brings `location.hash` into view itself, also when the target renders after the page loads.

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

- Validation messages no longer name the field: they sit next to it, so `minimum` reads "Must be at least 1" / "不能小于 1" instead of "lowStockThreshold must be at least 1". Issues keep their `{ path, code, params, message }` shape, and `{field}` (the path) is still available to host message overrides.

  `createSimpleDataProvider` takes `getLocale` and sends it as `Accept-Language` unless the call sets one, so a backend can return field errors in the UI language. `mountAdmin` wires it to the i18n provider.

- 1e90575: Every framework string now goes through i18n, and the account menu switches language:

  - New `LumiUiTextProvider` and `useUiText` in `@duxweb/lumi-ui`. UI components take their strings and locale from the provider and fall back to English without one. Calendar month names, weekday names and the first day of the week follow the locale.
  - `@duxweb/lumi` and `@duxweb/lumi-admin` ship the matching `en-US` and `zh-CN` catalogs. A new test fails when a source key is missing from a catalog or its placeholders differ.
  - Admin bridges its i18n provider to the UI package and keeps `<html lang>` and `dir` in step with the locale.
  - `adminAppSchema` gains `locales`. With two or more entries the account menu and the mobile navigation offer a language choice, persisted per app. `useShell()` exposes it as `locale`.
  - `subtitleKey` on the Admin app is now honoured.

- ImageGrid is now an image uploader with the same contract as Upload. The upload tile opens a picker and the grid takes dropped files, checked against `accept` (default `image/*`), `maxSize` and `max`; each file becomes a tile with a progress ring and cancel, failures stay as tiles with retry, and `n/max` shows under the grid. Both fields share one per-file queue (`onUploadFile`, `onUpload`, `onCancel`), and `onFiles` hands accepted files to a host that uploads them itself. Tiles reorder by pointer drag (a long press on touch) over a placeholder with a smooth reflow, or from the keyboard (Space to pick up, arrows to move, Space to drop, Escape to cancel) with live-region announcements; Set as cover moves an image to the front. Items gain an optional `thumbnail`.

  Breaking: the `add` event and `onAdd` are removed; pick files through the grid itself, or pass `onFiles`. `connectUpload` now connects any upload UI (it passes the component's own value shape through and applies `checks`), and Admin registers `ImageGrid: connectUpload(LumiImageGrid)` with the same `upload` prop as Upload.

- Lumi adds two feedback channels: a `ToastProvider` with the `toast` action and `useToast()` for one-line messages, which also report unhandled action, mutation, form submit and upload failures, and a `NotificationProvider` with the `notify` and `closeNotice` actions and `useNotify()` for notice cards with a title, description and actions. It also adds the `{ "$t": "key", "params"?: {} }` directive so JSON text follows the active locale; `validateDocument` accepts it everywhere. Lumi UI adds the `Tooltip`, `Menu` and `Accordion` components, the React `LumiSegmentBar` a top-centre toaster (`toaster`, `createToaster`, `LumiToasterViewport`) and a top-right notifier (`notifier`, `createNotifier`, `LumiNotifierViewport`), and keeps muted copy on an inverse `Frame` at a readable contrast. Lumi Admin dashboard charts share one HTML tooltip and its card lists stretch to the row height.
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

- Consistent public API before the first release.

  - **Provider factories** all start with `create`: `createSimpleDataProvider`, `createSimpleAuthProvider`, `createSseLiveProvider`, `createDataAuditLogProvider`, beside `createTenantProvider` and `createI18nProvider`.
  - **Request methods** are upper case everywhere, as in uploads: `GET`, `POST`, `PUT`, `PATCH`, `DELETE` (the JSON `request` action, `custom`, `RequestMethod`).
  - **Audit log** reads use `useAuditLogList` (`UseAuditLogListOptions`), named like the rest of the audit API.
  - **Pagination:** `useTable` takes its first page size as `pagination: { pageSize }`, like `useInfiniteList`; the JSON `ListPage` keeps its flat `pageSize` prop.
  - **Root exports:** the JSON elements `CanAccess`, `Query` and `AgentSession` are reached through `lumiRegistry` only; JSX uses `LumiCanAccess` and the hooks.
  - **Live modes:** an `auto` reader's refetch leaves the queries of `manual` and `off` readers on the same resource alone.
  - **Admin:** the Shell checks the stored workspace in a layout effect instead of during render, still before any page query fetches.
  - **UI:** the agent @ picker cycles kinds with Tab only inside the composer's popover (`cycleTabs`), so on its own it no longer traps focus. Code grammars load per language, so a JSON-only CodeBlock loads about a quarter of what it did, and CodeEditor reconfigures only what changed. Toasts are read once through a list that is a live region from the start, have a close button and pause while hovered or focused. ChatThread keeps its list to messages and stays pinned to the bottom while content grows.

### Patch Changes

- Lumi UI adds the `ActivityFeed` component: an avatar, one sentence with the actor and target in strong text, a context line with an optional status badge, and the time at the end of the first line; a phrase can place `{actor}` and `{target}` for languages with another word order. `Timeline` puts the time at the end of the title's line by default (`datePlacement: "below"` stacks it), centres its markers on the title line, threads one continuous rule through them, and draws current as a brand ring on a halo and upcoming as a hollow ring. Lumi Admin adds `valueTone: "muted"` to `ProportionList` for a secondary count, and the detail page timeline keeps the time under the title. Lumi ships English and Chinese text for the feed's empty and loading states.
- New agent UI components in `@duxweb/lumi-ui`, each with a Catalog definition and native Registry binding so JSON Specs (including model-written ones) can use them: `PromptInput` (auto-growing message box with attachment and @-context chips, a compact model picker, prompt starters, Enter to send, Shift+Enter for a new line, and a stop button while `streaming`), `ChatMessage` and `MessageActions` (Markdown answers with a streaming caret, citation chips that preview their source on hover or focus, copy, regenerate, thumbs up/down and follow-up suggestions), `Thinking` (a working pill with phase and elapsed time that settles to a check with the time taken, plus foldable steps), `ToolCall` (status, duration and JSON input/output in `CodeBlock`), `Approval` (human-in-the-loop confirmation before a registered action, with a narrowable item list, risk tone and approved/rejected/expired states), `AgentPlan`, `ChangeDiff` (record field changes, or a line diff of two texts in the `CodeBlock` style), `ContextChips` (viewed page with a share switch, removable context items and a usage meter) and `ChatThread`, which renders an array of messages. Interactions go through bound state and events: bound `messages` keep ratings and approval decisions, and `activeEvent` receives `{ type, messageId, partId?, value? }` before each event. The spinner is the only motion; the caret stops for readers who prefer reduced motion.

  The components share one documented message contract, exported framework-free from `@duxweb/lumi-ui/catalog` (`agentMessageSchema`, `agentMessagePartSchema` and a schema per part): `{ id, role, parts, status? }` with `text`, `reasoning`, `tool-call`, `approval`, `plan`, `diff`, `source`, `file` and `context` parts. Names follow the Vercel AI SDK `UIMessage` where they mean the same thing, so backends convert with a small mapping. `LumiMarkdown` renders the safe Markdown subset the answers use: no raw HTML, and only http(s), mailto, tel and relative links.

  `LumiAssistantPanel` is recomposed from these components. `LumiAssistantMessage` is now the message contract (`parts`, `status`, `feedback`, `suggestions`) plus an optional host-rendered `content`; the `steps`, `citations` and `action` fields are replaced by `reasoning`, `source` and `approval` parts, with approval decisions, ratings, regenerate and source clicks passed through the new `thread` prop. New props: `streaming`/`onStop`, `models`/`onModelChange`, `references`/`onReferencesChange` and `attachments`/`onAttachmentsChange`; `onAttach` now receives `File[]`.

  Controls that sit in a line of text or a chip (inline citations, chip remove buttons) carry `data-hit-area`: the Admin touch rules leave their size alone and they reach the 44px target through their own hit area.

  Adds the `lumi.agent.*` messages in English and Chinese.

- f22bcba: Backend field errors reach forms without a custom provider: `createSimpleDataProvider` exposes a non-2xx body's `errors: [{ path, message, code? }]` on `DataProviderError.errors`, and `submitForm` (and therefore `useForm`) maps them onto `fieldErrors`. `serverFieldIssues` is exported for custom providers.

  `LumiSpecPage` lists the failing paths when a loaded Spec is rejected, matching lumi-check output.

  Tables that scroll horizontally become a focusable, labelled region so keyboard users can scroll them; tables that fit add no tab stop.

- d1fb343: Dark status tones are re-lit to the design palette: bright green and amber, and soft badges are the tone over a faint wash of it. Lists keep their rows and table chrome while a filter, sort or page refetches, instead of blanking or reshaping the table. A list page shows the selection bar whenever rows are selected, with a localized count, and destructive bulk actions read as red outline buttons.
- Lumi UI calendars (`Calendar`, `DatePicker`, `DateTimePicker`, `DateRangePicker`) turn the month caption into a button that switches to a month grid and then a 12-year grid, with keyboard support, Escape stepping back one level and `min`/`max` disabling out-of-range months and years; `captionLayout: "label"` keeps the plain caption. Day cells keep a fixed height with 2px between weeks instead of growing square with the popover. Ranges draw one tone per cell: selected chips on the ends and a lighter continuous band between them, with a 1px gap between day chips. Today gets an outline instead of a grey fill, and the focus ring shows only for keyboard focus as a thin 2px ring. `DateRangePicker` keeps two months side by side from 640px with presets on the left, stacks them on phones and stays inside the viewport. The `DateTimePicker` time columns are equal width with short unit headers, chips matching the days and lists as tall as the calendar. Lumi adds the English and Chinese labels for the new panels and time column headers.
- `CodeBlock` now highlights JSON, JavaScript and TypeScript (JSX/TSX), CSS, HTML, Bash, Go, YAML, SQL and Markdown; other languages show as plain text. The plain lines render first with the same metrics and the grammar chunk loads on demand, so highlighting moves nothing. New props: `language`, `title` (a header bar with the file name), `files` (several files as tabs, e.g. a page Spec beside its Go handler), `showLineNumbers` (a sticky gutter), `highlightLines`, `wrap`, `maxHeight` and `copyable` (on by default, with a transient copied state). The retired `label` prop is replaced by `title`; `code` is optional when `files` is given.

  New `CodeEditor` (`LumiCodeEditor`): a CodeMirror 6 editor loaded on first use, with the same grammars and highlight classes as `CodeBlock`, line numbers, bracket matching, auto-indent and undo. It takes `value`/`defaultValue` (bind it with `$bindState`), `language`, `placeholder`, `minHeight`/`maxHeight`, `wrap` and the usual field state (`readonly`, `disabled`, `invalid`, `error`, `name`, `ariaLabel`, `checks`), and wears Input's border, focus ring and invalid treatment. `checkSyntax` reports the first JSON syntax error by line and column. Tab indents; Escape then Tab moves focus on. Until the editor loads, or if it cannot, a textarea with the same metrics holds the value.

  Syntax colours come from the theme: the chart hues at the text-safe lightness the soft badges use, exposed as `--lumi-code-*` variables. CodeMirror and Lezer are regular dependencies of `@duxweb/lumi-ui`, imported only by the two lazily loaded chunks.

  Adds the `lumi.code.*` messages (copy, copied, files, editor, language source, invalid JSON) in English and Chinese.

- New `ColorSwatches` component (`LumiColorSwatches`): a color chosen from an inline row of swatches instead of a popover field. It is a radio group: arrow keys, Home and End move and select with wrap, only the chosen swatch is in the tab order, and every swatch is named by its `label` or its hex. `swatches` takes hex strings or `{ value, label }`; `size` is `sm`/`md`/`lg` (24/28/32px, 32px with a 44px hit area under a coarse pointer) and `shape` is `circle` or `square`. `clearable` starts the row with a slashed "no color" swatch (value `""`); `allowCustom` ends it with a + tile that opens the full ColorPicker panel, and the picked color joins the row as a selected custom swatch that stays offered. The chosen swatch shows a check whose color follows the swatch (light while it clears 3:1, otherwise near-black) and a 2px ring in its own color 2px off its edge; every swatch carries a faint inner edge so black stays visible on dark cards and white on light ones.

  ColorPicker's panel is now a shared internal piece, and its preset checks use the same contrast rule. The Admin touch-size rules leave the swatch add tile at its swatches' size. New UI texts: `lumi.color.none`, `lumi.color.customValue`.

- Long-form content components: Prose typesets whatever it wraps, Markdown renders headings with anchors, task lists, tables, highlighted code and captioned images, and Html sanitizes an editor's markup with DOMPurify (a private, lazily loaded instance) before drawing it in the same styles. Admin adds Article with tags, byline, cover, a Markdown or HTML body and a sticky table of contents that follows the reading position.

  Pagination gains `variant`: `pages` (default) shows numbered pages with ellipses such as `1 2 3 … 10`, `simple` keeps `3 / 12` between the arrows; the page size picker is the Lumi Select; each ellipsis opens a go-to-page box on hover, click or keyboard. Prose sets hierarchy by colour role and weight (headings and bold strongest, body one step back, captions and markers quieter) with a wider heading scale, and Article's title and lead step up to match. Top and bottom drawers are a centred, width-limited sheet (512 / 640 / 896) without the grip bar, floating off the edge above phone widths. Table drops its count row when every row is already shown. Example cards stretch their last code block so stacked results end with their row. Also: a one-surface Frame, smaller stepper circles with centred connectors, tooltip fades, calendar ranges joined at their inner edges, auto-width advanced filter controls, quieter avatar tags, no zoom icon on image tiles, and messages without trailing punctuation (screen-reader announcements keep their sentence breaks).

- Dashboard charts get real shapes. `BarChart` is now a column chart with a rounded axis, gridlines, optional value labels and one emphasised column (`highlight`, `axis`, `max`). The new `FunnelChart` draws a centred SVG funnel: tapering bands joined by connectors that show stage-to-stage conversion, with `color` and `scale` (`sqrt`/`linear`) props. `ProportionList` becomes a ranking: sorted descending, the `other` item last in a neutral tone, and an optional share column (`sort`, `showShare`). The UI `Chart` bar type draws solid rounded bars instead of the segment meter.
- 9434d31: Align the Admin pages with the product design. Fix icons inside buttons, selects, tabs, alerts and pagination rendering at 24px instead of their size token.

  Tables gain `bulkActions` with a `bulkAction` event and a selection toolbar (`LumiSelectionBar`), `labelField` and `initials` columns, and single-line truncation so results fit beside the Assistant panel. Toolbar selects accept `labelPrefix`; the advanced-filter toggle reads "Advanced"; filter presets may carry a `count`; datetime cells use a compact `MM/DD` form.

  Add the dot-matrix trend chart, segmented period control and metric icons/units for dashboards; stat cards with icons and badges; `LumiToggleRow` icons, a `LumiFormRow` label action slot, `LumiSaveStatus` and `LumiFormPage.renderActions` for settings and edit forms; `NumberInput.suffix`. The Admin shell supports a `sidebarFooter` slot and menu badges.

  Rebuild the React Admin demo dashboard, orders, order detail, product edit, settings and workbench pages and the Assistant panel to match the design, with consistent mock data.

- New `Empty` component (`LumiEmpty`, ported from the shadcn `empty` item): a glyph on a soft tint, a title saying why the area is empty, a quieter description of what to do next and an optional action as children. `size` is `sm` for tables, cards and panels, `md` for a whole page and `xs` for one quiet line in dropdowns and narrow columns; `tone` tints the glyph for failures, blocked states and finished work.

  `Table.empty` now takes a title or `{ title, description?, icon? }` and draws the `sm` empty state in the row; `""` still leaves the row out for a host that draws its own. Repeater, Timeline, ActivityFeed, charts, Tree, Listbox, Transfer, Cascader search, the searchable Select and the icon picker use the same figure, the option panels in its one-line size. Chart default texts are translated.

  Admin page states (`LumiEmptyState`, `LumiResultState`) are built on it, so a page-level state and an empty table read as one family; the data grid shows its state at the in-table size. `RecordList`, empty Kanban columns and the assistant history use it too.

  `validateDocument` accepts expressions nested in one branch of a union prop, e.g. `{ "title": { "$t": "…" } }` in `Table.empty`.

- 31445bb: Popover panels follow two shapes: list panels (select, cascader columns, time columns, row actions, the Admin columns menu) hug their rows with `--lumi-menu-padding` and `--lumi-menu-min-width`, and content panels (calendars) use `--lumi-popover-padding`. Row actions are option-style menu items, and a danger action is red text instead of a filled button. NumberInput replaces the browser spin buttons with its own steppers sized to the control; they step by `step` or the precision and clamp to `min`/`max`. New messages `lumi.number.increment` and `lumi.number.decrement`.
- 04fe79e: Filters no longer lock while a query is in flight: immediate filters stay enabled and focused, and typed filters commit once typing pauses. `useTable` keeps rows, total and aggregate on their last agreed snapshot until both queries answer, so stats and rows never blank between filters. An empty data grid draws one centred empty state under the header with no blank row above it. Grid rows get 12px vertical padding, the shell tab strip keeps one weight for the active tab, and the sign-in page is a split layout with a brand panel (`heroTitle`, `heroDescription`, `highlights`).
- 1d9b6fc: `validateDocument` installs zod's English messages when no locale is configured. zod declares `sideEffects: false`, so production bundles dropped its locale setup and every browser diagnostic read "Invalid input".
- Fixes from the pre-release review.

  - **Data.** An undoable write whose tenant or session changes during the wait is dropped instead of sent to the new one. Rolling back an optimistic change refetches the resource, so newer changes are not lost under the old copy. Forms always wait for the server, whatever `mutationMode` the app sets. Record ids match as strings everywhere (a route's `"5"` is record `5`). `useTable` and `useSelect` no longer show the previous tenant's or session's rows and labels. The JSON `Query` reads several records like `useMany`, falling back to `getOne` per id. `useInvalidate` and `useUpload` follow `LumiDataProviderScope`. Signing out of a source with its own auth clears that source's cache; `useAuditLogList` failures clear the session cache too; an import stops once a refusal signs the reader out. `LiveProvider.reconnect` is called on a tenant switch, in plain Lumi as in Admin. URL-synced tables no longer bounce back with a router that navigates asynchronously.
  - **UI.** The Enter that confirms an input method candidate (Safari's `keyCode` 229 included) no longer picks a suggestion in Mention, AutoComplete, Select and the agent pickers. The JSON `PromptInput` keeps its own text when `value` is unbound, so suggestions fill it and emit `suggestion`. PromptInput shows the attach and @ buttons only when they do something. `Html` recovers when the sanitizer fails to load. Upload frees a finished file's preview once its URL leaves the value. File sizes read the same in Upload and the agent chips. Markdown links are judged by their real scheme. SignaturePad links its error to the canvas.
  - **Admin.** A replaced `authProvider` no longer gets the bearer-token permission list. `upload` and `agent` options merge over the defaults, field by field. An inline manifest's page and logo paths resolve against the config file. Mounting again unmounts the previous Admin. A component that replaces another is reported. Manifest assistant suggestions send their `prompt`, and context that pages register is offered again after each message. `AssistantContextProvider` is exported.
