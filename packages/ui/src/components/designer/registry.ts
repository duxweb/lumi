import type { ReactNode } from 'react'
import { createContext, useContext, useEffect, useRef } from 'react'

/** Minimal contract every node managed by `LumiDesigner` satisfies. */
export interface DesignerNode {
  id: string
  type: string
  [key: string]: unknown
}

/** Palette section grouping related component types. */
export interface DesignerGroupDef {
  id: string
  label: string
  order?: number
}

/** Viewport preset offered in the canvas header (desktop, tablet, mobile, etc.). */
export interface DesignerDeviceDef {
  value: string
  label: string
  icon?: string
  /** CSS max-width applied to the canvas paper when this device is active. */
  width?: string
  /** Grid column count inside the canvas paper when this device is active. */
  columns?: number
}

export interface DesignerRenderContext<TNode extends DesignerNode = DesignerNode> {
  node: TNode
  index: number
  selected: boolean
  dragging: boolean
  device: string
  designer: DesignerContextValue<TNode>
}

export interface DesignerInspectorContext<TNode extends DesignerNode = DesignerNode> {
  node: TNode | null
  nodes: readonly TNode[]
  device: string
  mode: 'design' | 'preview'
  update: (patch: Partial<TNode> | ((current: TNode) => TNode)) => void
  designer: DesignerContextValue<TNode>
}

export interface DesignerToolContext<TNode extends DesignerNode = DesignerNode> {
  node: TNode | null
  index: number
  device: string
  mode: 'design' | 'preview'
  designer: DesignerContextValue<TNode>
}

/** Component/block definition registered in the palette and rendered on the canvas. */
export interface DesignerItemDef<TNode extends DesignerNode = DesignerNode> {
  type: string
  label: string
  group?: string
  icon?: string | ReactNode
  keywords?: readonly string[]
  order?: number
  create: (context: { nodes: readonly TNode[] }) => TNode
  renderCanvas: (context: DesignerRenderContext<TNode>) => ReactNode
  renderOverlay?: (node: TNode) => ReactNode
  /** Grid span in the canvas: `'full'`, `'half'`, or an explicit column span count. */
  getSpan?: (node: TNode, device: string) => 'full' | 'half' | number
  /** Default grid span used for the live drop placeholder when dragging from the palette. */
  defaultSpan?: 'full' | 'half' | number
  /** When true, forces a partial-width node to start on column 1 of a new row. */
  getRowStart?: (node: TNode, device: string) => boolean
  /** Optional node-owned inspector panel (rendered alongside global registered inspectors). */
  renderInspector?: (context: DesignerInspectorContext<TNode>) => ReactNode
}

/** Inspector section/tab registered globally via the registry or `useDesignerInspector`. */
export interface DesignerInspectorDef<TNode extends DesignerNode = DesignerNode> {
  id: string
  label: string
  order?: number
  match?: (node: TNode | null) => boolean
  render: (context: DesignerInspectorContext<TNode>) => ReactNode
}

export type DesignerToolSlot = 'canvas-header' | 'node-floating' | 'palette-header' | 'inspector-header'

/** Action or custom control registered into a designer toolbar or node floating bar. */
export interface DesignerToolDef<TNode extends DesignerNode = DesignerNode> {
  id: string
  slot: DesignerToolSlot
  order?: number
  icon?: string
  label?: string
  tone?: 'neutral' | 'danger'
  visible?: (context: DesignerToolContext<TNode>) => boolean
  onClick?: (context: DesignerToolContext<TNode>) => void
  render?: (context: DesignerToolContext<TNode>) => ReactNode
}

export interface DesignerEventMap<TNode extends DesignerNode = DesignerNode> {
  select: { id: string | null, node: TNode | null }
  add: { node: TNode, index: number, source: 'click' | 'drag' }
  move: { id: string, from: number, to: number }
  update: { id: string, node: TNode, prev: TNode }
  remove: { id: string, node: TNode }
  duplicate: { source: TNode, node: TNode, index: number }
  deviceChange: { device: string }
  modeChange: { mode: 'design' | 'preview' }
}

export type DesignerEventHandler<TNode extends DesignerNode, K extends keyof DesignerEventMap<TNode>> = (
  payload: DesignerEventMap<TNode>[K],
) => void

export interface DesignerRegistrySnapshot<TNode extends DesignerNode = DesignerNode> {
  groups: readonly DesignerGroupDef[]
  items: readonly DesignerItemDef<TNode>[]
  itemsByType: ReadonlyMap<string, DesignerItemDef<TNode>>
  inspectors: readonly DesignerInspectorDef<TNode>[]
  tools: readonly DesignerToolDef<TNode>[]
}

export interface DesignerRegistryInit<TNode extends DesignerNode = DesignerNode> {
  groups?: readonly DesignerGroupDef[]
  items?: readonly DesignerItemDef<TNode>[]
  inspectors?: readonly DesignerInspectorDef<TNode>[]
  tools?: readonly DesignerToolDef<TNode>[]
}

export interface DesignerRegistry<TNode extends DesignerNode = DesignerNode> {
  registerGroup: (group: DesignerGroupDef) => () => void
  registerGroups: (groups: readonly DesignerGroupDef[]) => () => void
  registerItem: (item: DesignerItemDef<TNode>) => () => void
  registerItems: (items: readonly DesignerItemDef<TNode>[]) => () => void
  registerInspector: (inspector: DesignerInspectorDef<TNode>) => () => void
  registerTool: (tool: DesignerToolDef<TNode>) => () => void
  on: <K extends keyof DesignerEventMap<TNode>>(event: K, handler: DesignerEventHandler<TNode, K>) => () => void
  emit: <K extends keyof DesignerEventMap<TNode>>(event: K, payload: DesignerEventMap<TNode>[K]) => void
  subscribe: (listener: () => void) => () => void
  getSnapshot: () => DesignerRegistrySnapshot<TNode>
}

export interface DesignerContextValue<TNode extends DesignerNode = DesignerNode> {
  registry: DesignerRegistry<TNode>
  nodes: readonly TNode[]
  selectedId: string | null
  selectedNode: TNode | null
  device: string
  mode: 'design' | 'preview'
  select: (id: string | null) => void
  add: (type: string, index?: number, source?: 'click' | 'drag') => TNode | null
  move: (from: number, to: number) => void
  update: (id: string, patch: Partial<TNode> | ((current: TNode) => TNode)) => void
  remove: (id: string) => void
  duplicate: (id: string) => TNode | null
  setDevice: (device: string) => void
  setMode: (mode: 'design' | 'preview') => void
  on: DesignerRegistry<TNode>['on']
  emit: DesignerRegistry<TNode>['emit']
}

function byOrder<T extends { order?: number }>(list: readonly T[]): T[] {
  return [...list].sort((a, b) => (a.order ?? 100) - (b.order ?? 100))
}

/**
 * Creates a reactive registry that holds palette items, groups, inspectors,
 * toolbar actions and an event bus for `LumiDesigner`. Business modules can
 * register capabilities imperatively or through the React hooks below.
 */
export function createDesignerRegistry<TNode extends DesignerNode = DesignerNode>(
  init?: DesignerRegistryInit<TNode>,
): DesignerRegistry<TNode> {
  const groups = new Map<string, DesignerGroupDef>()
  const items = new Map<string, DesignerItemDef<TNode>>()
  const inspectors = new Map<string, DesignerInspectorDef<TNode>>()
  const tools = new Map<string, DesignerToolDef<TNode>>()
  const listeners = new Set<() => void>()
  const events = new Map<keyof DesignerEventMap<TNode>, Set<(payload: never) => void>>()

  for (const group of init?.groups ?? [])
    groups.set(group.id, group)
  for (const item of init?.items ?? [])
    items.set(item.type, item)
  for (const inspector of init?.inspectors ?? [])
    inspectors.set(inspector.id, inspector)
  for (const tool of init?.tools ?? [])
    tools.set(tool.id, tool)

  const buildSnapshot = (): DesignerRegistrySnapshot<TNode> => {
    const orderedItems = byOrder(Array.from(items.values()))
    return {
      groups: byOrder(Array.from(groups.values())),
      items: orderedItems,
      itemsByType: new Map(orderedItems.map(item => [item.type, item])),
      inspectors: byOrder(Array.from(inspectors.values())),
      tools: byOrder(Array.from(tools.values())),
    }
  }

  let snapshot = buildSnapshot()
  const notify = (): void => {
    snapshot = buildSnapshot()
    for (const listener of listeners)
      listener()
  }

  const registerGroup = (group: DesignerGroupDef): (() => void) => {
    groups.set(group.id, group)
    notify()
    return () => {
      if (groups.get(group.id) === group) {
        groups.delete(group.id)
        notify()
      }
    }
  }

  const registerGroups = (list: readonly DesignerGroupDef[]): (() => void) => {
    for (const group of list)
      groups.set(group.id, group)
    notify()
    return () => {
      let changed = false
      for (const group of list) {
        if (groups.get(group.id) === group) {
          groups.delete(group.id)
          changed = true
        }
      }
      if (changed)
        notify()
    }
  }

  const registerItem = (item: DesignerItemDef<TNode>): (() => void) => {
    items.set(item.type, item)
    notify()
    return () => {
      if (items.get(item.type) === item) {
        items.delete(item.type)
        notify()
      }
    }
  }

  const registerItems = (list: readonly DesignerItemDef<TNode>[]): (() => void) => {
    for (const item of list)
      items.set(item.type, item)
    notify()
    return () => {
      let changed = false
      for (const item of list) {
        if (items.get(item.type) === item) {
          items.delete(item.type)
          changed = true
        }
      }
      if (changed)
        notify()
    }
  }

  const registerInspector = (inspector: DesignerInspectorDef<TNode>): (() => void) => {
    inspectors.set(inspector.id, inspector)
    notify()
    return () => {
      if (inspectors.get(inspector.id) === inspector) {
        inspectors.delete(inspector.id)
        notify()
      }
    }
  }

  const registerTool = (tool: DesignerToolDef<TNode>): (() => void) => {
    tools.set(tool.id, tool)
    notify()
    return () => {
      if (tools.get(tool.id) === tool) {
        tools.delete(tool.id)
        notify()
      }
    }
  }

  const on: DesignerRegistry<TNode>['on'] = (event, handler) => {
    let set = events.get(event)
    if (!set) {
      set = new Set()
      events.set(event, set)
    }
    const wrapped = handler as (payload: never) => void
    set.add(wrapped)
    return () => {
      set?.delete(wrapped)
    }
  }

  const emit: DesignerRegistry<TNode>['emit'] = (event, payload) => {
    const set = events.get(event)
    if (!set)
      return
    for (const handler of Array.from(set))
      handler(payload as never)
  }

  const subscribe = (listener: () => void): (() => void) => {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  }

  return {
    registerGroup,
    registerGroups,
    registerItem,
    registerItems,
    registerInspector,
    registerTool,
    on,
    emit,
    subscribe,
    getSnapshot: () => snapshot,
  }
}

/** React context holding the active `LumiDesigner` state, registry, and selection actions. */
export const DesignerContext = createContext<DesignerContextValue<any> | null>(null)

/** Reads the enclosing `LumiDesigner` context. */
export function useDesigner<TNode extends DesignerNode = DesignerNode>(): DesignerContextValue<TNode> {
  const ctx = useContext(DesignerContext)
  if (!ctx)
    throw new Error('useDesigner must be used inside a <LumiDesigner>.')
  return ctx as DesignerContextValue<TNode>
}

/** Registers a palette/canvas component type for the lifetime of the mounted component. */
export function useDesignerItem<TNode extends DesignerNode = DesignerNode>(def: DesignerItemDef<TNode>): void {
  const { registry } = useDesigner<TNode>()
  const latest = useRef(def)
  latest.current = def
  useEffect(() => registry.registerItem({
    ...latest.current,
    create: ctx => latest.current.create(ctx),
    renderCanvas: ctx => latest.current.renderCanvas(ctx),
    renderOverlay: latest.current.renderOverlay ? node => latest.current.renderOverlay?.(node) : undefined,
    getSpan: latest.current.getSpan ? (node, device) => latest.current.getSpan!(node, device) : undefined,
    getRowStart: latest.current.getRowStart ? (node, device) => latest.current.getRowStart!(node, device) : undefined,
    renderInspector: latest.current.renderInspector ? ctx => latest.current.renderInspector?.(ctx) : undefined,
  }), [registry, def.type, def.label, def.group, def.order])
}

/** Registers a palette group for the lifetime of the mounted component. */
export function useDesignerGroup(group: DesignerGroupDef): void {
  const { registry } = useDesigner()
  useEffect(() => registry.registerGroup(group), [registry, group.id, group.label, group.order])
}

/** Registers a property inspector panel/tab for the lifetime of the mounted component. */
export function useDesignerInspector<TNode extends DesignerNode = DesignerNode>(
  def: DesignerInspectorDef<TNode>,
): void {
  const { registry } = useDesigner<TNode>()
  const latest = useRef(def)
  latest.current = def
  useEffect(() => registry.registerInspector({
    id: latest.current.id,
    label: latest.current.label,
    order: latest.current.order,
    match: node => (latest.current.match ? latest.current.match(node) : true),
    render: ctx => latest.current.render(ctx),
  }), [registry, def.id, def.label, def.order])
}

/** Registers a toolbar or node-floating tool for the lifetime of the mounted component. */
export function useDesignerTool<TNode extends DesignerNode = DesignerNode>(def: DesignerToolDef<TNode>): void {
  const { registry } = useDesigner<TNode>()
  const latest = useRef(def)
  latest.current = def
  useEffect(() => registry.registerTool({
    id: latest.current.id,
    slot: latest.current.slot,
    order: latest.current.order,
    icon: latest.current.icon,
    label: latest.current.label,
    tone: latest.current.tone,
    visible: ctx => (latest.current.visible ? latest.current.visible(ctx) : true),
    onClick: latest.current.onClick ? ctx => latest.current.onClick?.(ctx) : undefined,
    render: latest.current.render ? ctx => latest.current.render?.(ctx) : undefined,
  }), [registry, def.id, def.slot, def.order, def.icon, def.label, def.tone])
}

/** Subscribes to a `LumiDesigner` lifecycle event with automatic cleanup. */
export function useDesignerEvent<
  TNode extends DesignerNode = DesignerNode,
  K extends keyof DesignerEventMap<TNode> = keyof DesignerEventMap<TNode>,
>(event: K, handler: DesignerEventHandler<TNode, K>): void {
  const { registry } = useDesigner<TNode>()
  const latest = useRef(handler)
  latest.current = handler
  useEffect(() => registry.on(event, payload => latest.current(payload)), [registry, event])
}
