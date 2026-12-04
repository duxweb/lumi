import { useEffect, useRef } from 'react'

export function useRestoreFocus(open: boolean): { capture: () => void, restore: (event: Event) => void } {
  const focusTarget = useRef<HTMLElement | null>(typeof document === 'undefined' ? null : document.activeElement as HTMLElement | null)
  const wasOpen = useRef(open)
  useEffect(() => {
    if (wasOpen.current && !open) {
      const target = focusTarget.current
      if (target?.isConnected)
        queueMicrotask(() => target.focus())
    }
    wasOpen.current = open
  }, [open])
  return {
    capture() {
      if (document.activeElement instanceof HTMLElement && document.activeElement !== document.body)
        focusTarget.current = document.activeElement
    },
    restore(event) {
      const target = focusTarget.current
      if (!target?.isConnected)
        return
      event.preventDefault()
      queueMicrotask(() => target.focus())
    },
  }
}
