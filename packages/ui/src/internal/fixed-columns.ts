import type { CSSProperties, RefObject } from 'react'
import { useLayoutEffect } from 'react'

/**
 * Pinned table columns. A schema names the side as `left` or `right`; layout
 * works in start and end, so a right-to-left page mirrors the pins.
 *
 * Contract shared by tables that pin columns:
 * - a pinned cell carries `data-fixed="start" | "end"` and is `position: sticky`
 *   at `var(--lumi-fixed-start-<slot>)` / `var(--lumi-fixed-end-<slot>)`, where
 *   slot 0 is the outermost cell of its group;
 * - the innermost cell of each group carries `data-fixed-edge="start" | "end"`;
 * - the scroll box carries `data-overflow-start` / `data-overflow-end` while
 *   content is hidden past that side, so the group's edge line shows only
 *   then, and `--lumi-fixed-start-width` / `--lumi-fixed-end-width` so
 *   `scroll-padding-inline` keeps a focused cell out from under the pins.
 */
export type FixedColumn = 'left' | 'right'
export type FixedSide = 'start' | 'end'

export interface FixedPin {
  side: FixedSide
  /** Position in its group, counted from the outer edge. */
  slot: number
  /** The group's innermost cell, which draws the edge line. */
  edge: boolean
}

export function fixedSide(fixed: FixedColumn | undefined): FixedSide | undefined {
  return fixed === 'left' ? 'start' : fixed === 'right' ? 'end' : undefined
}

/** Column indexes in display order: left-pinned, then free, then right-pinned, each keeping its own order. */
export function orderFixedColumns(columns: ReadonlyArray<{ fixed?: FixedColumn | undefined }>): number[] {
  const indexes = columns.map((_, index) => index)
  return [
    ...indexes.filter(index => columns[index]!.fixed === 'left'),
    ...indexes.filter(index => columns[index]!.fixed !== 'left' && columns[index]!.fixed !== 'right'),
    ...indexes.filter(index => columns[index]!.fixed === 'right'),
  ]
}

/**
 * Pins for one row of cells in display order. Only a leading run of `start`
 * cells and a trailing run of `end` cells can stick; a pin elsewhere is ignored.
 */
export function pinCells(sides: ReadonlyArray<FixedSide | undefined>): Array<FixedPin | undefined> {
  let starts = 0
  while (starts < sides.length && sides[starts] === 'start')
    starts += 1
  let ends = 0
  while (ends < sides.length - starts && sides[sides.length - 1 - ends] === 'end')
    ends += 1
  return sides.map((_, index) => {
    if (index < starts)
      return { side: 'start', slot: index, edge: index === starts - 1 }
    const fromEnd = sides.length - 1 - index
    if (fromEnd < ends)
      return { side: 'end', slot: fromEnd, edge: fromEnd === ends - 1 }
    return undefined
  })
}

/** Attributes and offset for a cell; spread on `th` and `td`, merging `style` with any width. */
export function fixedCellProps(pin: FixedPin | undefined, style?: CSSProperties): { 'data-fixed'?: FixedSide, 'data-fixed-edge'?: FixedSide, 'style'?: CSSProperties } {
  if (!pin)
    return style ? { style } : {}
  const offset = pin.side === 'start'
    ? { insetInlineStart: `var(--lumi-fixed-start-${pin.slot}, 0px)` }
    : { insetInlineEnd: `var(--lumi-fixed-end-${pin.slot}, 0px)` }
  return {
    'data-fixed': pin.side,
    ...(pin.edge ? { 'data-fixed-edge': pin.side } : {}),
    'style': { ...style, ...offset },
  }
}

export interface FixedColumnsOptions {
  /**
   * The element that scrolls the table, when it is not `scrollRef` itself:
   * a table can scroll in its own viewport or in a host's. Keep it stable
   * (module level); it is read when the measuring starts.
   */
  scrollBox?: (table: HTMLTableElement) => HTMLElement | null
}

/**
 * The cells that give the column widths: the header row, unless the header
 * is hidden (`data-hidden`, laid out off the grid), then the first body row.
 */
function measuringCells(table: HTMLTableElement): HTMLTableCellElement[] {
  const head = table.tHead && !table.tHead.hasAttribute('data-hidden') ? table.tHead.rows[0] : undefined
  return Array.from((head ?? (table.tHead ? table.tBodies[0]?.rows[0] : undefined) ?? table.rows[0])?.cells ?? [])
}

/**
 * Measures the pinned header cells of the table inside `scrollRef` and writes
 * the offsets and overflow flags of the contract above. It writes to the DOM
 * directly, so scrolling never re-renders the rows. `key` changes when the
 * set of pinned cells does.
 */
export function useFixedColumns(scrollRef: RefObject<HTMLElement | null>, key: string, enabled = true, options: FixedColumnsOptions = {}): void {
  const { scrollBox } = options
  useLayoutEffect(() => {
    const root = scrollRef.current
    const table = root?.querySelector('table')
    if (!enabled || !root || !table)
      return
    const box = scrollBox ? scrollBox(table) : root
    const header = (): HTMLTableCellElement[] => measuringCells(table)
    const edges = (): void => {
      if (!box)
        return
      const position = Math.abs(box.scrollLeft)
      const hidden = box.scrollWidth - box.clientWidth
      box.toggleAttribute('data-overflow-start', position > 0.5)
      box.toggleAttribute('data-overflow-end', hidden - position > 0.5)
    }
    const measure = (): void => {
      const cells = header()
      const widths = (side: FixedSide): number[] => cells.filter(cell => cell.dataset.fixed === side).map(cell => cell.getBoundingClientRect().width)
      const write = (side: FixedSide, widths: number[]): void => {
        let offset = 0
        widths.forEach((width, slot) => {
          table.style.setProperty(`--lumi-fixed-${side}-${slot}`, `${offset}px`)
          offset += width
        })
        box?.style.setProperty(`--lumi-fixed-${side}-width`, `${offset}px`)
      }
      write('start', widths('start'))
      write('end', widths('end').reverse())
      edges()
    }
    measure()
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure)
    if (box)
      observer?.observe(box)
    observer?.observe(table)
    for (const cell of header())
      observer?.observe(cell)
    box?.addEventListener('scroll', edges, { passive: true })
    return () => {
      observer?.disconnect()
      box?.removeEventListener('scroll', edges)
      // A host's scroll box outlives this table's pins: leave no flags on it.
      if (scrollBox && box) {
        box.removeAttribute('data-overflow-start')
        box.removeAttribute('data-overflow-end')
      }
    }
  }, [scrollRef, key, enabled, scrollBox])
}
