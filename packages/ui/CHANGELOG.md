# @duxweb/lumi-ui

## 0.3.0

### Minor Changes

- 999912b: Add `imagePreview` to entity columns in Table, DataGrid and ListPage. Set it to `true` to open an image or avatar in the built-in lightbox without activating the row.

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

### Patch Changes

- Add an optional profile destination to the account menu and mobile drawer. Render settings headings and toggle labels as text, preserving section navigation icons.

  Add the Signal account layout, shared panel brand overrides and a language menu before a protected manifest loads. Support illustrated account pages with theme-specific artwork and a configurable sign-in heading. Custom JSON and JavaScript layouts can embed the provider-backed AuthForm on sign-in and registration routes.

  Use regular-weight alert titles and vertically center single-line alerts, including their icons and close buttons. Tint ghost buttons with the alert text color on hover, focus and press.

- Combine open tabs and header controls in one row, align workspace and navigation surfaces, and give sidebar items more room. Add action icons to the tab context menu. Animate the assistant as it enters and leaves the workspace. Give light shell panels a faint shadow and dark shell panels a subtle edge. Use distinct borders on content cards and tables while preserving their backgrounds and internal dividers.

## 0.1.11

### Patch Changes

- f59196a: Refresh the single sidebar with theme-aware 42px menu rows and a persistent desktop icon rail. Set `app.sidebar.collapsible` to `false` to keep it expanded. Fix the `text-body` utility so body text inherits its foreground colour.
- Give standalone LumiTable instances a rounded outline by default. Use bordered={false} to remove it and size to adjust spacing without changing typography.
- f59196a: Support full-width detail rows on flat React LumiTable instances with renderExpandedRow, expandedKeys and onExpandedChange.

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

- Align single-column Cascader/CascaderPanel width with panel search input and prevent intrinsic input overflow.

## 0.1.6

### Patch Changes

- Sync workspace package versions to `0.1.6`.

## 0.1.5

### Patch Changes

- Add `kind: "metrics"` table column (`metrics`, `metricLayout`, and `metricPopover` hover/click breakdown popover) with supporting icons and styles.

## 0.1.4

### Patch Changes

- Add `renderRowLeadingActions` slot to `LumiTable` for leading inline row action controls.
- Localize agent tool call labels via `lumi.agent.tool.<toolName>` and derive concise one-line input summaries in `ToolCallRow` and `AgentActivity`.
- Upgrade `EntityCell` with uniform image frame, placeholder icon fallback, `imageFit`, and `imageRatio` props; add `OverflowText` tooltip and `copyable` cell truncation; remove button press-shrink jitter.

## 0.1.3

### Patch Changes

- Harden portaled overlay scroll isolation (`usePortalScrollIsolation` zero-re-render ref cleanup, `SelectPrimitive.Viewport` `overscroll-contain`, `LumiCascader`/`LumiIconPicker`/`LumiDatePicker`/`LumiTimePicker`/`LumiColorPicker` viewport height clamping, Dialog/Drawer body `overscroll-behavior: contain`, and empty `.lumi-select-scroll` collapse).
- Prevent scrollbar `mousedown` blur in `LumiAutoComplete`, `LumiMention`, and `LumiPromptInput` slash commands.
- Unify table-head typography at `14px` and fix `LumiRadioGroup` `null` hidden-input/value handling.

## 0.1.2

### Patch Changes

- Upgrade `LumiRichText` to lazy-loaded Tiptap v3 WYSIWYG editor with OpenAI-compatible AI writing/image generation, `/` slash commands, LaTeX math, Word `.docx` import, Markdown mode, and CodeMirror HTML/Markdown source view.
- Add `LumiTooltipProvider` for shared tooltip timing groups and widen `LumiInput` host `prefix`/`suffix` types.
- Add `Tabs` `visibleValues`/`hideSingleBar`, empty-string selection handling across select/cascader/tag-select/tree controls, and unified neutral/hover/selected tokens.

## 0.1.1

### Patch Changes

- 43a2a8c: Expose successful FormPage responses at resultPath before saved actions, allow a custom multipart upload to replace inherited signing, and let empty date-time fields write ISO instants with valueFormat.
- 43a2a8c: Add optional folder navigation and kind filters to the file picker, with reusable headless navigation, isolated cross-folder selection drafts, and protection against late upload callbacks from a closed picker.
- 43a2a8c: Add what a database-backed menu needs. Tree takes `draggable` and emits `move` with `{ id, parentId, beforeId }` (bind `moved`; `onMove` in React), with before, after and inside drop zones, `droppable: false` nodes and a `tag` after the label. `{ "$can": "system.role.delete" }` checks a permission in any element's `visible` or prop value, `useAccess()` gives JavaScript pages the same check, and `lumi-check` validates it. Manifest menu entries, groups, modules and route menus accept `labels` per locale, shown before the `labelKey` translation; `link` entries open another site and `iframe` entries show one inside the shell without a route. Switching the language refetches cached data, so text the backend translates follows it.
- 43a2a8c: Support recursive directory navigation from backend manifests, including nested route filtering, localization, search, breadcrumbs, and active-page tracking. Preserve route-relative sign-in redirects when Admin runs below a router basename, and accept an explicit input type on JSON form fields.

## 0.1.0

### Minor Changes

- Separate the Avatar primitive to remove the display/control dependency cycle, preserving public JSX and native Registry behavior.
- The root no longer exports `Badge`, the internal primitive that had slipped through beside `LumiBadge`.
- IconPicker shows no icons when its icon set fails to load, instead of loading forever; a Repeater column's `precision` outside 0–20 no longer fails the render.
- Cascader, CascaderPanel, Tree, TreeSelect, Repeater columns, ColorSwatches and Lightbox render empty when their list is `null`, as it is while a bound Query loads, instead of failing. A Tree node whose children fail to load closes without closing nodes opened meanwhile.
- RichText takes `checks` like the other fields; a Checkbox or Switch without a label applies its `className`.
- DateTimePicker keeps the picked time inside `min` and `max` on the first and last allowed day, and gives back an instant in UTC when its value was written with an offset (`…Z`), instead of local time without one. Date pickers read the day a value names, so a UTC timestamp no longer shows the day before west of UTC. DatePicker, TimePicker and DateTimePicker accept `null` as an empty value.
- A Slider's number box can be typed into: a value on its way through the range waits until it is inside it, or until the box is left or Enter is pressed. A slider whose `min` has decimals keeps them.
- Table rows that lack their `rowKey` are no longer selected or highlighted under their position on the page, which named another row after a page change or a sort; they cannot be selected.
- Select and MultiSelect emit `loadMore` when the list is scrolled to its end with `hasMore` set, so a plain page can append the next options. A control's native `aria-label` in a Spec names it like `ariaLabel`.
- Retrying a failed upload is refused when its slot has since gone to another file, instead of exceeding `maxFiles`.
- A `null` value in state (a cleared field, a reset form, a backend field that is JSON null) reads as empty: Cascader, MultiSelect, CheckboxGroup, TagsInput and DateRangePicker no longer fail the render (clearing a bound Cascader did), and Input, Textarea and RichText empty instead of keeping the old text.
- Dialog treats every way out but the confirm button as a cancel (Escape, the close icon, a click outside now emit `cancel` too), writes `open` before emitting it, and stays open while `loading`.
- Pagination steps back to the last page when the current one is past the end, and never offers an `Infinity` or `NaN` page for a `pageSize` of 0.
- A Table currency column or a Chart with a currency or locale code `Intl` does not know shows the plain number instead of failing the render; a Chart whose bound `points` have not loaded shows its empty state.
- TimePicker (and the time columns) keep a picked time inside `min` and `max`; NumberInput steps keep the decimals already there (1.5 + 1 is 2.5); a multiple TagSelect keeps chosen values that are not among its options.
- Upload: in single mode a refused file no longer aborts the upload in progress; an abort that came from the transport shows as a failure that can be retried instead of a row stuck uploading; ImageGrid releases its local preview URLs.
- `Upload` and `ImageGrid` document `upload.sign` for direct-to-storage uploads (see `/lumi`).
- `Iframe` shows another web page: `src` (https or a path on this site; other schemes render a notice), `title`, `height` (px or `fill`, 480 by default) or `aspectRatio`, `sandbox` (on by default: scripts, forms, popups, downloads) and `allowFullscreen`. Frames are lazy and send the origin as referrer. `LumiEmbedProvider` limits the sites frames below it may show; `embeddableUrl(src, origins)` applies the same rule.
- Table rows carry their own buttons. `Table`, Admin `DataGrid` and `ListPage` take a `rowActions` slot: its elements (plain `Button`, `Popconfirm`, …) are drawn in every row of the `kind: "actions"` column, each with its own `on`, so Edit can `setState` a dialog open while Delete runs `delete` behind a confirmation. Props read the row through native `$item` and `$index`; before a control's action runs the row is written to the bound `activeRow`, so params read it with `{ "$state": "/table/row/id" }` (native `$item` in action params is a state path, not a value). A click on a control does not also fire `rowClick`. Without the slot, the column's `actions` menu and `rowAction` work as before. React hosts pass `renderRowActions(row, index)` to `LumiTable`; `rowActionsRenderer` builds it from slot children inside a native repeat scope.
- Lumi UI adds the `ActivityFeed` component: an avatar, one sentence with the actor and target in strong text, a context line with an optional status badge, and the time at the end of the first line; a phrase can place `{actor}` and `{target}` for languages with another word order. `Timeline` puts the time at the end of the title's line by default (`datePlacement: "below"` stacks it), centres its markers on the title line, threads one continuous rule through them, and draws current as a brand ring on a halo and upcoming as a hollow ring. Lumi Admin adds `valueTone: "muted"` to `ProportionList` for a secondary count, and the detail page timeline keeps the time under the title. Lumi ships English and Chinese text for the feed's empty and loading states.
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

- `Avatar` no longer draws an outline by default: the tint is its own edge. `AvatarGroup` keeps the surface-coloured ring that separates overlapping avatars. `Avatar` adds `size: "xl"` (two control rows tall) for profile headers; `AvatarGroup` stays on the control sizes.
- 9434d31: Replace the unpublished Lumi page protocol and renderer with native json-render Spec, Catalog, Registry, StateStore and actions. Deliver three product layers with neutral roots and explicit React entrypoints: Lumi services, shadcn-style Lumi UI, and Lumi Admin. Migrate data, form, auth, upload and guarded routing behavior; share Catalog validation across runtime, the TypeScript checker, MCP, docs and React scaffolding.

  This is a breaking pre-1.0 cutover: remove the old core/schema/runtime/react/vue packages, old UI/Admin package names, RendererContract and Rust/WASM engine. Existing consumers must adopt native Spec and the new public entrypoints; no compatibility translator is included.

  Unify Admin forms and lists around separate section, summary, filter and result cards. Share typography, weight, radius, spacing and control tokens with Lumi UI, retain responsive page widths and existing save/validation/dirty guards, and scale default sizes with the root font size.

- Lumi UI calendars (`Calendar`, `DatePicker`, `DateTimePicker`, `DateRangePicker`) turn the month caption into a button that switches to a month grid and then a 12-year grid, with keyboard support, Escape stepping back one level and `min`/`max` disabling out-of-range months and years; `captionLayout: "label"` keeps the plain caption. Day cells keep a fixed height with 2px between weeks instead of growing square with the popover. Ranges draw one tone per cell: selected chips on the ends and a lighter continuous band between them, with a 1px gap between day chips. Today gets an outline instead of a grey fill, and the focus ring shows only for keyboard focus as a thin 2px ring. `DateRangePicker` keeps two months side by side from 640px with presets on the left, stacks them on phones and stays inside the viewport. The `DateTimePicker` time columns are equal width with short unit headers, chips matching the days and lists as tall as the calendar. Lumi adds the English and Chinese labels for the new panels and time column headers.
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

- `CodeBlock` now highlights JSON, JavaScript and TypeScript (JSX/TSX), CSS, HTML, Bash, Go, YAML, SQL and Markdown; other languages show as plain text. The plain lines render first with the same metrics and the grammar chunk loads on demand, so highlighting moves nothing. New props: `language`, `title` (a header bar with the file name), `files` (several files as tabs, e.g. a page Spec beside its Go handler), `showLineNumbers` (a sticky gutter), `highlightLines`, `wrap`, `maxHeight` and `copyable` (on by default, with a transient copied state). The retired `label` prop is replaced by `title`; `code` is optional when `files` is given.

  New `CodeEditor` (`LumiCodeEditor`): a CodeMirror 6 editor loaded on first use, with the same grammars and highlight classes as `CodeBlock`, line numbers, bracket matching, auto-indent and undo. It takes `value`/`defaultValue` (bind it with `$bindState`), `language`, `placeholder`, `minHeight`/`maxHeight`, `wrap` and the usual field state (`readonly`, `disabled`, `invalid`, `error`, `name`, `ariaLabel`, `checks`), and wears Input's border, focus ring and invalid treatment. `checkSyntax` reports the first JSON syntax error by line and column. Tab indents; Escape then Tab moves focus on. Until the editor loads, or if it cannot, a textarea with the same metrics holds the value.

  Syntax colours come from the theme: the chart hues at the text-safe lightness the soft badges use, exposed as `--lumi-code-*` variables. CodeMirror and Lezer are regular dependencies of `@duxweb/lumi-ui`, imported only by the two lazily loaded chunks.

  Adds the `lumi.code.*` messages (copy, copied, files, editor, language source, invalid JSON) in English and Chinese.

- New `ColorSwatches` component (`LumiColorSwatches`): a color chosen from an inline row of swatches instead of a popover field. It is a radio group: arrow keys, Home and End move and select with wrap, only the chosen swatch is in the tab order, and every swatch is named by its `label` or its hex. `swatches` takes hex strings or `{ value, label }`; `size` is `sm`/`md`/`lg` (24/28/32px, 32px with a 44px hit area under a coarse pointer) and `shape` is `circle` or `square`. `clearable` starts the row with a slashed "no color" swatch (value `""`); `allowCustom` ends it with a + tile that opens the full ColorPicker panel, and the picked color joins the row as a selected custom swatch that stays offered. The chosen swatch shows a check whose color follows the swatch (light while it clears 3:1, otherwise near-black) and a 2px ring in its own color 2px off its edge; every swatch carries a faint inner edge so black stays visible on dark cards and white on light ones.

  ColorPicker's panel is now a shared internal piece, and its preset checks use the same contrast rule. The Admin touch-size rules leave the swatch add tile at its swatches' size. New UI texts: `lumi.color.none`, `lumi.color.customValue`.

- Long-form content components: Prose typesets whatever it wraps, Markdown renders headings with anchors, task lists, tables, highlighted code and captioned images, and Html sanitizes an editor's markup with DOMPurify (a private, lazily loaded instance) before drawing it in the same styles. Admin adds Article with tags, byline, cover, a Markdown or HTML body and a sticky table of contents that follows the reading position.

  Pagination gains `variant`: `pages` (default) shows numbered pages with ellipses such as `1 2 3 … 10`, `simple` keeps `3 / 12` between the arrows; the page size picker is the Lumi Select; each ellipsis opens a go-to-page box on hover, click or keyboard. Prose sets hierarchy by colour role and weight (headings and bold strongest, body one step back, captions and markers quieter) with a wider heading scale, and Article's title and lead step up to match. Top and bottom drawers are a centred, width-limited sheet (512 / 640 / 896) without the grip bar, floating off the edge above phone widths. Table drops its count row when every row is already shown. Example cards stretch their last code block so stacked results end with their row. Also: a one-surface Frame, smaller stepper circles with centred connectors, tooltip fades, calendar ranges joined at their inner edges, auto-width advanced filter controls, quieter avatar tags, no zoom icon on image tiles, and messages without trailing punctuation (screen-reader announcements keep their sentence breaks).

- c58c775: Controls read role tokens. Every control at one size shares one height, inset, radius and text size (`--lumi-control-*`, `--lumi-control-px-*`, `--lumi-radius-control`, `--lumi-fs-control`); items inside padded surfaces use `--lumi-radius-item`. A chosen item among peers — an option, a day, a tab, a segmented option, a preset, a filter chip, a choice card — uses the new `--lumi-selected-bg/-border/-fg` tint and edge instead of a solid fill, and pointing uses `--lumi-hover-*`. New public status tokens `--lumi-success/warning/info/danger` and `--lumi-text-info/danger` (Admin chart bars read the first set, which was never defined). Touch sizing follows `(pointer: coarse)` only, so a narrow desktop window or an embedded preview keeps desktop sizes. The private `--lumi-ui-control-*` and `--lumi-ui-font-*` aliases and `--lumi-radius` are removed; read `--lumi-control-*`, `--lumi-fs-*` and `--lumi-radius-control`.
- New `Empty` component (`LumiEmpty`, ported from the shadcn `empty` item): a glyph on a soft tint, a title saying why the area is empty, a quieter description of what to do next and an optional action as children. `size` is `sm` for tables, cards and panels, `md` for a whole page and `xs` for one quiet line in dropdowns and narrow columns; `tone` tints the glyph for failures, blocked states and finished work.

  `Table.empty` now takes a title or `{ title, description?, icon? }` and draws the `sm` empty state in the row; `""` still leaves the row out for a host that draws its own. Repeater, Timeline, ActivityFeed, charts, Tree, Listbox, Transfer, Cascader search, the searchable Select and the icon picker use the same figure, the option panels in its one-line size. Chart default texts are translated.

  Admin page states (`LumiEmptyState`, `LumiResultState`) are built on it, so a page-level state and an empty table read as one family; the data grid shows its state at the in-table size. `RecordList`, empty Kanban columns and the assistant history use it too.

  `validateDocument` accepts expressions nested in one branch of a union prop, e.g. `{ "title": { "$t": "…" } }` in `Table.empty`.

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

- 2321174: Quieter metrics and readable component descriptions:

  - `Table` columns gain `kind: 'tags'`, which draws an array value as soft badges.
  - `MetricCard` no longer colours the whole number by tone at `sm`: the change chip and the last bar carry it. Its sparkline is lighter and shorter.
  - `MatrixChart` y-axis ticks default to a compact number in the active locale, e.g. `8K`.
  - The 24 UI components whose Catalog description was a placeholder now say what they are for, which also feeds the docs and MCP.

- Lumi adds two feedback channels: a `ToastProvider` with the `toast` action and `useToast()` for one-line messages, which also report unhandled action, mutation, form submit and upload failures, and a `NotificationProvider` with the `notify` and `closeNotice` actions and `useNotify()` for notice cards with a title, description and actions. It also adds the `{ "$t": "key", "params"?: {} }` directive so JSON text follows the active locale; `validateDocument` accepts it everywhere. Lumi UI adds the `Tooltip`, `Menu` and `Accordion` components, the React `LumiSegmentBar` a top-centre toaster (`toaster`, `createToaster`, `LumiToasterViewport`) and a top-right notifier (`notifier`, `createNotifier`, `LumiNotifierViewport`), and keeps muted copy on an inverse `Frame` at a readable contrast. Lumi Admin dashboard charts share one HTML tooltip and its card lists stretch to the row height.
- 000a102: Date, time and hierarchical pickers, and steadier selection states:

  - New `TimePicker`, `DateTimePicker`, `DateRangePicker` and `Cascader` components share one field-shaped trigger and show their selection in the primary colour. `FormField` gains the `dateRange` field type and the matching widgets; `datetime` and `time` fields now default to the new pickers.
  - `DatePicker` opens on the selected month, and the calendar no longer paints a surface of its own inside a popover.
  - List filters use the same `Cascader` and `DateRangePicker` as forms.
  - Selected Tabs and segmented options invert to the primary colour and keep one font weight in every state, so selecting one no longer shifts its neighbours.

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

- 55ba4ec: New tokens `--lumi-band-height`, `--lumi-tabbar-height`, `--lumi-fs-metric-sm` and `--lumi-fs-micro`. Admin toolbars and action bands share one height, underline tab strips share one height, data grid cells use the body size like the UI table, detail values, timelines and the assistant thread use the body size, chart axes and stat figures read the new type tokens, and the remaining hard-coded radii read role tokens. Login fields and the submit button use the large control height.
- 218f591: Admin record workflows close the loop:

  - The Shell routes same-origin `<a href>` clicks client-side, so library links (Button `href`, Card `href`, RecordCard `href`) no longer reload the app. New-tab, modified, download and external clicks keep the browser default, and a handler that already called `preventDefault` wins.
  - `LumiFormPage` calls `onSaved` after the saved draft has rendered. Navigating away from `onSaved` no longer triggers the unsaved-changes prompt.
  - `LumiRecordCard` gains `href`: the title link stretches over the card, so the whole card opens the record.
  - UI `Card` no longer overrides a `data-link` attribute passed by a host when it has no `href` of its own.

- f22bcba: Backend field errors reach forms without a custom provider: `createSimpleDataProvider` exposes a non-2xx body's `errors: [{ path, message, code? }]` on `DataProviderError.errors`, and `submitForm` (and therefore `useForm`) maps them onto `fieldErrors`. `serverFieldIssues` is exported for custom providers.

  `LumiSpecPage` lists the failing paths when a loaded Spec is rejected, matching lumi-check output.

  Tables that scroll horizontally become a focusable, labelled region so keyboard users can scroll them; tables that fit add no tab stop.

- Side-by-side dashboard cards end level. `Pipeline` lists one breakdown row per stage (swatch, name, count, share) under its bar and spreads the rows over a stretched card; containers 640px and wider keep the legend grid. A `Timeline` or `ActivityFeed` that is a `DashboardCard`'s whole body spreads its entries the same way. A `RecordList` status without a figure ends on the trailing edge. `Segmented` grows with its touch-sized options on phones instead of clipping them. On phones, truncating table columns keep an 8rem floor and the table scrolls. The Timeline's screen-reader tone text is translated.
- d1fb343: Dark status tones are re-lit to the design palette: bright green and amber, and soft badges are the tone over a faint wash of it. Lists keep their rows and table chrome while a filter, sort or page refetches, instead of blanking or reshaping the table. A list page shows the selection bar whenever rows are selected, with a localized count, and destructive bulk actions read as red outline buttons.
- ce18374: `Card` spaces its children: the body is a column with `gap-4`, so a Spec that drops fields, buttons, tables or nested cards straight into a Card no longer renders them flush against each other.
- 86bc9a5: Select, MultiSelect, CheckboxGroup and RadioGroup render empty while bound options are still `null` (a loading Query) instead of throwing and leaving the field hidden behind the json-render error boundary.

  `LumiForm` sets `noValidate`: a `required` field no longer lets the browser block submit before native json-render `checks` and business rules run and render their own errors.

- 9434d31: Improve description contrast on filled cards and muted totals in table footers. Refresh the Admin demo gallery with interactive native Spec examples, a searchable directory, complete workflow entrypoints and responsive example cards.
- Dark theme eases its whites: text drops to oklch 0.93 and the primary fill to 0.87; the chosen tab or segment takes the eased primary pair instead of pure white; brand and danger buttons step down to seed depth with foreground labels (no pure white); overview cards are one surface with the preview flush to the edges.
- Dashboard charts get real shapes. `BarChart` is now a column chart with a rounded axis, gridlines, optional value labels and one emphasised column (`highlight`, `axis`, `max`). The new `FunnelChart` draws a centred SVG funnel: tapering bands joined by connectors that show stage-to-stage conversion, with `color` and `scale` (`sqrt`/`linear`) props. `ProportionList` becomes a ranking: sorted descending, the `other` item last in a neutral tone, and an optional share column (`sort`, `showShare`). The UI `Chart` bar type draws solid rounded bars instead of the segment meter.
- `Grid` accepts `align: "stretch"` so a row of cards shares one height, and the two dashboard panels of a row now do the same. `createAdmin({ assistantDefaultOpen })` starts the assistant panel closed for readers who have not toggled it. A record list inside a flush dashboard card keeps its rows inside the card instead of shifting past its edge.
- 9434d31: Align the Admin pages with the product design. Fix icons inside buttons, selects, tabs, alerts and pagination rendering at 24px instead of their size token.

  Tables gain `bulkActions` with a `bulkAction` event and a selection toolbar (`LumiSelectionBar`), `labelField` and `initials` columns, and single-line truncation so results fit beside the Assistant panel. Toolbar selects accept `labelPrefix`; the advanced-filter toggle reads "Advanced"; filter presets may carry a `count`; datetime cells use a compact `MM/DD` form.

  Add the dot-matrix trend chart, segmented period control and metric icons/units for dashboards; stat cards with icons and badges; `LumiToggleRow` icons, a `LumiFormRow` label action slot, `LumiSaveStatus` and `LumiFormPage.renderActions` for settings and edit forms; `NumberInput.suffix`. The Admin shell supports a `sidebarFooter` slot and menu badges.

  Rebuild the React Admin demo dashboard, orders, order detail, product edit, settings and workbench pages and the Assistant panel to match the design, with consistent mock data.

- 9434d31: Keep searchable selects and multi-select options inside compact, keyboard-accessible popovers. Show selected values as chips, honor horizontal checkbox groups, and keep stepper icons aligned. Preserve chart canvas dimensions across theme changes and container resizing.

  Keep checked and mixed control states visible when Admin styles load after UI styles. Fit advanced filters and pagination to narrow containers, and preserve control focus rings without outlining the whole drawer on open.

  Let Dashboard content fill at most two responsive columns, preserve natural card heights, and cap settings fields at two columns. Refine the Admin examples with flowing gallery cards that retain native state and a workbench focused on projects, shortcuts, and recent activity.

- 8234530: Field errors read as a red edge and a red message only: no halo, and the label and typed text keep their colours; a focused invalid field takes the thin inset ring in red. A Select with `labelPrefix` keeps its value beside the prefix instead of spreading it across the field.
- Lumi UI menus, dropdowns and popovers share one frosted surface, `.lumi-glass-panel`, built from the new `--lumi-glass-panel`, `--lumi-glass-panel-filter`, `--lumi-glass-border` and `--lumi-glass-tint` tokens. It is opaque when `backdrop-filter` is unsupported or reduced transparency is requested. Inside the panel, muted and danger text step up to their text-safe tiers and hover fills become foreground alphas, so text keeps 4.5:1 over busy content. Lumi Admin's account, workspace, tabs-overflow and column menus use the same surface.
- b85982d: Grid columns follow the grid's own width instead of the viewport, so a two-column grid inside a drawer, card or embedded preview keeps both columns while each stays at least 12rem wide.
- 4c082aa: Registry controls without a bound or explicit `value` stay uncontrolled, so a JSON `defaultValue` applies to every control (radio groups ignored it). The Admin `Page` catalog entry accepts `stack`, spacing several sections like `<LumiPage stack>`.
- e9efd48: Circle and square buttons with an icon draw only the icon and carry their label as `aria-label`. Bound tabs and steppers no longer receive field validation props, which leaked to the DOM as `invalid`. A record list that fills a card keeps its title inside the card inset.
  An avatar group's overflow count reads in the foreground colour, so it meets AA contrast on the muted disc.
- The sign-in page is redesigned: one card on the canvas with the form beside a brand panel drawn from the info colour, folding into a compact header band below 860px. It has a theme switch (light / dark / system) and a language menu in the top-right corner that work before sign-in and save to the Shell's own storage, so the Shell opens in the same mode and language, and signing out keeps them. The form adds a password show/hide toggle, "Remember me" (sent to the auth provider as `remember`), "Forgot password?", `autocomplete` hints, required-field messages, and an inline alert in a live region for rejected credentials; connection failures stay a toast.

  `login` config (and `createAdmin({ login })`) replaces `highlights` with `features` (`icon`, `title`, `description`) and adds `demo` (a demo account hint that fills the form), `forgotPassword` (`false`, `href` or a toast `message`), `remember`, `links` and `copyright`. Configured strings, and the auth provider's error message, are looked up in the app's messages first, so a JSON deployment can translate them. `AdminColorModeProvider` takes `storageBase` to save the chosen mode at once.

  The default logo mark (the title's initial) is now white on the info colour in both themes, in the rail, the workspace head, mobile navigation and the sign-in page; a configured logo image is unchanged. `LumiInput` passes `autoComplete` through to the input.

- 31445bb: Popover panels follow two shapes: list panels (select, cascader columns, time columns, row actions, the Admin columns menu) hug their rows with `--lumi-menu-padding` and `--lumi-menu-min-width`, and content panels (calendars) use `--lumi-popover-padding`. Row actions are option-style menu items, and a danger action is red text instead of a filled button. NumberInput replaces the browser spin buttons with its own steppers sized to the control; they step by `step` or the precision and clamp to `min`/`max`. New messages `lumi.number.increment` and `lumi.number.decrement`.
- A drawer's footer keeps its commit buttons at the trailing edge whether or not `footerStart` is showing, so a routed edit drawer's Save no longer jumps from left to right once the form turns dirty. A popover or popconfirm whose slot trigger is its own button carries the popup state on that button only, not on the wrapper around it. A carousel's scrolling track is keyboard-reachable, and its arrow keys step it once focused. A horizontal stepper short of room hides the step descriptions first, then the names of all but the selected step (each keeps its full accessible name); under touch sizing its rule stays on the indicators' centre, a vertical stepper no longer leaves room under its last step, and a stepper without step content leaves no empty panel. In Lumi Admin a stat strip inside a stacked page takes the page's gap instead of adding its own margin.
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
  - **Admin.** `mountAdmin` takes `getToken` beside a replaced `authProvider`, and no longer applies the bearer-token permission list to it. `providers.upload` and `providers.agent` merge over the defaults, so the token and tenant headers stay. An inline manifest's page and logo paths resolve against the config file. Extension module functions receive `{ config }`; mounting again unmounts the previous Admin. A component that replaces another, and a `default` data provider from a module, are reported. Manifest assistant suggestions send their `prompt`, and context that pages register is offered again after each message. `AssistantContextProvider` is exported.

- 1d9b6fc: A seeded `primary` picks light or dark foreground text from its own lightness, so dark seeds in dark mode (and light seeds in light mode) keep AA contrast on primary buttons. Unseeded themes are unchanged.
- bd2134b: Cards, dialogs and drawers share `--lumi-surface-padding` with `--lumi-surface-band` for their header and footer bands; popovers use `--lumi-popover-padding`. Field help and error text step down to the meta size under the field label. Upload's button text is localized, its progress uses the shared progress bar, and each file is a bordered row with a truncated name. An empty table shows a centered, muted placeholder.
- 118b9d4: - On narrow and touch screens the Tabs list grows with its touch-sized triggers instead of clipping them.
  - Table currency and date cells format in the UI locale from `LumiUiTextProvider`, not the browser default.
- Floating surfaces share one stacking scale, published as `--lumi-z-sticky`, `--lumi-z-overlay`, `--lumi-z-popover`, `--lumi-z-tooltip`, `--lumi-z-notice`, `--lumi-z-toast` and `--lumi-z-lightbox`. Every anchored panel (popover, popconfirm, select lists, menus, date, tree, cascader, color and icon pickers, autocomplete, mention) takes the popover layer, so a panel opened from inside another one stacks above it: a select inside a popover no longer opens behind the popover. Panels sit above dialogs and drawers, tooltips above panels, notices and toasts above both, and the image viewer above everything. Lumi Admin's shell menus, column menu and mobile navigation use the same layers.
