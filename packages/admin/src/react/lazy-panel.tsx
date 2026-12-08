import type { ComponentType, ReactElement } from 'react'
import { lazy, Suspense } from 'react'

let agentBundle: Promise<typeof import('./agent-bundle.js')> | undefined
export const loadAgentBundle = (): Promise<typeof import('./agent-bundle.js')> => (agentBundle ??= import('./agent-bundle.js'))

export function lazyPanel<M, K extends keyof M>(
  load: () => Promise<M>,
  exportName: K,
): ComponentType<M[K] extends ComponentType<infer P> ? P : never> {
  type Props = M[K] extends ComponentType<infer P> ? P : never
  const Lazy = lazy(async () => ({ default: (await load())[exportName] as ComponentType<Props> }))
  return function LazyPanel(props: Props): ReactElement {
    return (
      <Suspense fallback={null}>
        <Lazy {...props} />
      </Suspense>
    )
  }
}
