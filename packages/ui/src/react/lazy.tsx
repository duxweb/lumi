import type { ComponentType, ReactElement } from 'react'
import { lazy, Suspense, useRef } from 'react'

/** Wraps a dynamic import in {@link lazy} and a zero-flash {@link Suspense} boundary. */
export function lazyComponent<P extends object>(load: () => Promise<ComponentType<P>>): ComponentType<P> {
  let Resolved: ComponentType<P> | undefined
  const Lazy = lazy(async () => {
    const component = await load()
    Resolved = component
    return { default: component }
  })
  return function LazyComponent(props: P): ReactElement {
    // Keep the tree shape this mount started with so resolving mid-mount never remounts state.
    const direct = useRef(Resolved !== undefined)
    if (direct.current && Resolved)
      return <Resolved {...props} />
    return (
      <Suspense fallback={null}>
        <Lazy {...props} />
      </Suspense>
    )
  }
}
