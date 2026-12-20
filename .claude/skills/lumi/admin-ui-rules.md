# Admin UI rules

Rules for Admin pages built from JSON Specs or JS page modules. They decide where a form opens, which component owns layout and spacing, and how pages look. When a page breaks one of these rules, fix the page instead of styling around it.

## Where create and edit open

Pick the container from the form's size, not from habit. A list page opens its create and edit forms over itself with `openDrawer`. It does not navigate to a separate page.

| Form | Container | `openDrawer` params |
| --- | --- | --- |
| Up to about 5 short fields, no textarea (role, tag, dictionary entry) | Modal | `mode: "modal"`, `size: "sm"` or `"md"` |
| About 6–15 fields, or any textarea, select-heavy or relation field (administrator, provider, assistant) | Drawer | `mode: "drawer"`, `size: "md"` or `"lg"` |
| Long content, rich text, galleries, SKUs, tabs or steps (article, product) | Standalone page | route plus `navigate` |

- The form page is the same JSON file in every container. Inside a modal or drawer, `FormPage` drops its page header and puts Cancel (closes the layer) and Save in the layer footer, with no Reset; do not add a footer of your own.
- Keep create and edit as separate files. The edit page reads its id from `{ "$state": "/drawer/id" }`. Pass it as `params.id` when you open the layer.
- After a successful save, run `closeDrawer` from `on.saved`. Lists on the same resource refresh by themselves; do not add a manual `invalidate` for them.
- `FormPage` and `SettingsForm` show the server's `errors: [{ path, message }]` beside the matching `FormField`. Keep the field bound under the form's `valuesPath`; do not duplicate server error state in the page. Settings forms also wait for native field checks before sending a save.
- Give every form a specific title, such as "New assistant" or "Edit provider". A bare "Create" or "Edit" is not enough.
- Hidden menu routes that existed only to host a create or edit form should be removed once the form opens in a layer.

## Forms own their layout

- Put fields inside `FormPage`, `SettingsForm` or `FormSection`. These components set the field gap, label position, help text and error placement. Never add margins, `Stack` gaps or wrapper `div`s between fields to space them.
- **Form controls always use default (`md`) size and full (`100%`) container width.** Never pass `size="sm"` or embed compact toolbar `LumiFilterBar`/`LumiFilters` inside forms, modals or drawers; reserve compact `sm` controls strictly for list toolbars and inline row actions. In JS pages, segmented controls (`LumiSegmented`) inside modal or drawer forms must set `fullWidth` so the track spans the full field width (JSON Catalog `Segmented` is strict `{ options, value, ariaLabel }` and has no `fullWidth` prop). Place `LumiIconPicker` and `LumiColorSwatches` on two separate full-width rows (never side-by-side in a 2-column grid). Prefer `ui.LumiRepeater` (`layout="table"` for inline rows, `layout="card"` with `span: 2` on full-width inputs) over raw JSON textareas. Valid `LumiButton` sizes are `'sm' | 'md' | 'lg'` (never `'xs'`). `ui.LumiSelect` natively renders localized empty and loading states inside its dropdown popover.
- Group a long form with `FormSection` instead of separators or headings. A form with no sections still gets the standard field gap.
- Boolean toggles in drawer or modal forms prefer card switches (`ui.LumiSwitch` with `variant: "card"`, `label`, optional `description`) for clear visual hierarchy; keep bare switches for compact table cells and card footers. Only a single `Checkbox` keeps the inline row layout.
- An optional field the reader may empty sets `clearable`: Input, Select, MultiSelect, TreeSelect, Cascader, AutoComplete, TagSelect, IconPicker, ColorPicker and the date and time pickers all take it. Leave it off a required field. Choices that are never "empty" (Switch, Checkbox, RadioGroup, Slider) have no clear. Filters and the list search clear by themselves.
- Leave `placeholder` unset on a field whose label says it all: inside a `FormField`, a control without one shows "Enter {label}" / "Select {label}" (`Enter site name` / `Select role`, translated by the locale). Set one only for an example or a fallback value (`© 2026 Aula`).
- A list of short values (file extensions, keywords, domains) is a `TagsInput` bound to a JSON array, never comma-separated text with a "separate with commas" help line.
- A person's avatar is one string field edited with `AvatarPicker` (`seed` bound to the name): it holds the drawn avatar's JSON. The picker only picks drawn avatars and never uploads; a field that really takes an image uses `Upload`. Show it with `Avatar src` (which also accepts an image URL) or a table `entity` column with `avatar: true` and `imageField`; without a value Lumi draws the same avatar from the name. Never draw letter avatars yourself.
- Use the widget that matches the value: `Select` or `RecordPicker` for references, `Switch` for booleans, `NumberInput` with `suffix` for units, `Textarea` for multi-line text. A JSON array in a textarea is never an acceptable editor.
- A value an administrator enters per language (a menu title, a dictionary label) is one field, not one field per language. In a JS page use `runtime.admin.LumiLocalizedInput` with `value` bound to the record's `translations` (`{ locale: { field: text } }`) and `field` naming the translated field: the interface language is edited in place, the others behind its translation button. The form keeps its height however many languages the admin has.
- Every label, help text, placeholder and option label uses `{ "$t": "<module>.…" }` with entries in each locale file. Do not hard-code text in either language.

## Settings pages

- Use one `SettingsPage` per module with a section for each group, such as site and uploads. Do not put each group on its own menu entry. A wide page is one panel: the section list on the left, a divider, and the section's groups stacked on the right with hairlines between them; a narrow page shows the sections as tabs above separate cards. This is automatic; do not add borders or cards around it. A section holds the cards that belong together (the sign-in page copy sits in the site section, not a section of its own), and a card is never titled the same as its section. Give every section an `icon` and a one-line `description` naming what it holds (`Name, logo and sign-in page`); the list shows both.
- **Text-only settings labels**. NEVER add icons to settings form titles, field labels or toggle names. Omit `icon` from SettingsForm, LumiSettingsRow and LumiToggleRow. Align each label with its description. Section navigation and action buttons may use icons.
- **Never replace an existing component without an explicit user request.** Check the project components and Lumi Catalog before writing UI. If an existing component supports the task, use it directly with its documented props, slots, variants and theme tokens. Do not recreate it in HTML, JSX or page CSS, or override its internals to imitate another version. A design reference or a general request to improve styling does not authorize a custom replacement. If a capability is missing, reuse the supported parts and implement only the missing behavior.
- **No manual refresh buttons by default**. NEVER add a manual refresh button to any page or component unless the user explicitly requests one. This includes text and icon-only buttons in JSON and JS/TS. Reload data on filter changes and after mutations, and use visibility-aware polling where needed.
- Each section holds one or more `SettingsForm` cards. Set `layout: "rows"` and `showHeader: false` on such sections so the card titles are not repeated by a second section header.
- The settings page, when wide, is a grouped list like a system settings app: the sections are a plain list on the left (no box, no notes), the chosen section's groups sit beside it in a column of reading width; each group's title is a small muted label above a tinted rounded list of its fields, controls keep the card fill, and Save/Discard follow the list on the right without a band. Narrow, it keeps the tab bar and cards.
- A `SettingsForm` lays each field out as a row by itself: label and help on the left, centred together against the control; the control on the right in one fixed-width column against the right edge, so every row's controls line up there (a switch or checkbox sits at that edge at its own size); a hairline between rows; narrow cards stack them. A textarea is a row like any other field; only a large editor (a file upload or dropzone, image grid, code or rich text) keeps its label above; a single image `Upload` (`variant: "image"`, such as a logo) stays a row and takes the full width; mark any other field that needs the width with `className: "lumi-settings-form__full"`. Do not set a form layout or column count to get this.
- Use `LumiSelect` for flat option lists; use `LumiCascader` (with tree `{ value, label, children }` options and `changeOnSelect: true` when parent nodes are selectable) for multi-level/hierarchical choices such as menu groups, departments, categories, folders, or regions — never flatten hierarchy paths with `" / "` into a plain `LumiSelect`.
- A manual `SettingsForm` shows its Discard/Save footer only while there is an edit, a save in flight or its result; do not add an "All saved" line of your own.
- Standalone/tab form pages: after saving an **edit** form, show a success toast only and stay on the page (do not redirect away); after saving a **create** form, show a success toast and close the form tab (`useShell().tabs.close(activeKey)`, falling back to the list route when tabs are disabled).
- Use `saveMode: "manual"` when fields depend on each other or changes are expensive, such as storage or branding. Use `auto` for independent toggles.

## Lists

- The page header holds the title, an optional one-line description and the primary action (Create). Its two sides are vertically centred.
- A two-panel page (a list on the left, an editor or long list on the right, such as menus or languages) is a `LumiPage` with `fill: true`: the page is as tall as the workspace and only the panels' contents scroll, never the page or its header and toolbars. Keep the panel grid the page's last child.
- An empty state standing in for a panel's content sits in the middle of the panel's height; this is automatic in a panel that is a flex column.
- Always render empty states with Lumi empty components — never bare `<p>` / `<div>` centered placeholder text:
  - Standalone page/collection empty states (outside a bordered card or table) use `admin.LumiEmptyState` with `surface="dashed"` (or `surface="card"` for recoverable status/error states).
  - Empty states inside an already-framed card, inspector, or popover use `ui.LumiEmpty` with `surface="plain"` (`size="sm"` inside cards/inspectors, `size="xs"` inside popovers/dropdowns) so borders never nest.
- Empty states have one title line and one description line. Do not add a second hint or a paragraph, and do not duplicate primary Create/Import buttons already shown in the page header; reserve empty-state actions for recovery actions (e.g. Retry or Clear filters).
- Row actions are Edit plus a `Popconfirm` for Delete. Never use `window.confirm`.
- Give each row action an `icon` (`edit`, `delete-02`, …) and leave `appearance`, `size` and `shape` unset. Inside a table's `rowActions` a button is drawn as a quiet ghost icon, with its label as the tooltip and accessible name; one without an icon stays a ghost text button. The action column is headed "Actions" unless the column sets a `label`.
- A list has one card, the results: it starts at the table header and ends with the footer. Views tabs, search and filters sit above it on the page with no border or card of their own (a selection takes that row over, with its bulk actions). The column menu is a framed icon at the far right of that row; the pagination footer holds the row count, page-size chooser and page controls. Optional total rows belong to the table, not the pager. A list with no views and no filters has no such row: its search box and column menu sit in the header, before the primary action. This is automatic; do not move them yourself. Do not put filters inside the table card or wrap them in a card.
- On desktop a table list is at most as tall as the workspace: a short page of rows keeps its own height, a long one stops at the bottom and scrolls inside the card under a sticky column header, with the pager always in view. This is plain flex layout and automatic; do not set heights or wrap the table in a scroll box.
- A `ListPage` has a search box by default; it sends its text as the `keyword` filter. Set `"search": false` only when the list's API cannot search.
- Lumi v0.2.2 JSON `ListPage` starts at 20 rows. `pageSizeOptions` defaults to `[10, 20, 30, 50, 100]` plus a custom positive integer; `false` hides the chooser. Size changes reset to page one without clearing filters. `syncWithLocation` restores page, size and sort from the URL.
- Aula still embeds v0.2.1. Verify the deployed runtime and matching `lumi-check` Catalog before using v0.2.2 features. Keep React-only `LumiSearchBar`, `LumiSearchResults`, `LumiBookshelf`, `LumiContentList` and `LumiPagination.hasNextPage` out of JSON. JSON `Pagination` requires `page`, `pageSize` and `total`.
- For table styling use `striped` (alternate rows), `columnDividers` (vertical lines between columns) and `headerBold` (only for explicitly requested bold column labels). Each optional boolean defaults to `false` independently. Set them beside `columns` in JSON `ListPage`, `DataGrid` or `Table` props, or directly on `LumiListPage`, `LumiDataGrid` or `LumiTable` in React. Page props override matching `grid` options, even when `false`.
- Set `hoverHighlight` beside `headerBold` for high-contrast data row hover: white text on the brand color in light mode, black text on white in dark mode. Headers and footers stay unchanged. Default `false` keeps normal hover.
- Use `defaultAlign`, per-column `align` and `columns[].bold` for requested data or entity title emphasis. `percent` scales ratios; `number` with `suffix: "%"` displays percentage points unchanged. Use `precision` (0–20), `thousands`, `prefix` and `suffix` on raw decimal values. Use `showSummary` for page totals (`columns[].summary`: `sum`, `avg`, `count`, `min`, `max`, `none`) and `showGrandSummary` with a `grandSummary` field map or the `ListPage` Spec / `useTable` `aggregate` request for filtered totals. Omitting a column's `summary` skips page calculation but allows a supplied grand total; `summary: "none"` suppresses both values. Localize `summaryLabel` and `grandSummaryLabel`. Both rows default off; when enabled they are bold by default (`summaryBold: true`) and not pinned (`summaryFixed: false`). Keep the page's `summary` slot for KPI cards.
- In Aula, leave `headerBold` and `columns[].bold` off by default. On a supporting runtime, explicitly set `summaryBold: false` whenever showing either total row. Use shared components and semantic tokens, never hard-coded visual values or page-specific CSS overrides.
- **Strictly two list layouts only**:
  1. **Mode A — Top `FilterBar` + results (default)**: In JSON `ListPage`, use `filterFields` + `filterLayout` (`"inline"` / `"panel"`, or `toolbar` slot) + `columns`. In JS `LumiListPage`, use `filters` (two-tier `LumiFilterBar`: mark everyday filters `primary: true` on the 32px toolbar row; secondary filters fold behind `Filters` where ≤6-option enums MUST use `widget: 'chips'` rather than `'select'`) or `panel`, paired with `grid` (`LumiDataGrid`) or `results` (card grid or two-band standalone search cards). Reset sits right after the toggle/last filter while any is set. Never hand-roll custom top filter boxes.
  2. **Mode B — Left sidebar filter + right list**: Use `aside` (fixed-width `TreeFilter` or persistent workbench form that stacks on narrow screens) paired with `columns` (JSON) or `grid`/`results` (JS). Never invent custom CSS Grid split layouts or stack glowing `variant="card"` switches inside a filter sidebar.
- Options from the database come from a field `source`, e.g. `{ "resource": "roles", "labelField": "name" }`; never copy rows into static `options`. A `dateRange` field sends `<field>[gte]` and `<field>[lte]`; the resource answers it with `DateRange`.
- A list whose rows are switched on and off gets `views`: tabs that each add filters, with "All" leading them, e.g. Enabled (`enabled eq true`) and Disabled.
- Let the reader change a simple value where it is shown. A boolean column is `kind: "switch"`; a short text or number column sets `editable`, and edits as a select when it has `options`. Guard both with the permission: `"editable": { "$can": "system.role.edit" }`. The list saves the one changed field with an update, so the API must accept a partial update. Keep longer or dependent fields in the form.
- Hide the `id` column (`"hidden": true`); the reader can show it from the column menu.
- A form field that holds another record's id is never a number input. Use `fieldType: "custom"` with a child `Select` whose `source` is `{ "resource": "roles", "labelField": "name", "valueField": "id" }`, or a `TreeSelect` with `parentField` for nested records such as departments. Set `clearable` and a "None" placeholder, and leave the id out of `initialValues` rather than starting it at 0.
- Options an administrator should maintain (a source, a type, a level) come from a dictionary: `"source": { "dictionary": "<module>.<name>" }` on a Select, MultiSelect, RadioGroup or CheckboxGroup, the same on a filter field, and `"dictionary": "<code>"` on the table column, which then shows a coloured badge. Never copy those options into static `options` or a `valueMap`. A value code relies on is declared with `kit.Dictionaries().Register` so it cannot be deleted; booleans stay a `Switch`, and records of another table stay a `resource` source.
- Show related records by name, not by id: return a `<field>_name` beside the id and set `labelField` on the column. Show booleans as a `badge` with a `valueMap`, never as `true`/`false`.
- Hide an action the reader may not perform with `"visible": { "$can": "<permission>" }` on its element, e.g. `system.role.delete`; `"disabled": { "$can": "…", "not": true }` keeps it visible but inert. The backend still checks every request.

## Feedback: toast or Alert

- The result of something the reader just did (saved, deleted, enabled, imported, a request that failed) is a toast. It does not take up room on the page, and it stays visible after the page remounts or a drawer closes.
- `FormPage` raises the toasts by itself: success ("Saved", or `savedToast`) and failure. Do not add an `on.saved` toast or an Alert for the save result. Set `savedToast: false` only when the page confirms the save in another way. `SettingsForm` shows its save state inline and raises no success toast.
- An error that belongs to one field is shown beside that field (`FormField.error`), not in a toast. Raise a toast only when no field claims the error.
- An `Alert` is for a state that stays as long as it is true: data that failed to load, a module that is stopped, a missing configuration, a read-only notice. Never put a "saved" or "deleted" message in an Alert.
- In a JS page, get the toast with `const toast = runtime.lumi.useToast()` and call `toast.open({ tone: 'success' | 'danger' | 'info', message })`. Do not carry a success message across a remount in session storage. The toast already outlives the remount.
- A destructive action is confirmed first with `Popconfirm`, and its result is then a toast.

## UI copy

Interface text is fragment style: short phrases, not sentences.

- No ending punctuation on any interface text: titles, labels, buttons, help, placeholders, descriptions, empty states, toasts, errors. Not `。` `.` `！` `；`, in any language. An ellipsis that means "more follows" (`Loading…`) stays.
- One clause, at most two joined by a comma (`，`) or semicolon. Never two full sentences in one string; cut the second or merge them.
- When a control or icon already says what it is (a switch's position, a pencil, a bin, a divider's grouping), add no words beside it: no On/Off beside a switch, no label on an icon button whose tooltip names it, no frame or rule around a row that spacing already separates. Add text only when the meaning would otherwise be unclear.
- Say what the reader needs, not how the system works: `Cannot be changed later`, not `Records store it, so it cannot change.` Drop help that repeats the label (`Colour` → "How the value shows in lists") or states the obvious.
- Errors and required-field messages name the fix: `Enter a site name`, `Select a role`. In Chinese, use the polite fill-in and select forms ("please fill in", "please select") and leave out "you" wherever the phrase reads without it.
- Screen-reader announcements (drag instructions, live regions) are spoken, not shown; they keep normal sentence punctuation.
- Action buttons use concise verb labels (`New`/`新建`, `Add`/`添加`, `Upload`/`上传`, `Import`/`导入`, `Sync`/`同步`, `Test`/`测试`, `Export`/`导出`) when the page or section header already names the resource; keep specific titles on modals and drawers (`New search engine` / `新建搜索引擎`).
- A modal or drawer form shows help only for a rule the reader cannot guess (a code that cannot change later). Everything else goes.

## Visual language

- The shell is monochrome: foreground, muted foreground, border and card tokens. Colour only signals status (success, warning, danger, info) in badges, alerts and charts. It is never decoration.
- Static info cards (worker/queue summaries, stat items, read-only panels) stay on neutral surfaces (`var(--lumi-surface-subtle)` or `var(--card)` with `var(--border)`, hovering with `var(--lumi-hover-bg)`). Reserve brand tint/border strictly for active, selected, drop-target, or focused states, and always consume the shared `--lumi-brand-tint`, `--lumi-brand-tint-strong`, and `--lumi-brand-border` tokens instead of hand-writing `color-mix(... var(--brand) ...)`.
- Use Lumi's pre-compiled **public utility classes** (from `packages/ui/src/styles/public-utilities.css`, bundled into `lumi-admin.css`) or theme tokens (`var(--border)`, `var(--muted)`, `--lumi-space-*`, `--lumi-radius-*`, `--lumi-fs-*`) instead of literal colours or pixel gaps:
  - **Surfaces & colours**: `{bg,text,border}-{background,card,subtle,muted,popover,primary,brand,border,foreground,muted-foreground,success,warning,danger,error,info}` plus soft tints `{bg,border}-{brand,primary,muted,success,warning,danger,error,info}/{10,15,20,50}`. Status text classes (`text-success`, `text-warning`, `text-danger`, `text-error`, `text-info`) map to contrast-safe `--lumi-text-*` tokens in both light and dark themes. **Never use `.text-body`**: it compiles to `color: var(--background)` and is invisible on page surfaces in both light and dark themes.
  - **Layout & spacing**: `flex`, `inline-flex`, `{sm:,md:,lg:,}flex-{row,col}`, `flex-{wrap,1,none}`, `items-*`, `justify-*`, `grid`, `{sm:,md:,lg:,}grid-cols-{1,2,3,4,5,6}`, `col-span-{1..6,full}`, `{p,px,py,pt,pb,pl,pr,m,mx,my,mt,mb,ml,mr,gap,gap-x,gap-y}-{0,1,2,3,4,5,6,8,10,12}`, `w-full`, `h-full`, `min-w-0`.
  - **Typography & borders**: `text-{caption,meta,label,title,section,page,metric,xs,sm,base}` (use `text-sm text-foreground` for body text and `text-caption text-muted-foreground` for muted metadata; never `.text-body`), `font-{normal,medium,semibold,bold,mono}`, `truncate`, `tabular-nums`, `border`, `border-{0,t,b,l,r}`, `border-{solid,dashed}`, `rounded-{none,item,control,panel,overlay,full}`.
  - **Semantic boxes**: `.lumi-box` (framed card), `.lumi-box-subtle` (muted hint/info box), `.lumi-box-dashed` (dashed upload/placeholder box) — all default to `var(--lumi-fs-body)` (14px).
  - Do not assume arbitrary un-safelisted Tailwind classes (such as `bg-red-500` or `p-[13px]`) exist in built pages; stick to the public utility set or CSS variables.
- **No bold on non-body UI chrome**: All non-body interface text — navigation menus (active and inactive), menu badges, tabs, segmented controls, breadcrumbs, buttons, badges, keyboard hints, table headers, field/panel labels, filter chips, dropdown/list options, sidebar group headers, and toasts — MUST remain regular weight (`font-normal` / `var(--lumi-font-weight-normal)`, 400) unless explicitly specified. Indicate active/selected states through surface fill, border, and foreground contrast (`--lumi-selected-bg` / `--lumi-selected-fg`), never by bolding text. In Aula, only the primary page title may be bold by default. Keep card, dialog and section headings and KPI values regular. Preserve formatting in user-authored content.
- **No middle-dot (`·`) separators**: Never use middle dots (`·`, `•`) to join metadata, metrics, badges, headings, or inline labels. Separate inline metadata using **icon + text** pairs, badges, or **clean layout spacing** (`gap-*` / `--lumi-space-*`) instead.
- **No counts in tabs & uniform Chinese tab labels**: Never put numbers or count badges inside tabs, view preset tabs (`LumiTabs`, `LumiPresetTabs`, `LumiListPage.views`), or segmented controls (`LumiSegmented`). Keep tab labels plain text only, and in Chinese UI keep labels within any tab/segmented group concise and uniform in character count (e.g. `全部 / 业务 / 单页 / 表单`). Show totals in pagination footers, metric cards, or dedicated summary text.
- Use one primary (solid) button per view. Other actions are `outline` or `ghost`, and destructive ones sit behind `Popconfirm`.
- Every button that names an action carries an `icon`, in JSON (`"icon": "plus"`) and in JS pages (`icon: 'plus'`). Only the Cancel of a dialog, drawer or inline edit, and the confirm or submit button a component draws itself (FormPage, Popconfirm, Dialog), go without one. The same action always uses the same icon:

  | Action | Icon |
  | --- | --- |
  | New, add, create | `plus` |
  | Edit, rename | `edit` |
  | Delete, remove, detach | `delete-02` |
  | Details, info | `information-circle` |
  | Preview, view | `view` |
  | Upload, import | `upload` |
  | Download, export, install | `download` |
  | Upgrade | `circle-arrow-up-01` |
  | Refresh, retry, restart, sync | `refresh` |
  | Reset, revert | `undo` |
  | Copy (a command, a token) | `copy-01` |
  | Copy link | `link-01` |
  | Done, confirm outside a component's own footer | `check` |
  | Close | `close` |
  | Folder, move to | `folder-01` |
  | Sign out, revoke sessions | `logout-03` |
  | More actions | `more-horizontal` |
  | Search | `search` |
  | Filter | `filter` |

  For an action not in the table, pick one icon from `lumi-check describe Icon`, use it everywhere that action appears, and add it here.
- The head of a panel or card (the selected record in a two-column editor, a provider card) is `runtime.admin.LumiPanelHeader` with two lines only: the `title` (the name) and one `description` line (the note, the route, the address). No tags beside the title, no type, count or state labels, no third line. Do not show code to administrators: no JSON snippets, no API usage, no monospace identifiers.
- In a list column (a search box over selectable rows), the rows share the search box's edges and text inset: the list is padded like the search band (`--lumi-space-3`) and a row is padded inline like an input (`--lumi-control-px-md`).
- Every box that scrolls is a `LumiScrollArea` (`runtime.ui.LumiScrollArea` in a JS page), never an `overflow: auto` element: its scrollbars float over the content, take no width and follow the theme. `className` sizes the box and carries its padding (the library moves that padding onto the scrolling element); `contentClassName` lays out the children (`flex flex-col gap-2`, a grid), which sit directly in the scrolling element, so `position: sticky` and percentage heights work. Use `viewportAs` for a landmark or list (`nav`, `ul`), `viewportRef`/`onScroll` to drive it from code. Do not put padding in `contentClassName`; it is overwritten.
- A chosen item in a list of things to pick from (a tree row, a dictionary or language in a side list, a settings section) is marked the same way: `--lumi-selected-bg` behind it and `--lumi-selected-fg` on its text and icon, its secondary text in that colour at 70%. Not a grey fill or a border.
- A summary card's foot is one row with no divider of its own: its on/off `Switch` alone (named by `ariaLabel`, no state word beside it) at the start, the actions (Manage, Delete) at the end as small ghost icon buttons (`shape: "square"`, the label becomes the tooltip) in the same quiet style, Delete turning to the danger colour only on hover. The head keeps only the name and one line; the card's figures sit in one tinted band within the content inset, value over label, split by hairlines. Its Delete asks in a `LumiDialog` (`tone: "danger"`, a title naming the record, one line on what goes with it), not a `Popconfirm` anchored to the card. Do not mix an outlined button with a bare icon in one foot.
- Text sizes come only from the `--lumi-fs-*` tokens (defaults: `micro` 11px / `.6875rem`, `caption`/`meta` 12px, `label`/`control` 13px / `.8125rem`, `body`/`title` 14px, `section` 16px, `page` 22px, `metric` 30px). Info, hint, and upload cards use `text-sm text-foreground` (or `.lumi-box` / `.lumi-box-subtle` which set `var(--lumi-fs-body)` = 14px) — never `.text-body`. Never write a pixel, rem or em font size, `text-[…]`, or a size calculated from another one.
- Cards are one level deep. A card inside a card means the wrong container was chosen.
- A card for an outside service (an AI provider, a storage driver) shows that service's mark in `LumiPanelHeader`'s `icon` square, monochrome in the text colour, with a registered icon as the fallback for an unknown one. Vendor only the marks the module needs as SVG in the module (keep the source's licence notice); never pull a whole logo package or hotlink a CDN. AI providers use `aula-modules/ai/pages/brand-logos.js` (`brandOf`, `brandLogo`).
- Do not use letter logos, gradients or illustration placeholders. Icons come from the registered icon names (`lumi-check describe Icon`).
- Reach for an Admin page component first (`ListPage`, `FormPage`, `DetailPage`, `SettingsPage`, `DashboardPage`). Write a JS page module only when no component fits, and build it from `runtime.admin` and `runtime.ui` components, such as `LumiPageHeader`, `LumiEmptyState`, `LumiBadge` and `LumiPopconfirm`.

## Check before you finish

Render the page in the real admin, at both desktop and mobile widths. Then check that:

- the create and edit forms open in the expected container and close after a save;
- field spacing comes from the form component;
- no text appears twice;
- the page reads correctly in light and dark themes and in each locale.

## One-time results and ingestion

- A credential form can set `FormPage.resultPath` and use `on.saved` to replace
  itself with a read-only result and a Done action. Keep the result in the layer's
  state; never put a secret in navigation or drawer parameters.
- Use `Form`/`FormField` for a document ingestion upload that submits immediately.
  Point `Upload.upload.url` at its multipart endpoint. On `change`, invalidate the
  document list and close the layer. Do not add a second Save action.
- Use `DateTimePicker.valueFormat: "iso"` for API timestamps. Local wall-clock
  fields keep the default format.

## API-backed dashboard text

Use `$t` for metric and system labels in JSON. Dynamic `RecordList` rows may use
`titleKey`/`titleParams`, `status.labelKey` and an ISO `timestamp`; Admin translates
and formats them in the active locale. API responses should carry data and keys,
without pre-translating their labels. Query-bound collections must render safely
before data arrives.
