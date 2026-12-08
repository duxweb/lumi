import type { ComponentType, LazyExoticComponent, ReactElement, ReactNode } from 'react'
import { Component, lazy, Suspense, useCallback, useState } from 'react'

let agentBundle: Promise<typeof import('./agent-bundle.js')> | undefined
export function loadAgentBundle(): Promise<typeof import('./agent-bundle.js')> {
  agentBundle ??= import('./agent-bundle.js').catch((error: unknown) => {
    agentBundle = undefined
    throw error
  })
  return agentBundle
}

interface RetryBoundaryProps {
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
        <div role="alert" data-slot="lazy-panel-error" className="flex items-center justify-center gap-2 p-4 text-sm text-muted-foreground">
          <span>Failed to load content.</span>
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

export function lazyPanel<M, K extends keyof M>(
  load: () => Promise<M>,
  exportName: K,
): ComponentType<M[K] extends ComponentType<infer P> ? P : never> {
  type Props = M[K] extends ComponentType<infer P> ? P : never
  const createLazy = (): LazyExoticComponent<ComponentType<any>> => lazy(async () => ({ default: (await load())[exportName] as ComponentType<any> }))
  let CurrentLazy = createLazy()
  return function LazyPanel(props: Props): ReactElement {
    const [attempt, setAttempt] = useState(0)
    const handleRetry = useCallback(() => {
      CurrentLazy = createLazy()
      setAttempt(n => n + 1)
    }, [])
    const LazyComponent = CurrentLazy
    return (
      <LazyRetryBoundary onRetry={handleRetry}>
        <Suspense key={attempt} fallback={null}>
          <LazyComponent {...(props as Record<string, unknown>)} />
        </Suspense>
      </LazyRetryBoundary>
    )
  }
}
