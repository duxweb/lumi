/**
 * The agent bridge: what the agent sees of the running front end and the
 * client tools it acts through. Nothing is declared per component. A Spec
 * page registers itself, and the bridge reads its elements, their
 * `$bindState` paths and `on` events, and the page state; the Shell
 * registers its routes and how to navigate. The agent then has three verbs:
 * navigate, set a bound value, and fire an element's event, the last asking
 * the reader first in `ask` mode when the event changes data.
 */

/** `ask` waits for the reader before anything that changes data; `auto` acts at once. */
import type { AgentChatContextItem } from './merge.js'
import { record } from '../record.js'

export type AgentApprovalMode = 'ask' | 'auto'

export const AGENT_APPROVAL_MODES: readonly AgentApprovalMode[] = ['ask', 'auto']

/** An element the agent can read or act on: one with bound state or events. */
export interface AgentUiElement {
  id: string
  type: string
  label?: string
  /** Prop name to the state path it is bound to; `statePath` covers a whole region. */
  bind?: Record<string, string>
  /** Light events the agent may fire with `ui_trigger`. */
  events?: string[]
  /** Events that change data: the reader presses these, or a backend tool does the work. */
  writes?: string[]
  /** What the element works on, such as its resource or column fields. */
  info?: Record<string, unknown>
}

/** A visible interactive DOM control on the active page, dialog or popover. */
export interface AgentDomControl {
  id: string
  kind: 'button' | 'tab' | 'link' | 'switch' | 'checkbox' | 'radio' | 'combobox' | 'option' | 'menuitem' | 'input' | 'textarea' | 'select'
  label?: string
  context?: string
  name?: string
  placeholder?: string
  inputType?: string
  value?: string | boolean
  active?: boolean
  checked?: boolean
  expanded?: boolean
  selected?: boolean
  disabled?: boolean
  write?: boolean
  risk?: 'safe' | 'write' | 'danger'
}

export interface AgentUiPage {
  id: string
  title?: string
  elements: AgentUiElement[]
  /** Visible interactive controls on the active workspace or open dialog (for JS pages and drawers). */
  controls?: AgentDomControl[]
  /** The page state, shortened: long lists keep their first items and a count. */
  state: unknown
}

export interface AgentUiRoute {
  path: string
  title?: string
  group?: string
}

/** The workspace (tenant, team, store) the reader works in; the agent stays inside it. */
export interface AgentUiWorkspace {
  value: string
  label?: string
}

/** What goes with every request: where the reader is and what the page holds. */
export interface AgentUiSnapshot {
  route?: AgentUiRoute
  routes?: AgentUiRoute[]
  workspace?: AgentUiWorkspace
  page?: AgentUiPage
  approvalMode: AgentApprovalMode
}

/** A Spec-like document: only what the bridge reads. */
export interface AgentPageSpec {
  root: string
  elements: Record<string, { type: string, props?: Record<string, unknown>, on?: Record<string, unknown>, children?: string[] }>
}

/** A mounted page, as the renderer registers it. */
export interface AgentPageHandle {
  id: string
  title?: string
  spec: AgentPageSpec
  getState: () => Record<string, unknown>
  setState: (path: string, value: unknown) => void
  /** Runs the element's `on[event]` actions as the element itself would. */
  trigger: (element: string, event: string) => Promise<void>
  /** Flags rows with these keys for a moment and scrolls to the first. */
  highlight?: (keys: Array<string | number>) => void
  /** Flashes the control on screen with this label and scrolls to it; false when none shows. */
  flash?: (label: string) => boolean
  /** The `name` of the form field the reader is typing in, if any; the agent leaves it alone. */
  focused?: () => string | undefined
  /** The page's own translator, for `{ $t }` labels and approval copy. */
  translate?: AgentBridgeOptions['translate']
}

/** How the host moves between pages; Admin registers its Shell. */
export interface AgentNavigation {
  current: () => AgentUiRoute | undefined
  routes: () => AgentUiRoute[]
  navigate: (path: string) => void
  /** The current workspace; read only, as switching it is the reader's call. */
  workspace?: () => AgentUiWorkspace | undefined
}

/** What the reader is asked before a client tool runs. */
export interface AgentToolApproval {
  title: string
  description?: string
  tone?: 'neutral' | 'warning' | 'danger'
}

export interface AgentClientTool {
  description: string
  /** JSON Schema of the input, sent to the server with the tool. */
  inputSchema: Record<string, unknown>
  /** Throws to report a failure back to the model. */
  execute: (input: unknown) => unknown | Promise<unknown>
  /** The card shown first in `ask` mode, or undefined when the call is harmless. */
  approval?: (input: unknown) => AgentToolApproval | undefined
}

export interface AgentToolDefinition {
  name: string
  description: string
  inputSchema: Record<string, unknown>
}

export interface AgentBridgeOptions {
  /** Navigation used until a host registers its own, e.g. the Lumi router provider. */
  navigation?: () => AgentNavigation | undefined
  /** Resolves `{ $t }` labels and the approval copy. */
  translate?: (key: string, fallback: string, params?: Record<string, unknown>) => string
  /** Actions an event may run without asking; others change data and ask in `ask` mode. */
  safeActions?: readonly string[]
  /** Where the approval mode is kept between visits; leave out to keep it in memory. */
  storageKey?: string
  approvalMode?: AgentApprovalMode
}

export interface AgentBridge {
  getApprovalMode: () => AgentApprovalMode
  setApprovalMode: (mode: AgentApprovalMode) => void
  /** Called when the approval mode or the registered pages change. */
  subscribe: (listener: () => void) => () => void
  registerPage: (page: AgentPageHandle) => () => void
  registerNavigation: (navigation: AgentNavigation) => () => void
  /** Contributes read-only summary data (e.g. visible list rows) to `snapshot().page.state`. */
  registerState: (key: string, reader: () => Record<string, unknown> | undefined) => () => void
  /**
   * Puts records into the conversation, e.g. selected table rows: the open
   * conversation adds them to the next message's context. Kept until one listens.
   */
  reference: (items: AgentChatContextItem[]) => void
  onReference: (listener: (items: AgentChatContextItem[]) => void) => () => void
  snapshot: () => AgentUiSnapshot
  tools: () => Record<string, AgentClientTool>
  toolDefinitions: () => AgentToolDefinition[]
}

/** Actions that only move the view or local page state. */
export const AGENT_SAFE_ACTIONS: readonly string[] = [
  'setState',
  'pushState',
  'removeState',
  'validateForm',
  'navigate',
  'openDrawer',
  'closeDrawer',
  'invalidate',
  'toast',
  'notify',
  'closeNotice',
]

const LABEL_PROPS = ['title', 'label', 'ariaLabel', 'placeholder', 'name']
const ESCAPED_SLASH_RE = /~1/g
const ESCAPED_TILDE_RE = /~0/g
const TILDE_RE = /~/g
const SLASH_RE = /\//g
const PATH_TAIL_RE = /[?#]/
const NAVIGATE_WAIT = 1500
const NAVIGATE_STEP = 50
const NAVIGATE_SETTLE = 500
const MAX_ITEMS = 10
const MAX_TEXT = 300
const MAX_DEPTH = 6
const MAX_DOM_CONTROLS = 80
const MAX_PAGE_TEXT = 2400
const AGENT_SURFACE_SELECTOR = '[data-agent-surface], [data-slot="chat-thread"], [data-slot="prompt-input"]'
const DOM_CLICKABLE_SELECTOR = 'button, [role="tab"], [role="switch"], [role="checkbox"], [role="radio"], [role="combobox"], [role="option"], [role="menuitem"], a[href], input[type="checkbox"], input[type="radio"]'
const DOM_FILLABLE_SELECTOR = 'input:not([type="hidden"]):not([type="file"]):not([type="checkbox"]):not([type="radio"]), textarea, select, [contenteditable="true"]'
const DOM_CONTROL_SELECTOR = `${DOM_CLICKABLE_SELECTOR}, ${DOM_FILLABLE_SELECTOR}`
const POPOVER_SELECTOR = '[role="listbox"], [role="menu"], [data-radix-popper-content-wrapper], [data-slot="popover-content"], [data-slot="select-content"], [data-slot="dropdown-menu-content"]'
const DANGER_CLICK_RE = /删除|清空|移除|彻底|销毁|撤销会话|踢下线|delete|remove|purge|revoke/i
const WRITE_CLICK_RE = /保存|提交|确定|确认|启用|停用|禁用|发布|下线|立即执行|重新索引|同步|导入|submit|save|confirm|enable|disable|publish|execute|reindex/i
const FILTER_RESET_RE = /^(?:重置|清空筛选|清除筛选|reset|clear)$/i
const WHITESPACE_RE = /\s+/g
const FLASH_MS = 2400

function hasDom(): boolean {
  return typeof document !== 'undefined' && typeof window !== 'undefined'
}

function isVisibleControl(el: Element): el is HTMLElement {
  if (!(el instanceof HTMLElement))
    return false
  if (el.closest(AGENT_SURFACE_SELECTOR) || el.closest('[aria-hidden="true"]') || el.hasAttribute('hidden'))
    return false
  return typeof el.getClientRects === 'function' ? el.getClientRects().length > 0 : true
}

function visibleDialogs(): HTMLElement[] {
  if (!hasDom())
    return []
  return [...document.querySelectorAll('[role="dialog"]')].filter(isVisibleControl)
}

function visiblePopovers(): HTMLElement[] {
  if (!hasDom())
    return []
  return [...document.querySelectorAll(POPOVER_SELECTOR)].filter(isVisibleControl)
}

function activeWorkspaceRoot(): Element | null {
  if (!hasDom())
    return null
  const dialogs = visibleDialogs()
  if (dialogs.length)
    return dialogs.at(-1)!
  return document.querySelector('main') ?? document.body
}

function activeWorkspaceRoots(): Element[] {
  if (!hasDom())
    return []
  const candidates: Element[] = [...visiblePopovers()]
  const primary = activeWorkspaceRoot()
  if (primary)
    candidates.push(primary)
  const roots: Element[] = []
  for (const candidate of candidates) {
    if (!roots.some(existing => existing === candidate || existing.contains(candidate)))
      roots.push(candidate)
  }
  return roots
}

function buildLabelForMap(doc: Document): Map<string, string> {
  const map = new Map<string, string>()
  for (const label of doc.querySelectorAll('label[for]')) {
    const targetId = label.getAttribute('for')
    if (!targetId || map.has(targetId))
      continue
    const text = label.textContent?.replace(WHITESPACE_RE, ' ').trim()
    if (text)
      map.set(targetId, text.slice(0, 80))
  }
  return map
}

const BACKSLASH_RE = /\\/g
const DOUBLE_QUOTE_RE = /"/g
const DIGITS_ONLY_RE = /^\d+$/

function escapeCssAttr(value: string): string {
  if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function')
    return CSS.escape(value)
  return value.replace(BACKSLASH_RE, '\\\\').replace(DOUBLE_QUOTE_RE, '\\"')
}

function controlText(el: HTMLElement, labelMap?: Map<string, string>): string {
  const aria = el.getAttribute('aria-label')?.trim()
  if (aria)
    return aria.slice(0, 80)
  const title = el.getAttribute('title')?.trim()
  if (title)
    return title.slice(0, 80)
  if (el.id) {
    const text = labelMap
      ? labelMap.get(el.id)
      : document.querySelector(`label[for="${escapeCssAttr(el.id)}"]`)?.textContent?.replace(WHITESPACE_RE, ' ').trim()
    if (text)
      return text.slice(0, 80)
  }
  const wrappingLabel = el.closest('label')
  if (wrappingLabel) {
    const text = wrappingLabel.textContent?.replace(WHITESPACE_RE, ' ').trim()
    if (text)
      return text.slice(0, 80)
  }
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
    const ph = el.placeholder?.trim()
    if (ph)
      return ph.slice(0, 80)
  }
  return (el.textContent ?? '').replace(WHITESPACE_RE, ' ').trim().slice(0, 80)
}

function isDisabledControl(el: HTMLElement): boolean {
  return Boolean(
    (el as HTMLButtonElement).disabled
    || el.getAttribute('aria-disabled') === 'true'
    || el.hasAttribute('disabled'),
  )
}

function classifyControlRisk(el: HTMLElement, label: string): 'safe' | 'write' | 'danger' {
  const explicit = el.getAttribute('data-agent-risk')
  if (explicit === 'safe' || explicit === 'write' || explicit === 'danger')
    return explicit
  if (el.getAttribute('data-tone') === 'danger')
    return 'danger'
  const inFilterOrSearch = Boolean(el.closest('[data-slot="filter-bar"], .lumi-filter-bar, [role="search"]'))
  if (inFilterOrSearch && (FILTER_RESET_RE.test(label) || el.getAttribute('type') === 'submit'))
    return 'safe'
  if (DANGER_CLICK_RE.test(label))
    return 'danger'
  if (el.getAttribute('type') === 'submit' || WRITE_CLICK_RE.test(label))
    return 'write'
  return 'safe'
}

function rowContextText(el: HTMLElement): string | undefined {
  const row = el.closest('tr')
  if (!row)
    return undefined
  for (const cell of row.querySelectorAll('td, th')) {
    if (cell.contains(el))
      continue
    const text = (cell.textContent ?? '').replace(WHITESPACE_RE, ' ').trim()
    if (text)
      return text.slice(0, 40)
  }
  return undefined
}

interface ControlIdRegistry {
  assigned: WeakMap<HTMLElement, string>
  seq: number
}

function discoverDomControls(
  roots: Element[],
  controlRefs: Map<string, WeakRef<HTMLElement>>,
  controlIds: ControlIdRegistry,
): AgentDomControl[] {
  controlRefs.clear()
  if (!roots.length || !hasDom())
    return []
  const controls: AgentDomControl[] = []
  const seenNodes = new Set<Element>()
  const usedIds = new Set<string>()
  const labelMap = buildLabelForMap(document)

  const assignId = (node: HTMLElement, preferred?: string): string => {
    const existing = controlIds.assigned.get(node)
    if (existing && !usedIds.has(existing)) {
      usedIds.add(existing)
      return existing
    }
    const base = preferred || `c${++controlIds.seq}`
    let unique = base
    if (usedIds.has(unique)) {
      let suffix = 2
      while (usedIds.has(`${base}~${suffix}`))
        suffix += 1
      unique = `${base}~${suffix}`
    }
    usedIds.add(unique)
    controlIds.assigned.set(node, unique)
    return unique
  }

  for (const root of roots) {
    if (controls.length >= MAX_DOM_CONTROLS)
      break
    const primary: HTMLElement[] = []
    const inTableBody: HTMLElement[] = []
    for (const node of root.querySelectorAll(DOM_CONTROL_SELECTOR)) {
      if (seenNodes.has(node) || !isVisibleControl(node))
        continue
      seenNodes.add(node)
      if (node.closest('tbody'))
        inTableBody.push(node)
      else
        primary.push(node)
    }
    for (const node of [...primary, ...inTableBody]) {
      if (controls.length >= MAX_DOM_CONTROLS)
        break
      const tag = node.tagName.toLowerCase()
      const role = node.getAttribute('role')
      const disabled = isDisabledControl(node)
      const label = controlText(node, labelMap)
      const inputType = tag === 'input' ? ((node as HTMLInputElement).type || 'text').toLowerCase() : undefined
      const isCheckInput = tag === 'input' && (inputType === 'checkbox' || inputType === 'radio')
      const isFillable = (tag === 'input' && !isCheckInput) || tag === 'textarea' || tag === 'select' || node.isContentEditable

      if (isFillable) {
        const name = node.getAttribute('name') || undefined
        const placeholder = 'placeholder' in node ? ((node as HTMLInputElement).placeholder?.trim() || undefined) : undefined
        if (!label && !name && !placeholder)
          continue
        const id = assignId(node, node.id || name)
        controlRefs.set(id, new WeakRef(node))
        const rawValue = node.isContentEditable
          ? (node.textContent ?? '').trim()
          : (node as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement).value
        controls.push({
          id,
          kind: tag === 'textarea' ? 'textarea' : tag === 'select' ? 'select' : 'input',
          ...(label ? { label } : {}),
          ...(name ? { name } : {}),
          ...(placeholder ? { placeholder } : {}),
          ...(inputType ? { inputType } : {}),
          ...(inputType !== 'password' && rawValue ? { value: rawValue.slice(0, 120) } : {}),
          ...(disabled ? { disabled: true } : {}),
        })
        continue
      }

      if (!label && !isCheckInput)
        continue
      const kind: AgentDomControl['kind'] = role === 'tab'
        ? 'tab'
        : role === 'switch'
          ? 'switch'
          : role === 'checkbox' || inputType === 'checkbox'
            ? 'checkbox'
            : role === 'radio' || inputType === 'radio'
              ? 'radio'
              : role === 'combobox'
                ? 'combobox'
                : role === 'option'
                  ? 'option'
                  : role === 'menuitem'
                    ? 'menuitem'
                    : tag === 'a'
                      ? 'link'
                      : 'button'
      const id = assignId(node, node.id || node.getAttribute('name') || undefined)
      controlRefs.set(id, new WeakRef(node))
      const active = node.getAttribute('aria-selected') === 'true' || node.getAttribute('aria-current') === 'page' || node.getAttribute('data-state') === 'active'
      const checked = kind === 'checkbox' || kind === 'radio'
        ? (isCheckInput ? (node as HTMLInputElement).checked : node.getAttribute('aria-checked') === 'true')
        : kind === 'switch'
          ? node.getAttribute('aria-checked') === 'true'
          : undefined
      const expanded = kind === 'combobox' || node.hasAttribute('aria-expanded')
        ? node.getAttribute('aria-expanded') === 'true'
        : undefined
      const selected = kind === 'option'
        ? node.getAttribute('aria-selected') === 'true' || node.getAttribute('data-state') === 'checked'
        : undefined
      const risk = classifyControlRisk(node, label)
      const context = (kind === 'button' || kind === 'link' || kind === 'switch' || kind === 'checkbox')
        ? rowContextText(node)
        : undefined
      controls.push({
        id,
        kind,
        ...(label ? { label } : {}),
        ...(context ? { context } : {}),
        ...(active ? { active: true } : {}),
        ...(checked !== undefined ? { checked } : {}),
        ...(expanded !== undefined ? { expanded } : {}),
        ...(selected !== undefined ? { selected } : {}),
        ...(disabled ? { disabled: true } : {}),
        ...(risk !== 'safe' ? { write: true, risk } : {}),
      })
    }
  }
  return controls
}

function collectClickableItems(roots: Element[]): HTMLElement[] {
  const items: HTMLElement[] = []
  const seenNodes = new Set<Element>()
  for (const root of roots) {
    for (const el of root.querySelectorAll(DOM_CLICKABLE_SELECTOR)) {
      if (seenNodes.has(el))
        continue
      seenNodes.add(el)
      if (isVisibleControl(el) && !isDisabledControl(el))
        items.push(el)
    }
  }
  return items
}

function findDomClickable(wantedLabel: string, wantedId: string, controlRefs: Map<string, WeakRef<HTMLElement>>): HTMLElement | undefined {
  if (!hasDom())
    return undefined
  const roots = activeWorkspaceRoots()
  if (wantedId) {
    const cached = controlRefs.get(wantedId)?.deref()
    if (cached && cached.isConnected && roots.some(root => root.contains(cached)) && isVisibleControl(cached) && !isDisabledControl(cached))
      return cached
    const items = collectClickableItems(roots)
    return items.find(el => el.id === wantedId)
  }
  const target = wantedLabel.trim().toLowerCase()
  if (!target)
    return undefined
  const items = collectClickableItems(roots)
  return items.find(el => controlText(el).toLowerCase() === target)
    ?? items.find(el => controlText(el).toLowerCase().includes(target))
}

function findDomFillable(field: string, controlRefs: Map<string, WeakRef<HTMLElement>>): HTMLElement | undefined {
  if (!hasDom())
    return undefined
  const trimmed = field.trim()
  if (!trimmed)
    return undefined
  const roots = activeWorkspaceRoots()
  const cached = controlRefs.get(trimmed)?.deref()
  if (cached && cached.isConnected && roots.some(root => root.contains(cached)) && isVisibleControl(cached) && !isDisabledControl(cached) && cached.matches(DOM_FILLABLE_SELECTOR))
    return cached
  const target = trimmed.toLowerCase()
  const items: HTMLElement[] = []
  const seenNodes = new Set<Element>()
  for (const root of roots) {
    for (const el of root.querySelectorAll(DOM_FILLABLE_SELECTOR)) {
      if (seenNodes.has(el))
        continue
      seenNodes.add(el)
      if (isVisibleControl(el) && !isDisabledControl(el))
        items.push(el)
    }
  }
  return items.find(el => (el.getAttribute('name') ?? '').toLowerCase() === target)
    ?? items.find(el => controlText(el).toLowerCase() === target)
    ?? items.find(el => ('placeholder' in el ? ((el as HTMLInputElement).placeholder ?? '').toLowerCase() === target : false))
    ?? items.find(el => el.id.toLowerCase() === target)
    ?? items.find(el => controlText(el).toLowerCase().includes(target))
}

function setNativeControlValue(el: HTMLElement, value: string): void {
  if (el.isContentEditable) {
    el.textContent = value
    el.dispatchEvent(new Event('input', { bubbles: true }))
    el.dispatchEvent(new Event('change', { bubbles: true }))
    return
  }
  if (el instanceof HTMLSelectElement) {
    let resolved = value
    const hasValue = [...el.options].some(opt => opt.value === value)
    if (!hasValue) {
      const lower = value.trim().toLowerCase()
      const byLabel = [...el.options].find(opt => (opt.textContent ?? '').trim().toLowerCase() === lower)
      if (byLabel)
        resolved = byLabel.value
    }
    const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set
    if (setter)
      setter.call(el, resolved)
    else
      el.value = resolved
    el.dispatchEvent(new Event('input', { bubbles: true }))
    el.dispatchEvent(new Event('change', { bubbles: true }))
    return
  }
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set
  if (setter)
    setter.call(el, value)
  else
    (el as HTMLInputElement | HTMLTextAreaElement).value = value
  el.dispatchEvent(new Event('input', { bubbles: true }))
  el.dispatchEvent(new Event('change', { bubbles: true }))
}

function extractPageSummary(): string {
  if (!hasDom())
    return ''
  const root = activeWorkspaceRoot()
  if (!root)
    return ''
  const lines: string[] = []
  let total = 0
  const skipTags = new Set(['SCRIPT', 'STYLE', 'SVG', 'NOSCRIPT', 'TEMPLATE'])
  const walk = (node: Node): void => {
    if (total >= MAX_PAGE_TEXT)
      return
    if (node.nodeType === 3) {
      const text = (node.textContent ?? '').replace(WHITESPACE_RE, ' ').trim()
      if (!text || lines.at(-1) === text)
        return
      lines.push(text)
      total += text.length + 1
      return
    }
    if (!(node instanceof HTMLElement))
      return
    if (skipTags.has(node.tagName) || node.matches(AGENT_SURFACE_SELECTOR) || node.getAttribute('aria-hidden') === 'true' || node.hasAttribute('hidden'))
      return
    for (const child of node.childNodes)
      walk(child)
  }
  walk(root)
  const joined = lines.join('\n')
  return joined.length > MAX_PAGE_TEXT ? `${joined.slice(0, MAX_PAGE_TEXT)}…` : joined
}

function flashDomControl(label: string): boolean {
  if (!hasDom())
    return false
  const target = findDomClickable(label, '', new Map())
  if (!target)
    return false
  target.scrollIntoView?.({ block: 'nearest' })
  target.removeAttribute('data-agent-flash')
  void target.offsetWidth
  target.setAttribute('data-agent-flash', '')
  setTimeout(() => target.removeAttribute('data-agent-flash'), FLASH_MS)
  return true
}

function storage(): { getItem: (key: string) => string | null, setItem: (key: string, value: string) => void } | undefined {
  try {
    return (globalThis as { localStorage?: { getItem: (key: string) => string | null, setItem: (key: string, value: string) => void } }).localStorage
  }
  catch {
    return undefined
  }
}

/** The page state, short enough to send with every message. */
export function compactAgentState(value: unknown, depth = 0): unknown {
  if (typeof value === 'string')
    return value.length > MAX_TEXT ? `${value.slice(0, MAX_TEXT)}…` : value
  if (typeof value !== 'object' || value === null)
    return value
  if (depth >= MAX_DEPTH)
    return Array.isArray(value) ? `[${value.length} items]` : '{…}'
  if (Array.isArray(value)) {
    const items = value.slice(0, MAX_ITEMS).map(item => compactAgentState(item, depth + 1))
    return value.length > MAX_ITEMS ? [...items, `…${value.length - MAX_ITEMS} more`] : items
  }
  return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, compactAgentState(entry, depth + 1)]))
}

function sameValue(left: unknown, right: unknown): boolean {
  return left === right || JSON.stringify(left) === JSON.stringify(right)
}

function escapeSegment(key: string): string {
  return key.replace(TILDE_RE, '~0').replace(SLASH_RE, '~1')
}

/**
 * What the agent's write becomes once the reader's own edits are kept:
 * `base` is the value the agent saw, `current` the value now. A value the
 * reader changed since, or a field they are typing in, stays as it is and is
 * listed in `kept`; objects merge key by key so the rest still lands.
 */
function mergeAgentWrite(base: unknown, current: unknown, next: unknown, path: string, guarded: readonly string[], kept: string[]): unknown {
  const changed = !sameValue(base, current)
  const now = record(current)
  const wanted = record(next)
  if (now && wanted && (changed || guarded.some(entry => entry.startsWith(`${path}/`)))) {
    const merged: Record<string, unknown> = { ...now }
    for (const [key, value] of Object.entries(wanted))
      merged[key] = mergeAgentWrite(record(base)?.[key], now[key], value, `${path}/${escapeSegment(key)}`, guarded, kept)
    return merged
  }
  if ((changed || guarded.includes(path)) && !sameValue(current, next)) {
    kept.push(path)
    return current
  }
  return next
}

/** `state` with `value` at `path`, copying only the containers on the way. */
function writePath(state: unknown, path: string, value: unknown): unknown {
  const [head, ...rest] = path.split('/').slice(1)
  if (head === undefined)
    return value
  const key = head.replace(ESCAPED_SLASH_RE, '/').replace(ESCAPED_TILDE_RE, '~')
  const inner = rest.length ? `/${rest.join('/')}` : ''
  if (Array.isArray(state)) {
    const copy = state.slice()
    copy[Number(key)] = writePath(state[Number(key)], inner, value)
    return copy
  }
  const base = record(state) ?? {}
  return { ...base, [key]: writePath(base[key], inner, value) }
}

function readPath(state: unknown, path: string): unknown {
  let current: unknown = state
  for (const segment of path.split('/').slice(1)) {
    const key = segment.replace(ESCAPED_SLASH_RE, '/').replace(ESCAPED_TILDE_RE, '~')
    if (Array.isArray(current))
      current = current[Number(key)]
    else current = record(current)?.[key]
    if (current === undefined)
      return undefined
  }
  return current
}

/**
 * The elements of a Spec the agent can use: those bound to state or with
 * events, named by their key, labelled from their title or label.
 */
export function describeAgentElements(spec: AgentPageSpec, translate?: AgentBridgeOptions['translate'], safeActions: readonly string[] = AGENT_SAFE_ACTIONS): AgentUiElement[] {
  const text = (value: unknown): string | undefined => {
    if (typeof value === 'string')
      return value
    const key = record(value)?.$t
    return typeof key === 'string' ? (translate ? translate(key, key) : key) : undefined
  }
  const elements: AgentUiElement[] = []
  for (const [id, element] of Object.entries(spec.elements)) {
    const props = element.props ?? {}
    const bind: Record<string, string> = {}
    for (const [name, value] of Object.entries(props)) {
      const path = record(value)?.$bindState
      if (typeof path === 'string')
        bind[name] = path
    }
    if (typeof props.valuesPath === 'string' && props.valuesPath.startsWith('/'))
      bind.valuesPath = props.valuesPath
    if (typeof props.statePath === 'string' && props.statePath.startsWith('/')) {
      bind.statePath = props.statePath
      if (Array.isArray(props.filterFields) && props.filterFields.length)
        bind.filters = `${props.statePath}/filters`
      if (Array.isArray(props.views) && props.views.length)
        bind.view = `${props.statePath}/view`
      if (element.type === 'ListPage') {
        if (props.search !== false)
          bind.keyword = `${props.statePath}/keyword`
        bind.page = `${props.statePath}/page`
        bind.row = `${props.statePath}/row`
        if (props.selectable || (Array.isArray(props.bulkActions) && props.bulkActions.length))
          bind.selectedKeys = `${props.statePath}/selectedKeys`
      }
    }
    const all = Object.keys(element.on ?? {})
    const light = (event: string): boolean => {
      const actions = eventActions(spec, id, event)
      return Boolean(actions && !actions.confirm && actions.names.every(name => safeActions.includes(name)))
    }
    const events = all.filter(light)
    const writes = all.filter(event => !light(event))
    const href = typeof props.href === 'string' ? props.href : undefined
    if (!Object.keys(bind).length && !all.length && !href)
      continue
    const label = LABEL_PROPS.map(name => text(props[name])).find(Boolean)
    const info: Record<string, unknown> = {}
    if (href)
      info.href = href
    if (typeof props.resource === 'string')
      info.resource = props.resource
    if (Array.isArray(props.columns)) {
      info.columns = props.columns.flatMap((column) => {
        const entry = record(column)
        const field = entry?.field ?? entry?.key
        return typeof field === 'string' ? [{ field, label: text(entry?.label ?? entry?.title) }] : []
      })
    }
    const fields = record(props.schema)?.fields
    if (Array.isArray(fields)) {
      info.fields = fields.flatMap((field) => {
        const entry = record(field)
        return typeof entry?.field === 'string' ? [{ field: entry.field, label: text(entry.label), widget: entry.widget }] : []
      })
    }
    if (Array.isArray(props.filterFields) && props.filterFields.length) {
      info.filterFields = props.filterFields.flatMap((field) => {
        const entry = record(field)
        if (typeof entry?.field !== 'string')
          return []
        const source = record(entry.source)
        const options = Array.isArray(entry.options)
          ? entry.options.flatMap((option) => {
              const item = record(option)
              return item && 'value' in item ? [{ value: item.value, label: text(item.label) ?? String(item.value) }] : []
            })
          : undefined
        return [{
          field: entry.field,
          ...(text(entry.label) ? { label: text(entry.label) } : {}),
          ...(typeof entry.widget === 'string' ? { widget: entry.widget } : {}),
          ...(typeof source?.resource === 'string' ? { resource: source.resource } : {}),
          ...(typeof source?.dictionary === 'string' ? { dictionary: source.dictionary } : {}),
          ...(options?.length ? { options } : {}),
        }]
      })
    }
    if (Array.isArray(props.views) && props.views.length) {
      info.views = props.views.flatMap((view) => {
        const entry = record(view)
        return typeof entry?.name === 'string' ? [{ name: entry.name, ...(text(entry.label) ? { label: text(entry.label) } : {}) }] : []
      })
    }
    if (element.type === 'ListPage' && props.search !== false) {
      const searchObj = record(props.search)
      info.searchField = typeof searchObj?.field === 'string' ? searchObj.field : 'keyword'
    }
    elements.push({
      id,
      type: element.type,
      ...(label ? { label } : {}),
      ...(Object.keys(bind).length ? { bind } : {}),
      ...(events.length ? { events } : {}),
      ...(writes.length ? { writes } : {}),
      ...(Object.keys(info).length ? { info } : {}),
    })
  }
  return elements
}

/** The actions an element's event runs, by name. */
function eventActions(spec: AgentPageSpec, element: string, event: string): { names: string[], confirm: boolean } | undefined {
  const binding = spec.elements[element]?.on?.[event]
  if (!binding)
    return undefined
  const result = { names: [] as string[], confirm: false }
  const seen = new Set<object>()
  const visit = (value: unknown, depth = 0): void => {
    const entry = record(value)
    if (!entry || seen.has(entry) || depth > 64) {
      result.names.push('')
      return
    }
    seen.add(entry)
    result.names.push(String(entry.action ?? ''))
    result.confirm ||= entry.confirm !== undefined
    for (const name of ['onSuccess', 'onError']) {
      const branch = record(entry[name])
      if (branch && 'action' in branch)
        visit(branch, depth + 1)
    }
    seen.delete(entry)
  }
  for (const entry of Array.isArray(binding) ? binding : [binding]) visit(entry)
  return result
}

/** The bridge between pages and the agent: pages register what they show, and it answers the UI snapshot and the client tools the agent acts through. */
export function createAgentBridge(options: AgentBridgeOptions = {}): AgentBridge {
  const listeners = new Set<() => void>()
  const pages: AgentPageHandle[] = []
  const referenceListeners = new Set<(items: AgentChatContextItem[]) => void>()
  let pendingReferences: AgentChatContextItem[] = []
  const navigations: AgentNavigation[] = []
  const stateReaders = new Map<string, Array<() => Record<string, unknown> | undefined>>()
  const controlRefs = new Map<string, WeakRef<HTMLElement>>()
  const controlIds: ControlIdRegistry = { assigned: new WeakMap(), seq: 0 }
  const safe = new Set(options.safeActions ?? AGENT_SAFE_ACTIONS)
  const translator = (): AgentBridgeOptions['translate'] => pages.at(-1)?.translate ?? options.translate
  // Read on first use: storage may be blocked, and nothing needs the mode until a reply or the switch does.
  let mode: AgentApprovalMode | undefined
  const currentMode = (): AgentApprovalMode => {
    if (mode)
      return mode
    let stored: string | null | undefined
    try {
      stored = options.storageKey ? storage()?.getItem(options.storageKey) : null
    }
    catch {}
    mode = stored === 'auto' || stored === 'ask' ? stored : options.approvalMode ?? 'ask'
    return mode
  }

  const notify = (): void => {
    for (const listener of listeners)
      listener()
  }
  // The page mounted last is the one in front: Admin swaps one route page for the next.
  const page = (): AgentPageHandle | undefined => pages.at(-1)
  const navigation = (): AgentNavigation | undefined => navigations.at(-1) ?? options.navigation?.()

  const requirePage = (): AgentPageHandle => {
    const current = page()
    if (!current)
      throw new Error('No page is open that the agent can act on.')
    return current
  }
  // The page and state the last request showed the agent: tool calls answer
  // that snapshot, so they must not land on another page or undo what the
  // reader changed while the agent was thinking.
  let seen: { page?: AgentPageHandle, routePath?: string, state?: unknown } = {}
  const requireSeenPage = (): AgentPageHandle => {
    const current = requirePage()
    if (seen.page && seen.page !== current)
      throw new Error('The reader is on another page than the one in your UI snapshot. Call ui_snapshot before acting.')
    return current
  }
  const requireSeenRoute = (): void => {
    const currentRoute = navigation()?.current()?.path
    if (seen.routePath && currentRoute && seen.routePath !== currentRoute)
      throw new Error('The reader is on another page than the one in your UI snapshot. Call ui_snapshot before acting.')
  }
  /** The state paths of the field the reader is typing in, as forms and bound fields name it. */
  const editingPaths = (current: AgentPageHandle): string[] => {
    const name = current.focused?.()
    if (!name)
      return []
    return describeAgentElements(current.spec).flatMap(element => Object.entries(element.bind ?? {}).flatMap(([prop, bound]) =>
      (prop === 'statePath' || prop === 'valuesPath') ? [`${bound}/${escapeSegment(name)}`] : bound.endsWith(`/${escapeSegment(name)}`) ? [bound] : []))
  }
  const isLight = (actions: { names: string[], confirm: boolean }): boolean => !actions.confirm && actions.names.every(name => safe.has(name))
  const writable = (current: AgentPageHandle, path: string): boolean =>
    describeAgentElements(current.spec).some(element => Object.values(element.bind ?? {}).some(bound => path === bound || path.startsWith(`${bound}/`)))

  const mergedState = (base: unknown): unknown => {
    const compacted = compactAgentState(base)
    if (!stateReaders.size)
      return compacted
    const extra: Record<string, unknown> = {}
    for (const [key, readers] of stateReaders) {
      const reader = readers.at(-1)
      const value = reader?.()
      if (value && Object.keys(value).length)
        extra[key] = compactAgentState(value)
    }
    if (!Object.keys(extra).length)
      return compacted
    const root = record(compacted)
    return root ? { ...root, ...extra } : { value: compacted, ...extra }
  }

  const buildPageSnapshot = (route?: AgentUiRoute): AgentUiPage | undefined => {
    const current = page()
    seen = { page: current, routePath: route?.path, state: current?.getState() }
    const controls = hasDom() ? discoverDomControls(activeWorkspaceRoots(), controlRefs, controlIds) : []
    if (current) {
      const elements = describeAgentElements(current.spec, translator(), [...safe])
      return {
        id: current.id,
        ...(current.title ? { title: current.title } : {}),
        elements,
        ...(controls.length ? { controls } : {}),
        state: mergedState(current.getState()),
      }
    }
    if (!hasDom())
      return undefined
    const extra = mergedState({})
    const hasExtra = Boolean(record(extra) && Object.keys(record(extra)!).length)
    if (!controls.length && !hasExtra)
      return undefined
    return {
      id: route?.path ?? 'page',
      ...(route?.title ? { title: route.title } : {}),
      elements: [],
      ...(controls.length ? { controls } : {}),
      state: extra,
    }
  }

  const currentUiResult = (): { route?: AgentUiRoute, page?: AgentUiPage } => {
    const route = navigation()?.current()
    const currentPage = buildPageSnapshot(route)
    return {
      ...(route ? { route } : {}),
      ...(currentPage ? { page: currentPage } : {}),
    }
  }

  const tools: Record<string, AgentClientTool> = {
    ui_navigate: {
      description: 'Open a page of the app by its path, one of `routes` in the UI snapshot, so the reader can view or filter it on screen. Returns the opened page UI snapshot (elements, controls and state) so you can act on it immediately. Do not navigate just to run a backend API mutation or direct chat query.',
      inputSchema: { type: 'object', properties: { path: { type: 'string', description: 'The path, e.g. /orders' } }, required: ['path'], additionalProperties: false },
      async execute(input) {
        const path = String(record(input)?.path ?? '')
        const nav = navigation()
        if (!path.startsWith('/') || !nav)
          throw new Error(`Cannot open ${path || 'that page'}.`)
        const before = page()
        const from = nav.current()?.path
        nav.navigate(path)
        // The reply goes on with the next snapshot, so wait until the route is
        // the new one and its page has replaced the old (or a short timeout).
        // A route without a Spec page registers none, so once the route has
        // changed only a short while is given for a page to appear.
        const target = path.split(PATH_TAIL_RE)[0]
        let arrived: number | undefined
        for (let waited = 0; waited < NAVIGATE_WAIT; waited += NAVIGATE_STEP) {
          const fresh = page()
          if (fresh && fresh !== before)
            break
          if (arrived === undefined && navigation()?.current()?.path === target)
            arrived = waited
          if (arrived !== undefined && waited - arrived >= NAVIGATE_SETTLE)
            break
          await new Promise(resolve => setTimeout(resolve, NAVIGATE_STEP))
        }
        const opened = page()
        // Still where it was: the move was held, e.g. by an unsaved-changes prompt.
        if (opened === before && from !== target && navigation()?.current()?.path === from)
          throw new Error(`${path} did not open. The page may be asking the reader whether to leave unsaved changes; wait for them.`)
        return {
          opened: path,
          ...(opened && opened !== before && opened.title ? { title: opened.title } : {}),
          ...currentUiResult(),
        }
      },
    },
    ui_set_state: {
      description: 'Set a value the page binds, primarily for list filters, search, tabs, pagination, selection, or explicitly requested form pre-filling. `path` must be a `bind` path of an element in the UI snapshot, or below one; prefer the narrowest path, e.g. /draft/title rather than /draft. Form values are only filled in: the reader reviews and submits. Values the reader changed since the snapshot, and the field they are typing in, are kept and listed in `kept`.',
      inputSchema: { type: 'object', properties: { path: { type: 'string', description: 'A JSON Pointer state path, e.g. /filters/q' }, value: { description: 'The new value' } }, required: ['path', 'value'], additionalProperties: false },
      execute(input) {
        const current = requireSeenPage()
        const path = String(record(input)?.path ?? '')
        if (!writable(current, path))
          throw new Error(`${path} is not bound by any element on this page.`)
        const now = readPath(current.getState(), path)
        const base = seen.page === current ? readPath(seen.state, path) : now
        const kept: string[] = []
        const value = mergeAgentWrite(base, now, record(input)?.value, path, editingPaths(current), kept)
        if (!sameValue(value, now))
          current.setState(path, value)
        // The agent's own write is part of what it knows now; only this path moves.
        if (seen.page === current)
          seen = { ...seen, page: current, state: writePath(seen.state, path, readPath(current.getState(), path)) }
        return {
          set: path,
          value: readPath(current.getState(), path),
          ...(kept.length ? { kept, note: 'The reader changed or is editing these; their values were kept.' } : {}),
        }
      },
    },
    ui_highlight: {
      description: 'Point the reader at something on the page; it is marked for a few seconds and scrolled into view. Give `keys` to flag table rows by their keys (usually ids) from the page state, or `element` to flash a control of the UI snapshot, such as the button the reader should press next.',
      inputSchema: {
        type: 'object',
        properties: {
          keys: { type: 'array', items: { type: 'string', description: 'Row key (string or stringified id)' }, minItems: 1, description: 'Row keys' },
          element: { type: 'string', description: 'An element id or visible label from the UI snapshot' },
        },
        additionalProperties: false,
      },
      execute(input) {
        const current = page()
        if (current && seen.page && seen.page !== current)
          throw new Error('The reader is on another page than the one in your UI snapshot. Read the new snapshot before acting.')
        const element = record(input)?.element
        if (typeof element === 'string') {
          const label = current ? describeAgentElements(current.spec, translator()).find(entry => entry.id === element)?.label : undefined
          if (current && label && current.flash?.(label))
            return { highlighted: element }
          if (flashDomControl(label ?? element))
            return { highlighted: element }
          throw new Error(`${element} is not on screen to point at.`)
        }
        const keys = record(input)?.keys
        if (!Array.isArray(keys) || !keys.length)
          throw new Error('Nothing to highlight on this page.')
        const valid = keys.filter((key): key is string | number => typeof key === 'string' || typeof key === 'number')
        if (!valid.length)
          throw new Error('Nothing to highlight on this page.')
        if (current?.highlight) {
          current.highlight(valid)
          return { highlighted: valid }
        }
        if (hasDom()) {
          window.dispatchEvent(new CustomEvent('lumi:highlight', { detail: { keys: valid } }))
          return { highlighted: valid }
        }
        throw new Error('Nothing to highlight on this page.')
      },
    },
    ui_snapshot: {
      description: 'Read the current live page UI snapshot (route, elements, visible controls including open popovers/dialogs, and page state). Pass `includeText: true` to also extract compact visible text (e.g. KPIs or read-only details on custom JS pages), or `waitMs` (0-1000) to wait briefly for async data to settle.',
      inputSchema: {
        type: 'object',
        properties: {
          includeText: { type: 'boolean', description: 'Also extract compact visible text from the active page or dialog' },
          waitMs: { type: 'number', description: 'Optional brief wait (0-1000ms) for async UI/list updates before snapshotting' },
        },
        additionalProperties: false,
      },
      async execute(input) {
        const rawWait = Number(record(input)?.waitMs ?? 0)
        const waitMs = Number.isFinite(rawWait) ? Math.min(1000, Math.max(0, Math.round(rawWait))) : 0
        if (waitMs > 0)
          await new Promise(resolve => setTimeout(resolve, waitMs))
        const includeText = Boolean(record(input)?.includeText)
        return {
          ...currentUiResult(),
          ...(includeText ? { text: extractPageSummary() } : {}),
        }
      },
    },
    ui_trigger: {
      description: 'Fire a light event of an element in the UI snapshot, one of its `events`, as if the reader pressed it: switching a tab, refreshing a list, or opening a drawer when the reader explicitly asked to open/pre-fill a form. For row-level actions, pass `rowId` to select that row first. Events that change data are listed under `writes` and are refused here: do business writes with your backend tools instead of driving UI forms. When opening a drawer or changing the view, returns the updated UI snapshot.',
      inputSchema: {
        type: 'object',
        properties: {
          element: { type: 'string', description: 'The element id' },
          event: { type: 'string', description: 'One of its `events`' },
          rowId: { type: 'string', description: 'Optional row id (stringified) to set as the active row before firing a row action' },
        },
        required: ['element', 'event'],
        additionalProperties: false,
      },
      async execute(input) {
        const current = requireSeenPage()
        const element = String(record(input)?.element ?? '')
        const event = String(record(input)?.event ?? '')
        const actions = eventActions(current.spec, element, event)
        if (!actions)
          throw new Error(`${element} has no ${event} event on this page.`)
        if (!isLight(actions))
          throw new Error(`${event} on ${element} changes data. The front end only fills and points; use a backend tool, or ask the reader to press it.`)
        const rawRowId = record(input)?.rowId
        if (rawRowId !== undefined && rawRowId !== null && String(rawRowId) !== '') {
          const wanted = String(rawRowId)
          const elements = describeAgentElements(current.spec, translator(), [...safe])
          const listEl = elements.find(el => el.id === element && (el.bind?.row || el.bind?.activeRow))
            ?? elements.find(el => el.bind?.row || el.bind?.activeRow)
          const rowPath = listEl?.bind?.activeRow ?? listEl?.bind?.row
          if (rowPath) {
            const liveState = record(current.getState())
            const liveSummary = record(stateReaders.get('listSummary')?.at(-1)?.())
            const summary = liveSummary ?? record(liveState?.listSummary)
            const stateList = listEl?.bind?.statePath ? record(readPath(liveState, listEl.bind.statePath)) : undefined
            const listObj = stateList ?? record(liveState?.list)
            const rowKey = typeof stateList?.rowKey === 'string'
              ? stateList.rowKey
              : typeof summary?.rowKey === 'string'
                ? summary.rowKey
                : typeof listObj?.rowKey === 'string'
                  ? listObj.rowKey
                  : 'id'
            const rows = (Array.isArray(stateList?.rows)
              ? stateList.rows
              : Array.isArray(summary?.rows)
                ? summary.rows
                : Array.isArray(listObj?.rows)
                  ? listObj.rows
                  : []) as unknown[]
            const matched = rows.find((item) => {
              const r = record(item)
              return r && String(r[rowKey] ?? r.id ?? '') === wanted
            })
            const fallbackId = DIGITS_ONLY_RE.test(wanted) ? Number(wanted) : wanted
            current.setState(rowPath, matched ?? { [rowKey]: fallbackId })
          }
        }
        const before = page()
        const beforeDialogs = visibleDialogs().length
        const beforePopovers = visiblePopovers().length
        await current.trigger(element, event)
        const opensView = actions.names.some(name => name === 'openDrawer' || name === 'closeDrawer' || name === 'navigate')
        if (opensView) {
          let changedAt: number | undefined
          for (let waited = 0; waited < NAVIGATE_WAIT; waited += NAVIGATE_STEP) {
            if (page() !== before)
              break
            if (changedAt === undefined && (visibleDialogs().length !== beforeDialogs || visiblePopovers().length !== beforePopovers))
              changedAt = waited
            if (changedAt !== undefined && waited - changedAt >= NAVIGATE_SETTLE)
              break
            await new Promise(resolve => setTimeout(resolve, NAVIGATE_STEP))
          }
        }
        const changed = page() !== before || visibleDialogs().length !== beforeDialogs || visiblePopovers().length !== beforePopovers
        if (!changed && seen.page === current)
          seen = { ...seen, state: current.getState() }
        return {
          fired: event,
          element,
          ...(changed ? currentUiResult() : {}),
        }
      },
    },
    ui_click: {
      description: 'Click a visible button, tab, switch, checkbox, radio, combobox, option, menuitem or link on the current page, open dialog or open popover (from `page.controls`) by its `id` (preferred when multiple controls share a label) or `label`. Use only for UI browsing, filtering, custom-page interaction, or when the reader explicitly asks to open/interact with a UI control — never click through edit drawers or modals to mutate data when backend write APIs exist. Destructive or data-mutating buttons ask for approval in ask mode.',
      inputSchema: {
        type: 'object',
        properties: {
          label: { type: 'string', description: 'Visible label or aria-label of the control' },
          id: { type: 'string', description: 'Control id from page.controls (preferred for exact targeting)' },
        },
        additionalProperties: false,
      },
      approval(input) {
        if (!hasDom())
          return undefined
        const label = String(record(input)?.label ?? '')
        const id = String(record(input)?.id ?? '')
        const target = findDomClickable(label, id, controlRefs)
        if (!target)
          return undefined
        const text = controlText(target) || label || id
        const risk = classifyControlRisk(target, text)
        if (risk === 'safe')
          return undefined
        return {
          title: `Click "${text}"`,
          tone: risk === 'danger' ? 'danger' : 'warning',
        }
      },
      async execute(input) {
        if (!hasDom())
          throw new Error('DOM interaction is not available in this environment.')
        requireSeenRoute()
        const label = String(record(input)?.label ?? '')
        const id = String(record(input)?.id ?? '')
        const target = findDomClickable(label, id, controlRefs)
        if (!target)
          throw new Error(`Could not find a visible clickable control matching "${id || label}".`)
        const clickedLabel = controlText(target) || label || id
        const before = page()
        const beforeRoute = navigation()?.current()?.path
        const beforeDialogs = visibleDialogs().length
        const beforePopovers = visiblePopovers().length
        target.click()
        await new Promise(resolve => setTimeout(resolve, 150))
        const routeChanged = Boolean(beforeRoute && navigation()?.current()?.path !== beforeRoute)
        const overlayChanged = visibleDialogs().length !== beforeDialogs || visiblePopovers().length !== beforePopovers
        if ((routeChanged || overlayChanged) && page() === before) {
          let settledAt: number | undefined
          for (let waited = 150; waited < NAVIGATE_WAIT; waited += NAVIGATE_STEP) {
            if (page() !== before)
              break
            if (settledAt === undefined && (navigation()?.current()?.path !== beforeRoute || visibleDialogs().length !== beforeDialogs || visiblePopovers().length !== beforePopovers))
              settledAt = waited
            if (settledAt !== undefined && waited - settledAt >= NAVIGATE_SETTLE)
              break
            await new Promise(resolve => setTimeout(resolve, NAVIGATE_STEP))
          }
        }
        return { clicked: clickedLabel, ...currentUiResult() }
      },
    },
    ui_fill: {
      description: 'Fill a visible input, search box, textarea, contenteditable or native select field on the current page or open dialog by its `id`, `name`, `label` or `placeholder` from `page.controls`. Use for visible search/filter inputs or when the reader explicitly asks to pre-fill a form — never fill and submit drawers/modals for routine data mutations when backend write APIs exist. Pass `submit: true` to press Enter after filling (useful for search boxes). Leaves the field the reader is currently typing in untouched.',
      inputSchema: {
        type: 'object',
        properties: {
          field: { type: 'string', description: 'Control id, name, label or placeholder from page.controls' },
          value: { type: 'string', description: 'Text or option value/label to enter' },
          submit: { type: 'boolean', description: 'Optional: dispatch Enter key after filling (e.g. search inputs)' },
        },
        required: ['field', 'value'],
        additionalProperties: false,
      },
      execute(input) {
        if (!hasDom())
          throw new Error('DOM interaction is not available in this environment.')
        requireSeenRoute()
        const field = String(record(input)?.field ?? '')
        const value = String(record(input)?.value ?? '')
        const submit = Boolean(record(input)?.submit)
        const target = findDomFillable(field, controlRefs)
        if (!target)
          throw new Error(`Could not find a visible input matching "${field}".`)
        if (document.activeElement === target)
          return { field, kept: true, note: 'The reader is currently editing this field.' }
        setNativeControlValue(target, value)
        if (submit) {
          target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true }))
          target.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', code: 'Enter', bubbles: true }))
        }
        const masked = target instanceof HTMLInputElement && target.type === 'password'
        return { filled: target.getAttribute('name') || controlText(target) || field, value: masked ? '***' : value }
      },
    },
  }

  return {
    getApprovalMode: currentMode,
    setApprovalMode(next) {
      if (next === currentMode())
        return
      mode = next
      if (options.storageKey) {
        try {
          storage()?.setItem(options.storageKey, next)
        }
        catch {}
      }
      notify()
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    registerPage(handle) {
      pages.push(handle)
      notify()
      return () => {
        const index = pages.indexOf(handle)
        if (index !== -1)
          pages.splice(index, 1)
        notify()
      }
    },
    reference(items) {
      if (!items.length)
        return
      if (!referenceListeners.size) {
        pendingReferences = [...pendingReferences, ...items]
        return
      }
      for (const listener of referenceListeners)
        listener(items)
    },
    onReference(listener) {
      referenceListeners.add(listener)
      if (pendingReferences.length) {
        const items = pendingReferences
        pendingReferences = []
        listener(items)
      }
      return () => referenceListeners.delete(listener)
    },
    registerNavigation(handle) {
      navigations.push(handle)
      return () => {
        const index = navigations.indexOf(handle)
        if (index !== -1)
          navigations.splice(index, 1)
      }
    },
    registerState(key, reader) {
      const stack = stateReaders.get(key) ?? []
      stack.push(reader)
      stateReaders.set(key, stack)
      return () => {
        const list = stateReaders.get(key)
        if (!list)
          return
        const index = list.lastIndexOf(reader)
        if (index !== -1)
          list.splice(index, 1)
        if (!list.length)
          stateReaders.delete(key)
      }
    },
    snapshot() {
      const nav = navigation()
      const route = nav?.current()
      const routes = nav?.routes()
      const workspace = nav?.workspace?.()
      const currentPage = buildPageSnapshot(route)
      return {
        ...(route ? { route } : {}),
        ...(routes?.length ? { routes } : {}),
        ...(workspace ? { workspace } : {}),
        ...(currentPage ? { page: currentPage } : {}),
        approvalMode: currentMode(),
      }
    },
    tools: () => tools,
    toolDefinitions: () => Object.entries(tools).map(([name, tool]) => ({ name, description: tool.description, inputSchema: tool.inputSchema })),
  }
}
