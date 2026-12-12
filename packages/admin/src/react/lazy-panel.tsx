import type { ComponentType, LazyExoticComponent, ReactElement, ReactNode } from 'react'
import { Component, createElement, lazy, Suspense, useCallback, useRef, useState } from 'react'

/** Share an import across multiple exports, and allow another attempt after failure. */
export function cacheModule<M>(load: () => Promise<M>): () => Promise<M> {
  let pending: Promise<M> | undefined
  return () => {
    pending ??= load().catch((error: unknown) => {
      pending = undefined
      throw error
    })
    return pending
  }
}

export const loadAgentBundle = cacheModule(() => import('./agent-bundle.js'))

interface RetryBoundaryProps {
  kind: 'panel' | 'chunk'
  onRetry: () => void
  children: ReactNode
}

interface RetryBoundaryState {
  failed: boolean
}

class LazyRetryBoundary extends Component<RetryBoundaryProps, RetryBoundaryState> {
  override state: RetryBoundaryState = { failed: false }

  static getDerivedStateFromError(): RetryBoundaryState {
    return { failed: true }
  }

  handleRetry = (): void => {
    this.props.onRetry()
    this.setState({ failed: false })
  }

  override render(): ReactNode {
    if (this.state.failed) {
      return (
        <div role="alert" data-slot={`lazy-${this.props.kind}-error`} className="flex items-center justify-center gap-2 p-4 text-sm text-muted-foreground">
          <span>{this.props.kind === 'panel' ? 'Failed to load content.' : 'Failed to load module.'}</span>
          <button
            type="button"
            onClick={this.handleRetry}
            className="rounded-md border border-border px-2.5 py-1 text-xs font-medium text-foreground hover:bg-accent"
          >
            Retry
          </button>
        </div>
      )
    }
    return this.props.children
  }
}

/** Both the prebuilt runtime and Admin panels need a fresh React.lazy after rejection. */
export function createLazyComponent<P extends object = any>(
  load: () => Promise<ComponentType<P>>,
  kind: RetryBoundaryProps['kind'] = 'chunk',
): (props: P) => ReactElement {
  let resolved: ComponentType<P> | undefined
  const createLazy = (): LazyExoticComponent<ComponentType<P>> => lazy(async () => {
    const component = await load()
    resolved = component
    return { default: component }
  })
  let CurrentLazy = createLazy()
  return function LazyComponent(props: P): ReactElement {
    const [attempt, setAttempt] = useState(0)
    // Preserve the original tree while mounted, even if the module has since loaded.
    const direct = useRef(kind === 'chunk' && resolved !== undefined)
    const handleRetry = useCallback(() => {
      CurrentLazy = createLazy()
      setAttempt(n => n + 1)
    }, [])
    if (direct.current && resolved)
      return createElement(resolved, props)
    return (
      <LazyRetryBoundary kind={kind} onRetry={handleRetry}>
        <Suspense key={attempt} fallback={null}>
          {createElement(CurrentLazy, props)}
        </Suspense>
      </LazyRetryBoundary>
    )
  }
}

/** Load a named React panel on first render and let the user retry a failed import. */
export function lazyPanel<M, K extends keyof M>(
  load: () => Promise<M>,
  exportName: K,
): ComponentType<M[K] extends ComponentType<infer P> ? P : never> {
  return createLazyComponent(async () => (await load())[exportName] as ComponentType<any>, 'panel')
}
