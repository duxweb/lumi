import * as React from 'react'

/**
 * Portaled overlays (Popover, Select, DropdownMenu) render under `document.body`,
 * outside a modal Drawer/Dialog's DOM subtree. `react-remove-scroll` listens on
 * `document` for bubbling `wheel` and `touchmove` events and calls `preventDefault()`
 * on anything outside the locked container. Stopping propagation on the portaled
 * content node preserves scrolling inside the overlay while `overscroll-contain`
 * keeps scroll chaining off the background page.
 */
export function usePortalScrollIsolation<T extends HTMLElement>(
  forwardedRef?: React.Ref<T>,
): (node: T | null) => void {
  const cleanupRef = React.useRef<(() => void) | null>(null)

  React.useEffect(() => () => {
    cleanupRef.current?.()
    cleanupRef.current = null
  }, [])

  return React.useCallback(
    (el: T | null) => {
      cleanupRef.current?.()
      cleanupRef.current = null
      if (el) {
        const stop = (event: Event): void => {
          event.stopPropagation()
        }
        el.addEventListener('wheel', stop, { passive: true })
        el.addEventListener('touchmove', stop, { passive: true })
        cleanupRef.current = () => {
          el.removeEventListener('wheel', stop)
          el.removeEventListener('touchmove', stop)
        }
      }
      if (typeof forwardedRef === 'function')
        forwardedRef(el)
      else if (forwardedRef && typeof forwardedRef === 'object')
        (forwardedRef as React.MutableRefObject<T | null>).current = el
    },
    [forwardedRef],
  )
}
