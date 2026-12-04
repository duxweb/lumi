import type { AgentSuggestion } from '@duxweb/lumi-ui'
import type { ReactElement } from 'react'
import type { UseAgentConversationOptions } from '../agent-conversation.js'
import { lazy, Suspense } from 'react'

export interface LumiAgentWorkspaceProps {
  /** The chat endpoint; defaults to the configured `agent.endpoint`, then `/agent/chat`. */
  endpoint?: string
  /** The DataProvider resource of the conversations: its list fills the session list, `getOne` loads one. */
  resource?: string
  dataProviderName?: string
  /** Extra fields sent with every request, e.g. the model. */
  body?: Record<string, unknown>
  /** The query parameter that holds the open conversation, so it survives a reload and can be linked. */
  param?: string
  placeholder?: string
  emptyTitle?: string
  emptyDescription?: string
  /** Prompts offered while the conversation is empty. */
  suggestions?: AgentSuggestion[]
  /** @ references in the composer; `sources` searches one DataProvider resource per tab. */
  mentions?: UseAgentConversationOptions['mentions']
  /** Slash commands; one with a `prompt` fills the composer, others are sent as their label. */
  commands?: UseAgentConversationOptions['commands']
  ariaLabel?: string
}

const LazyAgentWorkspace = lazy(async () => ({ default: (await import('../agent-bundle.js')).LumiAgentWorkspaceInner }))

/**
 * A full-page conversation with an agent: the conversations, the thread and
 * the composer, over one Lumi agent session. In the dual layout the
 * conversations take the shell's context column, where the module menu was;
 * elsewhere the page draws them in a column of its own.
 */
export function LumiAgentWorkspace(props: LumiAgentWorkspaceProps): ReactElement {
  return (
    <Suspense fallback={null}>
      <LazyAgentWorkspace {...props} />
    </Suspense>
  )
}
