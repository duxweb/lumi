import type { AgentDomControl } from '../core/agent/bridge.js'
import type { AgentControlHost } from '../core/agent/host.js'
import { DANGER_CLICK_RE, FILTER_RESET_RE, WRITE_CLICK_RE } from '../core/providers/messages.js'

const MAX_DOM_CONTROLS = 80
const MAX_PAGE_TEXT = 2400
const AGENT_SURFACE_SELECTOR = '[data-agent-surface], [data-slot="chat-thread"], [data-slot="prompt-input"]'
const DOM_CLICKABLE_SELECTOR = 'button, [role="tab"], [role="switch"], [role="checkbox"], [role="radio"], [role="combobox"], [role="option"], [role="menuitem"], a[href], input[type="checkbox"], input[type="radio"]'
const DOM_FILLABLE_SELECTOR = 'input:not([type="hidden"]):not([type="file"]):not([type="checkbox"]):not([type="radio"]), textarea, select, [contenteditable="true"]'
const DOM_CONTROL_SELECTOR = `${DOM_CLICKABLE_SELECTOR}, ${DOM_FILLABLE_SELECTOR}`
const POPOVER_SELECTOR = '[role="listbox"], [role="menu"], [data-radix-popper-content-wrapper], [data-slot="popover-content"], [data-slot="select-content"], [data-slot="dropdown-menu-content"]'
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
  flashAgentElement(target)
  return true
}

const flashTimers = new WeakMap<HTMLElement, ReturnType<typeof setTimeout>>()

export function flashAgentElement(target: HTMLElement): void {
  clearTimeout(flashTimers.get(target))
  target.scrollIntoView?.({ block: 'nearest' })
  target.removeAttribute('data-agent-flash')
  void target.offsetWidth
  target.setAttribute('data-agent-flash', '')
  flashTimers.set(target, setTimeout(() => {
    flashTimers.delete(target)
    target.removeAttribute('data-agent-flash')
  }, FLASH_MS))
}

/** Keep control references private to the bridge that discovered them. */
export function browserAgentControls(): AgentControlHost | undefined {
  if (!hasDom())
    return undefined
  const controlRefs = new Map<string, WeakRef<HTMLElement>>()
  const controlIds: ControlIdRegistry = { assigned: new WeakMap(), seq: 0 }
  return {
    controls: () => discoverDomControls(activeWorkspaceRoots(), controlRefs, controlIds),
    overlays: () => `${visibleDialogs().length}:${visiblePopovers().length}`,
    summary: extractPageSummary,
    flash: flashDomControl,
    highlight: keys => window.dispatchEvent(new CustomEvent('lumi:highlight', { detail: { keys } })),
    approval(label, id) {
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
    click(label, id) {
      const target = findDomClickable(label, id, controlRefs)
      if (!target)
        throw new Error(`Could not find a visible clickable control matching "${id || label}".`)
      const clickedLabel = controlText(target) || label || id
      target.click()
      return clickedLabel
    },
    fill(field, value, submit) {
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
  }
}
