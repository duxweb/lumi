import type { DragEndEvent, DragOverEvent, DragStartEvent } from '@dnd-kit/core'
import type { CSSProperties, ReactElement, ReactNode } from 'react'
import type {
  DesignerContextValue,
  DesignerDeviceDef,
  DesignerInspectorContext,
  DesignerItemDef,
  DesignerNode,
  DesignerRegistry,
  DesignerToolContext,
  DesignerToolDef,
} from './registry.js'
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  rectIntersection,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable } from '@dnd-kit/sortable'
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { LumiIcon } from '../../icons.js'
import { cn } from '../../internal/utils.js'
import { LumiButton, LumiCard } from '../base.js'
import { LumiInput } from '../controls.js'
import { LumiEmpty } from '../empty.js'
import { LumiScrollArea } from '../scroll-area.js'
import { useUiText } from '../text.js'
import { createDesignerRegistry, DesignerContext } from './registry.js'

const PALETTE_PREFIX = 'lumi-designer-palette:'
const SLOT_PREFIX = 'lumi-designer-slot:'
const CANVAS_DROP_ID = 'lumi-designer-canvas'

const isPaletteDragId = (id: string): boolean => id.startsWith(PALETTE_PREFIX)
const paletteTypeOf = (id: string): string => id.slice(PALETTE_PREFIX.length)
const isSlotDropId = (id: string): boolean => id.startsWith(SLOT_PREFIX)
const slotAfterIdOf = (id: string): string => id.slice(SLOT_PREFIX.length)

/** Prefers direct pointer hit so empty-canvas and between-node drops feel natural, falling back to intersection. */
function designerCollisionDetection(args: Parameters<typeof pointerWithin>[0]): ReturnType<typeof pointerWithin> {
  const pointer = pointerWithin(args)
  if (pointer.length > 0) {
    const nonCanvas = pointer.filter(entry => entry.id !== CANVAS_DROP_ID)
    return nonCanvas.length > 0 ? nonCanvas : pointer
  }
  return rectIntersection(args)
}

export interface LumiDesignerProps<TNode extends DesignerNode = DesignerNode> {
  /** Shared registry holding palette items, groups, inspectors, tools and event listeners. */
  registry?: DesignerRegistry<TNode>
  nodes: readonly TNode[]
  onChange: (next: TNode[]) => void
  selectedId?: string | null
  onSelect?: (id: string | null, node: TNode | null) => void
  /** Custom node duplicator; defaults to shallow clone with a fresh id. */
  duplicateNode?: (node: TNode, nodes: readonly TNode[]) => TNode
  /** Optional removal guard (e.g. open a confirm dialog before deleting). Return false to cancel immediate deletion. */
  onRequestRemove?: (node: TNode) => boolean | void
  /**
   * Called when a palette component or existing node is dropped into the empty
   * companion half-slot beside a solo 50% node in a 2-column grid.
   */
  onDropIntoSlot?: (payload: {
    source: 'palette' | 'node'
    type?: string
    nodeId?: string
    afterNodeId: string
  }) => void
  /** Label shown inside the empty right-half companion drop slot while dragging. */
  slotDropHint?: string
  /** Grid column count in desktop mode (default 2). */
  columns?: number
  /** Palette panel configuration. */
  paletteTitle?: string
  showPalette?: boolean
  searchable?: boolean
  searchPlaceholder?: string
  /** Canvas panel configuration. */
  canvasTitle?: string
  previewTitle?: string
  emptyTitle?: string
  emptyDescription?: string
  dropHint?: string
  /** Optional device viewport presets (e.g. desktop / tablet / mobile). */
  devices?: readonly DesignerDeviceDef[]
  device?: string
  onDeviceChange?: (device: string) => void
  /** Optional preview renderer; providing it enables the Design / Preview switcher. */
  renderPreview?: (context: { nodes: readonly TNode[], device: string, selectedId: string | null }) => ReactNode
  mode?: 'design' | 'preview'
  onModeChange?: (mode: 'design' | 'preview') => void
  designLabel?: string
  previewLabel?: string
  /** Inspector panel configuration. */
  inspectorTitle?: string
  showInspector?: boolean
  inspectorEmptyTitle?: string
  /** Fallback custom inspector renderer when not using registered inspector tabs. */
  renderInspector?: (context: DesignerInspectorContext<TNode>) => ReactNode
  /**
   * Fill the remaining viewport height with fixed column headers and
   * independently scrollable column bodies (default true).
   */
  fill?: boolean
  className?: string
  /** Optional hook-based plugin components mounted inside `DesignerContext`. */
  children?: ReactNode
}

function renderItemIcon(icon: string | ReactNode | undefined): ReactNode {
  if (!icon)
    return null
  return typeof icon === 'string' ? <LumiIcon name={icon} size={15} /> : icon
}

function spanStyle(span: 'full' | 'half' | number | undefined, columns: number, rowStart = false): CSSProperties | undefined {
  if (columns <= 1 || span === 'full')
    return { gridColumn: '1 / -1' }
  if (span === 'half') {
    const count = Math.max(1, Math.floor(columns / 2))
    return rowStart ? { gridColumn: `1 / span ${count}` } : { gridColumn: `span ${count}` }
  }
  if (typeof span === 'number' && span > 0) {
    const count = Math.min(columns, Math.max(1, Math.round(span)))
    return rowStart ? { gridColumn: `1 / span ${count}` } : { gridColumn: `span ${count}` }
  }
  return { gridColumn: '1 / -1' }
}

function CompanionDropSlot({
  afterNodeId,
  hint,
}: {
  afterNodeId: string
  hint: string
}): ReactElement {
  const { setNodeRef, isOver } = useDroppable({ id: `${SLOT_PREFIX}${afterNodeId}` })
  return (
    <div
      ref={setNodeRef}
      className="lumi-designer__half-slot"
      data-slot="designer-half-slot"
      data-over={isOver || undefined}
    >
      <LumiIcon name="plus" size={14} />
      <span>{hint}</span>
    </div>
  )
}

function PaletteEntry<TNode extends DesignerNode>({
  item,
  onInsert,
}: {
  item: DesignerItemDef<TNode>
  onInsert: (type: string) => void
}): ReactElement {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `${PALETTE_PREFIX}${item.type}`,
    data: { fromPalette: true, type: item.type },
  })
  return (
    <button
      ref={setNodeRef}
      type="button"
      className="lumi-designer__palette-item"
      data-slot="designer-palette-item"
      data-dragging={isDragging || undefined}
      onClick={() => onInsert(item.type)}
      {...attributes}
      {...listeners}
    >
      {item.icon !== undefined && <span className="lumi-designer__type-icon">{renderItemIcon(item.icon)}</span>}
      <span className="lumi-designer__palette-label">{item.label}</span>
      <span className="lumi-designer__palette-add" aria-hidden><LumiIcon name="plus" size={14} /></span>
    </button>
  )
}

/** Live grid reflow handles positioning, so we never apply scale/translate distortion across mixed full/half-width items. */
const NO_TRANSFORM_STRATEGY = (): null => null

function SortableDesignerNode<TNode extends DesignerNode>({
  node,
  index,
  def,
  selected,
  device,
  columns,
  floatingTools,
  designer,
}: {
  node: TNode
  index: number
  def: DesignerItemDef<TNode> | undefined
  selected: boolean
  device: string
  columns: number
  floatingTools: readonly DesignerToolDef<TNode>[]
  designer: DesignerContextValue<TNode>
}): ReactElement {
  const { attributes, listeners, setNodeRef, isDragging } = useSortable({ id: node.id })
  const style: CSSProperties | undefined = spanStyle(
    def?.getSpan ? def.getSpan(node, device) : 'full',
    columns,
    def?.getRowStart ? def.getRowStart(node, device) : false,
  )
  const toolCtx: DesignerToolContext<TNode> = { node, index, device, mode: designer.mode, designer }
  const visibleTools = selected && !isDragging
    ? floatingTools.filter(tool => (tool.visible ? tool.visible(toolCtx) : true))
    : []

  return (
    <div
      ref={setNodeRef}
      style={style}
      data-slot="designer-node"
      data-node-id={node.id}
      data-node-type={node.type}
      data-selected={selected || undefined}
      data-dragging={isDragging || undefined}
      className="lumi-designer__node"
      onClick={() => designer.select(node.id)}
      {...attributes}
      {...listeners}
    >
      <span className="lumi-designer__grip" aria-hidden>
        <LumiIcon name="drag-drop-vertical" size={14} />
      </span>
      {visibleTools.length > 0 && (
        <div
          className="lumi-designer__node-tools"
          data-slot="designer-node-tools"
          onPointerDown={event => event.stopPropagation()}
          onClick={event => event.stopPropagation()}
        >
          {visibleTools.map(tool => (
            tool.render
              ? <span key={tool.id}>{tool.render(toolCtx)}</span>
              : (
                  <LumiButton
                    key={tool.id}
                    icon={tool.icon}
                    appearance="ghost"
                    shape="square"
                    size="sm"
                    className={tool.tone === 'danger' ? 'text-(--lumi-text-danger)' : undefined}
                    aria-label={tool.label ?? tool.id}
                    onClick={() => tool.onClick?.(toolCtx)}
                  />
                )
          ))}
        </div>
      )}
      <div className="lumi-designer__node-body">
        {def
          ? def.renderCanvas({ node, index, selected, dragging: isDragging, device, designer })
          : <span>{node.type}</span>}
      </div>
    </div>
  )
}

function DropPlaceholder({
  item,
  columns,
  device,
  hint,
}: {
  item: DesignerItemDef<any>
  columns: number
  device: string
  hint: string
}): ReactElement {
  const span = item.defaultSpan ?? (item.getSpan ? item.getSpan({ id: '__drop__', type: item.type }, device) : 'full')
  const style = spanStyle(span, columns)
  return (
    <div
      className="lumi-designer__drop-placeholder"
      data-slot="designer-drop-placeholder"
      style={style}
      aria-hidden
    >
      {item.icon !== undefined && <span className="lumi-designer__type-icon">{renderItemIcon(item.icon)}</span>}
      <span>{item.label}</span>
      <span className="lumi-designer__drop-hint">{hint}</span>
    </div>
  )
}

/**
 * Composable 3-pane visual layout designer (palette, `@dnd-kit` drag-and-drop
 * canvas with live drop placeholders & overlay, and extensible inspector).
 * Components, toolbar actions, inspectors and events can be registered via
 * `createDesignerRegistry()` or hooks (`useDesignerItem`, `useDesignerTool`,
 * `useDesignerInspector`, `useDesignerEvent`).
 */
export function LumiDesigner<TNode extends DesignerNode = DesignerNode>(
  props: LumiDesignerProps<TNode>,
): ReactElement {
  const {
    registry: externalRegistry,
    nodes,
    onChange,
    selectedId: controlledSelectedId,
    onSelect,
    duplicateNode,
    onRequestRemove,
    onDropIntoSlot,
    slotDropHint,
    columns = 2,
    paletteTitle,
    showPalette = true,
    searchable = true,
    searchPlaceholder,
    canvasTitle,
    previewTitle,
    emptyTitle,
    emptyDescription,
    dropHint,
    devices,
    device: controlledDevice,
    onDeviceChange,
    renderPreview,
    mode: controlledMode,
    onModeChange,
    designLabel,
    previewLabel,
    inspectorTitle,
    showInspector = true,
    inspectorEmptyTitle,
    renderInspector,
    fill = true,
    className,
    children,
  } = props

  const { t } = useUiText()
  const fallbackRegistry = useMemo(() => createDesignerRegistry<TNode>(), [])
  const registry = externalRegistry ?? fallbackRegistry
  const snapshot = useSyncExternalStore(registry.subscribe, registry.getSnapshot, registry.getSnapshot)

  const [internalSelected, setInternalSelected] = useState<string | null>(null)
  const selectedId = controlledSelectedId !== undefined ? controlledSelectedId : internalSelected
  const selectedNode = useMemo(
    () => (selectedId ? nodes.find(node => node.id === selectedId) ?? null : null),
    [nodes, selectedId],
  )

  const [internalDevice, setInternalDevice] = useState<string>(() => devices?.[0]?.value ?? 'desktop')
  const device = controlledDevice ?? internalDevice
  const activeDevice = devices?.find(d => d.value === device)
  const activeColumns = activeDevice?.columns ?? columns

  const [internalMode, setInternalMode] = useState<'design' | 'preview'>('design')
  const mode = controlledMode ?? internalMode

  const [query, setQuery] = useState('')
  const [activeInspectorId, setActiveInspectorId] = useState<string>('')
  const [activeDrag, setActiveDrag] = useState<{ kind: 'palette', type: string } | { kind: 'node', id: string, originIndex: number, width?: number } | null>(null)
  const [previewNodes, setPreviewNodes] = useState<readonly TNode[] | null>(null)
  const [insertIndex, setInsertIndex] = useState<number | null>(null)
  const lastSwapRef = useRef<{ overId: string, at: number } | null>(null)

  const displayNodes = previewNodes ?? nodes

  // Keep refs to latest nodes/callbacks so event/hook handlers stay stable.
  const nodesRef = useRef(nodes)
  nodesRef.current = nodes
  const displayNodesRef = useRef(displayNodes)
  displayNodesRef.current = displayNodes

  const select = useCallback((id: string | null) => {
    const node = id ? nodesRef.current.find(entry => entry.id === id) ?? null : null
    if (controlledSelectedId === undefined)
      setInternalSelected(id)
    onSelect?.(id, node)
    registry.emit('select', { id, node })
  }, [controlledSelectedId, onSelect, registry])

  const setDevice = useCallback((next: string) => {
    if (controlledDevice === undefined)
      setInternalDevice(next)
    onDeviceChange?.(next)
    registry.emit('deviceChange', { device: next })
  }, [controlledDevice, onDeviceChange, registry])

  const setMode = useCallback((next: 'design' | 'preview') => {
    if (controlledMode === undefined)
      setInternalMode(next)
    onModeChange?.(next)
    registry.emit('modeChange', { mode: next })
  }, [controlledMode, onModeChange, registry])

  const add = useCallback((type: string, index?: number, source: 'click' | 'drag' = 'click'): TNode | null => {
    const def = registry.getSnapshot().itemsByType.get(type)
    if (!def)
      return null
    const current = nodesRef.current
    const created = def.create({ nodes: current })
    const targetIndex = index !== undefined
      ? Math.max(0, Math.min(current.length, index))
      : selectedId
        ? (() => {
            const found = current.findIndex(entry => entry.id === selectedId)
            return found >= 0 ? found + 1 : current.length
          })()
        : current.length
    const next = [...current]
    next.splice(targetIndex, 0, created)
    onChange(next)
    select(created.id)
    registry.emit('add', { node: created, index: targetIndex, source })
    return created
  }, [onChange, registry, select, selectedId])

  const move = useCallback((from: number, to: number) => {
    const current = nodesRef.current
    if (from === to || from < 0 || to < 0 || from >= current.length || to >= current.length)
      return
    const moved = current[from]!
    const next = arrayMove([...current], from, to)
    onChange(next)
    registry.emit('move', { id: moved.id, from, to })
  }, [onChange, registry])

  const update = useCallback((id: string, patch: Partial<TNode> | ((current: TNode) => TNode)) => {
    const current = nodesRef.current
    const index = current.findIndex(entry => entry.id === id)
    if (index < 0)
      return
    const prev = current[index]!
    const updated = typeof patch === 'function' ? patch(prev) : { ...prev, ...patch }
    const next = current.map((entry, idx) => (idx === index ? updated : entry))
    onChange(next)
    registry.emit('update', { id, node: updated, prev })
  }, [onChange, registry])

  const remove = useCallback((id: string) => {
    const current = nodesRef.current
    const index = current.findIndex(entry => entry.id === id)
    if (index < 0)
      return
    const target = current[index]!
    if (onRequestRemove && onRequestRemove(target) === false)
      return
    const next = current.filter(entry => entry.id !== id)
    onChange(next)
    if (selectedId === id)
      select(next[Math.min(index, next.length - 1)]?.id ?? null)
    registry.emit('remove', { id, node: target })
  }, [onChange, onRequestRemove, registry, select, selectedId])

  const duplicate = useCallback((id: string): TNode | null => {
    const current = nodesRef.current
    const index = current.findIndex(entry => entry.id === id)
    if (index < 0)
      return null
    const source = current[index]!
    const copy = duplicateNode
      ? duplicateNode(source, current)
      : { ...structuredClone(source), id: `${source.id}_copy_${Date.now()}` }
    const next = [...current]
    next.splice(index + 1, 0, copy)
    onChange(next)
    select(copy.id)
    registry.emit('duplicate', { source, node: copy, index: index + 1 })
    return copy
  }, [duplicateNode, onChange, registry, select])

  const designer = useMemo<DesignerContextValue<TNode>>(() => ({
    registry,
    nodes,
    selectedId,
    selectedNode,
    device,
    mode,
    select,
    add,
    move,
    update,
    remove,
    duplicate,
    setDevice,
    setMode,
    on: registry.on,
    emit: registry.emit,
  }), [add, device, duplicate, mode, move, nodes, registry, remove, select, selectedId, selectedNode, setDevice, setMode, update])

  // DnD sensors & handlers
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const { setNodeRef: setCanvasDropRef, isOver: canvasOver } = useDroppable({ id: CANVAS_DROP_ID })

  const handleDragStart = (event: DragStartEvent): void => {
    const id = String(event.active.id)
    lastSwapRef.current = null
    if (isPaletteDragId(id)) {
      setActiveDrag({ kind: 'palette', type: paletteTypeOf(id) })
      setPreviewNodes(null)
      setInsertIndex(null)
      return
    }
    const originIndex = nodes.findIndex(entry => entry.id === id)
    const width = event.active.rect.current.initial?.width
    setActiveDrag({ kind: 'node', id, originIndex, width })
    setPreviewNodes([...nodes])
    setInsertIndex(null)
  }

  const handleDragOver = (event: DragOverEvent): void => {
    const { over, active } = event
    if (!over) {
      if (activeDrag?.kind === 'palette')
        setInsertIndex(null)
      return
    }
    const overId = String(over.id)
    if (isSlotDropId(overId)) {
      if (activeDrag?.kind === 'palette')
        setInsertIndex(null)
      return
    }
    if (activeDrag?.kind === 'palette') {
      if (overId === CANVAS_DROP_ID) {
        setInsertIndex(nodes.length)
        return
      }
      const overIndex = nodes.findIndex(entry => entry.id === overId)
      if (overIndex < 0)
        return
      const activeRect = active.rect.current.translated ?? active.rect.current.initial
      const activeCenterY = activeRect ? activeRect.top + activeRect.height / 2 : 0
      const overCenterY = over.rect.top + over.rect.height / 2
      setInsertIndex(activeCenterY > overCenterY ? overIndex + 1 : overIndex)
      return
    }
    if (activeDrag?.kind === 'node') {
      if (overId === CANVAS_DROP_ID || overId === activeDrag.id)
        return
      const now = Date.now()
      // Guard against rapid oscillation when a short item crosses a tall item.
      if (lastSwapRef.current && lastSwapRef.current.overId === overId && now - lastSwapRef.current.at < 140)
        return
      const current = displayNodesRef.current
      const from = current.findIndex(entry => entry.id === activeDrag.id)
      const to = current.findIndex(entry => entry.id === overId)
      if (from < 0 || to < 0 || from === to)
        return
      lastSwapRef.current = { overId, at: now }
      setPreviewNodes(arrayMove([...current], from, to))
    }
  }

  const handleDragEnd = (event: DragEndEvent): void => {
    const drag = activeDrag
    const targetInsert = insertIndex
    const finalOrder = previewNodes
    setActiveDrag(null)
    setPreviewNodes(null)
    setInsertIndex(null)
    lastSwapRef.current = null
    const { over } = event
    if (!drag)
      return
    const overId = over ? String(over.id) : ''
    if (overId && isSlotDropId(overId)) {
      const afterNodeId = slotAfterIdOf(overId)
      if (onDropIntoSlot) {
        onDropIntoSlot(
          drag.kind === 'palette'
            ? { source: 'palette', type: drag.type, afterNodeId }
            : { source: 'node', nodeId: drag.id, afterNodeId },
        )
        return
      }
      const base = [...nodesRef.current]
      const afterIdx = base.findIndex(entry => entry.id === afterNodeId)
      if (afterIdx >= 0) {
        if (drag.kind === 'palette') {
          add(drag.type, afterIdx + 1, 'drag')
          return
        }
        const fromIdx = base.findIndex(entry => entry.id === drag.id)
        if (fromIdx >= 0 && fromIdx !== afterIdx) {
          const targetIdx = fromIdx < afterIdx ? afterIdx : afterIdx + 1
          move(fromIdx, targetIdx)
        }
      }
      return
    }
    if (drag.kind === 'palette') {
      if (!over && targetInsert === null)
        return
      const idx = targetInsert ?? nodes.length
      add(drag.type, idx, 'drag')
      return
    }
    if (finalOrder) {
      const to = finalOrder.findIndex(entry => entry.id === drag.id)
      if (to >= 0 && to !== drag.originIndex) {
        onChange([...finalOrder])
        registry.emit('move', { id: drag.id, from: drag.originIndex, to })
      }
    }
  }

  const handleDragCancel = (): void => {
    setActiveDrag(null)
    setPreviewNodes(null)
    setInsertIndex(null)
    lastSwapRef.current = null
  }

  // Filter palette items by search query
  const needle = query.trim().toLowerCase()
  const filteredItems = useMemo(() => {
    if (!needle)
      return snapshot.items
    return snapshot.items.filter(item =>
      item.label.toLowerCase().includes(needle)
      || item.type.toLowerCase().includes(needle)
      || item.keywords?.some(kw => kw.toLowerCase().includes(needle)),
    )
  }, [needle, snapshot.items])

  const groupedPalette = useMemo(() => {
    const buckets = new Map<string, DesignerItemDef<TNode>[]>()
    for (const item of filteredItems) {
      const key = item.group ?? ''
      const list = buckets.get(key) ?? []
      list.push(item)
      buckets.set(key, list)
    }
    const ordered: Array<{ id: string, label: string, items: DesignerItemDef<TNode>[] }> = []
    for (const group of snapshot.groups) {
      const list = buckets.get(group.id)
      if (list?.length) {
        ordered.push({ id: group.id, label: group.label, items: list })
        buckets.delete(group.id)
      }
    }
    for (const [id, list] of buckets.entries())
      ordered.push({ id, label: id, items: list })
    return ordered
  }, [filteredItems, snapshot.groups])

  // Split registered tools by slot
  const floatingTools = useMemo(() => snapshot.tools.filter(tool => tool.slot === 'node-floating'), [snapshot.tools])
  const canvasHeaderTools = useMemo(() => snapshot.tools.filter(tool => tool.slot === 'canvas-header'), [snapshot.tools])
  const paletteHeaderTools = useMemo(() => snapshot.tools.filter(tool => tool.slot === 'palette-header'), [snapshot.tools])
  const inspectorHeaderTools = useMemo(() => snapshot.tools.filter(tool => tool.slot === 'inspector-header'), [snapshot.tools])

  // Matching inspector tabs for current selection
  const matchingInspectors = useMemo(
    () => snapshot.inspectors.filter(panel => (panel.match ? panel.match(selectedNode) : selectedNode !== null)),
    [selectedNode, snapshot.inspectors],
  )
  useEffect(() => {
    if (matchingInspectors.length && !matchingInspectors.some(panel => panel.id === activeInspectorId))
      setActiveInspectorId(matchingInspectors[0]!.id)
  }, [activeInspectorId, matchingInspectors])

  const selectedDef = selectedNode ? snapshot.itemsByType.get(selectedNode.type) : undefined
  const inspectorCtx: DesignerInspectorContext<TNode> = {
    node: selectedNode,
    nodes,
    device,
    mode,
    update: patch => {
      if (selectedNode)
        update(selectedNode.id, patch)
    },
    designer,
  }
  const headerToolCtx: DesignerToolContext<TNode> = {
    node: selectedNode,
    index: selectedNode ? nodes.findIndex(entry => entry.id === selectedNode.id) : -1,
    device,
    mode,
    designer,
  }

  const renderSlotTools = (list: readonly DesignerToolDef<TNode>[]): ReactNode => {
    const visible = list.filter(tool => (tool.visible ? tool.visible(headerToolCtx) : true))
    if (!visible.length)
      return null
    return (
      <>
        {visible.map(tool => (
          tool.render
            ? <span key={tool.id}>{tool.render(headerToolCtx)}</span>
            : (
                <LumiButton
                  key={tool.id}
                  icon={tool.icon}
                  label={tool.label}
                  appearance={tool.tone === 'danger' ? 'danger' : 'outline'}
                  size="sm"
                  onClick={() => tool.onClick?.(headerToolCtx)}
                />
              )
        ))}
      </>
    )
  }

  const draggedPaletteDef = activeDrag?.kind === 'palette' ? snapshot.itemsByType.get(activeDrag.type) : undefined
  const draggedNode = activeDrag?.kind === 'node' ? displayNodes.find(entry => entry.id === activeDrag.id) : undefined
  const draggedNodeDef = draggedNode ? snapshot.itemsByType.get(draggedNode.type) : undefined

  const nodeIds = useMemo(() => displayNodes.map(node => node.id), [displayNodes])
  const paperStyle: CSSProperties = {
    '--lumi-designer-cols': String(activeColumns),
    ...(activeDevice?.width ? { maxWidth: activeDevice.width } : {}),
  } as CSSProperties

  // Identify solo half-width nodes in a 2-column grid so dragging reveals a right-half drop slot.
  const soloAfterIndices = useMemo(() => {
    const result = new Set<number>()
    if (!activeDrag || activeColumns !== 2)
      return result
    let col = 0
    for (let i = 0; i < displayNodes.length; i++) {
      const node = displayNodes[i]!
      const def = snapshot.itemsByType.get(node.type)
      const span = def?.getSpan ? def.getSpan(node, device) : 'full'
      const isHalf = span === 'half' || span === 1
      const startsRow = !isHalf || Boolean(def?.getRowStart?.(node, device))
      if (col === 1 && startsRow) {
        const prev = displayNodes[i - 1]!
        if (activeDrag.kind === 'palette' || activeDrag.id !== prev.id)
          result.add(i - 1)
        col = 0
      }
      if (!isHalf)
        col = 0
      else if (col === 0)
        col = 1
      else
        col = 0
    }
    if (col === 1 && displayNodes.length > 0) {
      const last = displayNodes[displayNodes.length - 1]!
      if (activeDrag.kind === 'palette' || activeDrag.id !== last.id)
        result.add(displayNodes.length - 1)
    }
    return result
  }, [activeColumns, activeDrag, device, displayNodes, snapshot.itemsByType])

  const slotLabel = slotDropHint ?? t('lumi.designer.dropHalfSlot', 'Drop here (50%)')

  const canvasBody = mode === 'preview' && renderPreview
    ? (
        <div
          className="lumi-designer__preview"
          data-device={device}
          style={activeDevice?.width ? { maxWidth: activeDevice.width } : undefined}
        >
          {renderPreview({ nodes, device, selectedId })}
        </div>
      )
    : (
        <div
          className="lumi-designer__paper"
          data-slot="designer-canvas"
          data-device={device}
          data-over={(canvasOver && activeDrag?.kind === 'palette') || undefined}
          style={paperStyle}
        >
          {displayNodes.length === 0 && !draggedPaletteDef
            ? (
                <div className="lumi-designer__canvas-empty">
                  <LumiEmpty
                    size="sm"
                    surface="plain"
                    title={emptyTitle ?? t('lumi.designer.empty', 'Drag or click components to add')}
                    description={emptyDescription}
                  />
                </div>
              )
            : (
                <SortableContext items={nodeIds} strategy={NO_TRANSFORM_STRATEGY}>
                  {displayNodes.map((node, index) => (
                    <Fragment key={node.id}>
                      {draggedPaletteDef && insertIndex === index && (
                        <DropPlaceholder
                          item={draggedPaletteDef}
                          columns={activeColumns}
                          device={device}
                          hint={dropHint ?? t('lumi.designer.dropHere', 'Drop here')}
                        />
                      )}
                      <SortableDesignerNode
                        node={node}
                        index={index}
                        def={snapshot.itemsByType.get(node.type)}
                        selected={node.id === selectedId}
                        device={device}
                        columns={activeColumns}
                        floatingTools={floatingTools}
                        designer={designer}
                      />
                      {soloAfterIndices.has(index) && (
                        <CompanionDropSlot afterNodeId={node.id} hint={slotLabel} />
                      )}
                    </Fragment>
                  ))}
                  {draggedPaletteDef && insertIndex !== null && insertIndex >= displayNodes.length && (
                    <DropPlaceholder
                      item={draggedPaletteDef}
                      columns={activeColumns}
                      device={device}
                      hint={dropHint ?? t('lumi.designer.dropHere', 'Drop here')}
                    />
                  )}
                </SortableContext>
              )}
        </div>
      )

  const canvasHeaderActions = (
    <div className="lumi-designer__tools">
      {renderPreview && (
        <div className="lumi-designer__segmented" role="tablist" aria-label={t('lumi.designer.mode', 'Designer mode')}>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'design'}
            data-active={mode === 'design' || undefined}
            onClick={() => setMode('design')}
          >
            {designLabel ?? t('lumi.designer.design', 'Design')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'preview'}
            data-active={mode === 'preview' || undefined}
            onClick={() => setMode('preview')}
          >
            {previewLabel ?? t('lumi.designer.preview', 'Preview')}
          </button>
        </div>
      )}
      {devices && devices.length > 1 && (
        <div className="lumi-designer__segmented" role="tablist" aria-label={t('lumi.designer.device', 'Viewport')}>
          {devices.map(entry => (
            <button
              key={entry.value}
              type="button"
              role="tab"
              title={entry.label}
              aria-label={entry.label}
              aria-selected={device === entry.value}
              data-active={device === entry.value || undefined}
              onClick={() => setDevice(entry.value)}
            >
              {entry.icon ? <LumiIcon name={entry.icon} size={14} /> : entry.label}
            </button>
          ))}
        </div>
      )}
      {renderSlotTools(canvasHeaderTools)}
    </div>
  )

  const wrapScroll = (content: ReactNode, extraClass?: string): ReactNode =>
    fill
      ? (
          <LumiScrollArea className="lumi-designer__scroll">
            <div className={cn('lumi-designer__scroll-inner', extraClass)}>{content}</div>
          </LumiScrollArea>
        )
      : content

  const inspectorBody = (() => {
    if (renderInspector)
      return wrapScroll(renderInspector(inspectorCtx))
    if (matchingInspectors.length > 0) {
      const current = matchingInspectors.find(panel => panel.id === activeInspectorId) ?? matchingInspectors[0]!
      const panel = (
        <div className="lumi-designer__inspector-panel" key={selectedNode?.id ?? current.id}>
          {current.render(inspectorCtx)}
        </div>
      )
      return (
        <div className="lumi-designer__inspector-stack">
          {matchingInspectors.length > 1 && (
            <div className="lumi-designer__inspector-tabs">
              <div className="lumi-designer__segmented" data-full-width="true" role="tablist" aria-label={inspectorTitle ?? t('lumi.designer.inspector', 'Properties')}>
                {matchingInspectors.map(tab => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={tab.id === current.id}
                    data-active={tab.id === current.id || undefined}
                    onClick={() => setActiveInspectorId(tab.id)}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          )}
          {wrapScroll(panel)}
        </div>
      )
    }
    const emptyOrNode = selectedNode && selectedDef?.renderInspector
      ? selectedDef.renderInspector(inspectorCtx)
      : (
          <LumiEmpty
            size="sm"
            surface="plain"
            title={inspectorEmptyTitle ?? t('lumi.designer.pickNode', 'Select an item to edit properties')}
          />
        )
    return wrapScroll(emptyOrNode)
  })()

  const paletteList = (
    <div className="lumi-designer__palette-list">
      {groupedPalette.map(group => (
        <div key={group.id || '__default__'} className="lumi-designer__palette-group">
          {group.label && <div className="lumi-designer__palette-title">{group.label}</div>}
          {group.items.map(item => (
            <PaletteEntry key={item.type} item={item} onInsert={type => add(type, undefined, 'click')} />
          ))}
        </div>
      ))}
      {groupedPalette.length === 0 && (
        <LumiEmpty size="sm" surface="plain" title={t('lumi.common.noData', 'No data')} />
      )}
    </div>
  )

  return (
    <DesignerContext.Provider value={designer}>
      {children}
      <DndContext
        sensors={sensors}
        collisionDetection={designerCollisionDetection}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
        onDragCancel={handleDragCancel}
      >
        <div
          className={cn('lumi-designer', className)}
          data-slot="designer"
          data-fill={fill || undefined}
          data-has-palette={showPalette || undefined}
          data-has-inspector={showInspector || undefined}
        >
          {showPalette && (
            <aside className="lumi-designer__aside">
              <LumiCard
                title={paletteTitle ?? t('lumi.designer.components', 'Components')}
                headerEnd={renderSlotTools(paletteHeaderTools)}
              >
                <div className="lumi-designer__palette">
                  {searchable && (
                    <div className="lumi-designer__palette-search">
                      <LumiInput
                        type="search"
                        value={query}
                        onChange={v => setQuery(String(v ?? ''))}
                        placeholder={searchPlaceholder ?? t('lumi.designer.searchComponents', 'Search components')}
                        ariaLabel={searchPlaceholder ?? t('lumi.designer.searchComponents', 'Search components')}
                      />
                    </div>
                  )}
                  {wrapScroll(paletteList)}
                </div>
              </LumiCard>
            </aside>
          )}

          <section ref={setCanvasDropRef} className="lumi-designer__stage">
            <LumiCard
              title={mode === 'preview' ? (previewTitle ?? canvasTitle ?? t('lumi.designer.preview', 'Preview')) : (canvasTitle ?? t('lumi.designer.canvas', 'Canvas'))}
              headerEnd={canvasHeaderActions}
            >
              {wrapScroll(canvasBody, 'lumi-designer__scroll-inner--stage')}
            </LumiCard>
          </section>

          {showInspector && (
            <aside className="lumi-designer__aside">
              <LumiCard
                title={inspectorTitle ?? t('lumi.designer.inspector', 'Properties')}
                headerEnd={renderSlotTools(inspectorHeaderTools)}
              >
                {inspectorBody}
              </LumiCard>
            </aside>
          )}
        </div>

        <DragOverlay dropAnimation={{ duration: 180, easing: 'cubic-bezier(0.2, 0, 0, 1)' }}>
          {draggedPaletteDef
            ? (
                <div className="lumi-designer__overlay is-palette" data-slot="designer-overlay">
                  {draggedPaletteDef.icon !== undefined && <span className="lumi-designer__type-icon">{renderItemIcon(draggedPaletteDef.icon)}</span>}
                  <span>{draggedPaletteDef.label}</span>
                </div>
              )
            : draggedNode
              ? (
                  <div
                    className="lumi-designer__overlay"
                    data-slot="designer-overlay"
                    style={activeDrag?.kind === 'node' && activeDrag.width ? { width: `${activeDrag.width}px` } : undefined}
                  >
                    {draggedNodeDef?.renderOverlay
                      ? draggedNodeDef.renderOverlay(draggedNode)
                      : draggedNodeDef
                        ? draggedNodeDef.renderCanvas({
                            node: draggedNode,
                            index: displayNodes.indexOf(draggedNode),
                            selected: true,
                            dragging: false,
                            device,
                            designer,
                          })
                        : <span>{draggedNode.type}</span>}
                  </div>
                )
              : null}
        </DragOverlay>
      </DndContext>
    </DesignerContext.Provider>
  )
}
