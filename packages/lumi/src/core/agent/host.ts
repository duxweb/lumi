import type { AgentDomControl, AgentToolApproval } from './bridge.js'

/** The browser operations the framework-independent agent tools can request. */
export interface AgentControlHost {
  controls: () => AgentDomControl[]
  overlays: () => string
  summary: () => string
  flash: (label: string) => boolean
  highlight: (keys: (string | number)[]) => void
  approval: (label: string, id: string) => AgentToolApproval | undefined
  click: (label: string, id: string) => string
  fill: (field: string, value: string, submit: boolean) => unknown
}
