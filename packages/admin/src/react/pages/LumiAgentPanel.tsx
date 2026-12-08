import type { ReactElement } from 'react'
import type { UseAgentConversationOptions } from '../agent-conversation.js'
import { lazyPanel, loadAgentBundle } from '../lazy-panel.js'

export interface LumiAgentPanelProps extends Pick<UseAgentConversationOptions, 'endpoint' | 'resource' | 'dataProviderName' | 'body' | 'mentions' | 'commands' | 'onCommand'> {
  title?: string
  placeholder?: string
  /** Prompts offered while the conversation is empty; `prompt` is the text sent, the label by default. */
  suggestions?: readonly { key: string, label: string, prompt?: string, icon?: string }[]
  /** Whether the page being viewed is shared with the agent before the reader changes it; defaults to true. */
  shareContext?: boolean
}

const LazyAgentPanel = lazyPanel(loadAgentBundle, 'LumiAgentPanelInner')

/**
 * The Shell's assistant panel connected to an agent endpoint: the open
 * conversation, earlier ones under the history button, and the composer. The
 * page being viewed goes with each message as context while it is shared.
 * Put it in the `assistant` slot of mountAdmin or createAdmin.
 */
export function LumiAgentPanel(props: LumiAgentPanelProps): ReactElement {
  return <LazyAgentPanel {...props} />
}
