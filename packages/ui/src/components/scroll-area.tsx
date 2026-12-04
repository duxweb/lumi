import type { CSSProperties, HTMLAttributes, ReactElement, ReactNode, Ref, UIEventHandler } from 'react'
import type { ScrollAreaProps } from '../catalog/types-public.js'
import { useOverlayScrollbars } from 'overlayscrollbars-react'
import { useEffect, useRef } from 'react'
import { cn } from '../internal/utils.js'

interface HostProps {
  'className'?: string
  'children'?: ReactNode
  'data-testid'?: string
  'aria-label'?: string
  /** Lays out the children, as the scrolling box's own class: `flex flex-col gap-2`, padding, a grid. */
  'contentClassName'?: string
  'contentStyle'?: CSSProperties
  /** The element that scrolls, for scrolling it from code or reading its offset. */
  'viewportRef'?: Ref<HTMLDivElement>
  /** Extra attributes for the element that scrolls: a role, an id, data attributes, a tab stop. */
  'viewportProps'?: HTMLAttributes<HTMLDivElement> & Record<`data-${string}`, string | undefined>
  'onScroll'?: UIEventHandler<HTMLDivElement>
  /** The scrolling element's tag, when it is a landmark such as `main` or `nav`. */
  'viewportAs'?: 'div' | 'main' | 'nav' | 'section' | 'ul' | 'ol'
}

function length(value: number | string | null | undefined): string | undefined {
  return typeof value === 'number' ? `${value}px` : value ?? undefined
}

function assign<T>(ref: Ref<T> | undefined, value: T | null): void {
  if (typeof ref === 'function')
    ref(value)
  else if (ref)
    (ref as { current: T | null }).current = value
}

/**
 * A scrolling box whose scrollbars float over the content instead of taking
 * its width: thin, in the theme, shown while scrolling or hovered. Scrolling
 * stays native (wheel, touch, keyboard, sticky headers, scroll events).
 *
 * `className` sizes the box (flex item, height, border); `contentClassName`
 * lays out the children, which sit directly in the scrolling element, so a
 * flex or grid layout and `position: sticky` work as on a plain `overflow: auto`
 * box. Give the box a height, a `maxHeight`, or a definite size from its flex
 * or grid parent; without one it simply grows with its content.
 */
export function LumiScrollArea(props: ScrollAreaProps & HostProps): ReactElement {
  const { orientation, maxHeight, height, ariaLabel, className, children, contentClassName, contentStyle, viewportRef, viewportProps, onScroll, viewportAs, 'aria-label': hostLabel, 'data-testid': testId } = props
  const axis = orientation ?? 'vertical'
  const name = ariaLabel ?? hostLabel
  const Viewport = (viewportAs ?? 'div') as 'div'
  const host = useRef<HTMLDivElement>(null)
  const viewport = useRef<HTMLDivElement>(null)
  const [initialize, instance] = useOverlayScrollbars({
    options: {
      overflow: { x: axis === 'vertical' ? 'hidden' : 'scroll', y: axis === 'horizontal' ? 'hidden' : 'scroll' },
      scrollbars: { theme: 'os-theme-lumi', autoHide: 'leave', autoHideDelay: 600, clickScroll: true },
    },
  })
  useEffect(() => {
    if (host.current && viewport.current)
      initialize({ target: host.current, elements: { viewport: viewport.current } })
    return () => instance()?.destroy()
  }, [initialize, instance])
  return (
    <div
      ref={host}
      className={cn('lumi-scroll-area', className)}
      style={{ height: length(height) }}
      data-slot="scroll-area"
      data-orientation={axis}
      data-testid={testId}
      data-overlayscrollbars-initialize=""
    >
      <Viewport
        tabIndex={name ? 0 : undefined}
        role={name ? 'region' : undefined}
        aria-label={name}
        data-slot="scroll-area-viewport"
        {...viewportProps}
        ref={(node) => {
          viewport.current = node
          assign(viewportRef, node)
        }}
        className={cn('lumi-scroll-area__viewport', contentClassName, viewportProps?.className)}
        style={{ maxHeight: length(maxHeight), ...contentStyle, ...viewportProps?.style }}
        data-overlayscrollbars-initialize=""
        onScroll={onScroll ?? viewportProps?.onScroll}
      >
        {children}
      </Viewport>
    </div>
  )
}
