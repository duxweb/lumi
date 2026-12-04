import type { DragEndEvent, DragStartEvent } from '@dnd-kit/core'
import type { CSSProperties, ReactElement, ReactNode } from 'react'
import { closestCenter, DndContext, DragOverlay, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core'
import { arrayMove, rectSortingStrategy, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useMemo, useState } from 'react'
import { cn } from '../../internal/utils.js'

export interface LumiSortableItemRenderContext<T> {
  item: T
  index: number
  dragging: boolean
  /** Spread onto a dedicated drag handle element, or onto the whole row. */
  handleProps: Record<string, unknown>
}

export interface LumiSortableListProps<T> {
  items: readonly T[]
  getKey: (item: T) => string
  onReorder: (from: number, to: number, next: T[]) => void
  renderItem: (context: LumiSortableItemRenderContext<T>) => ReactNode
  renderOverlay?: (item: T) => ReactNode
  strategy?: 'vertical' | 'grid'
  /** When true, only the element receiving `handleProps` initiates drag. Defaults to false (whole item). */
  useHandle?: boolean
  className?: string
  itemClassName?: string
}

function SortableEntry<T>({
  id,
  item,
  index,
  useHandle,
  className,
  renderItem,
}: {
  id: string
  item: T
  index: number
  useHandle: boolean
  className?: string
  renderItem: (context: LumiSortableItemRenderContext<T>) => ReactNode
}): ReactElement {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id })
  const style: CSSProperties = {
    transform: CSS.Translate.toString(transform),
    transition,
  }
  const handleProps: Record<string, unknown> = useHandle
    ? { ref: setActivatorNodeRef, ...attributes, ...listeners }
    : {}
  const rootDragProps = useHandle ? {} : { ...attributes, ...listeners }
  return (
    <div
      ref={setNodeRef}
      style={style}
      data-slot="sortable-item"
      data-dragging={isDragging || undefined}
      className={cn('lumi-sortable-item', className)}
      {...rootDragProps}
    >
      {renderItem({ item, index, dragging: isDragging, handleProps })}
    </div>
  )
}

/**
 * Reusable `@dnd-kit` sortable list with live displacement placeholder and a
 * floating drag overlay. Works for vertical column lists and responsive grids.
 */
export function LumiSortableList<T>({
  items,
  getKey,
  onReorder,
  renderItem,
  renderOverlay,
  strategy = 'vertical',
  useHandle = false,
  className,
  itemClassName,
}: LumiSortableListProps<T>): ReactElement {
  const [activeId, setActiveId] = useState<string | null>(null)
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const keys = useMemo(() => items.map(getKey), [items, getKey])
  const activeItem = activeId ? items.find(item => getKey(item) === activeId) : undefined

  const handleDragStart = (event: DragStartEvent): void => {
    setActiveId(String(event.active.id))
  }

  const handleDragEnd = (event: DragEndEvent): void => {
    setActiveId(null)
    const { active, over } = event
    if (!over || active.id === over.id)
      return
    const from = keys.indexOf(String(active.id))
    const to = keys.indexOf(String(over.id))
    if (from < 0 || to < 0 || from === to)
      return
    onReorder(from, to, arrayMove([...items], from, to))
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setActiveId(null)}
    >
      <SortableContext items={keys} strategy={strategy === 'grid' ? rectSortingStrategy : verticalListSortingStrategy}>
        <div className={cn('lumi-sortable-list', className)} data-slot="sortable-list">
          {items.map((item, index) => {
            const id = keys[index]!
            return (
              <SortableEntry
                key={id}
                id={id}
                item={item}
                index={index}
                useHandle={useHandle}
                className={itemClassName}
                renderItem={renderItem}
              />
            )
          })}
        </div>
      </SortableContext>
      <DragOverlay dropAnimation={{ duration: 180, easing: 'cubic-bezier(0.2, 0, 0, 1)' }}>
        {activeItem
          ? (
              <div className="lumi-sortable-overlay" data-slot="sortable-overlay">
                {renderOverlay
                  ? renderOverlay(activeItem)
                  : renderItem({ item: activeItem, index: keys.indexOf(activeId!), dragging: false, handleProps: {} })}
              </div>
            )
          : null}
      </DragOverlay>
    </DndContext>
  )
}
