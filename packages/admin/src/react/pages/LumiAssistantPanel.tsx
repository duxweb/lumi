import type { AgentAttachment, AgentContextItem, AgentMessage } from '@duxweb/lumi-ui'
import type { LumiChatThreadProps, LumiPromptInputProps } from '@duxweb/lumi-ui/agent'
import type { ReactElement, ReactNode, Ref } from 'react'
import { lazy, Suspense } from 'react'

/**
 * One message of the conversation: the agent message contract (`parts` with
 * text, reasoning, tool calls, approvals, plans, diffs and sources) plus an
 * optional host-rendered `content` shown after the parts.
 */
export interface LumiAssistantMessage extends Omit<AgentMessage, 'id' | 'parts'> {
  id: string | number
  parts?: AgentMessage['parts']
  content?: ReactNode
}

export interface LumiAssistantPanelProps {
  title?: string
  /** The mode label beside the title, or the chosen model when `models` is given. */
  model?: string
  /** Shows a model picker in the composer. */
  models?: readonly { label: string, value: string, description?: string }[]
  onModelChange?: (model: string) => void
  messages: readonly LumiAssistantMessage[]
  /** A reply is on its way: the composer's send button becomes stop. */
  streaming?: boolean
  onStop?: () => void
  /** What the user is looking at, and whether the panel may read it. */
  context?: { label: string, shared: boolean, onSharedChange: (shared: boolean) => void }
  /** Pages or records referenced in the next message, shown as removable chips. */
  references?: readonly AgentContextItem[]
  onReferencesChange?: (references: AgentContextItem[]) => void
  attachments?: readonly AgentAttachment[]
  onAttachmentsChange?: (attachments: AgentAttachment[]) => void
  suggestions?: readonly { key: string, label: string, icon?: string }[]
  onSuggestion?: (key: string) => void
  draft: string
  onDraftChange: (value: string) => void
  onSend: (text: string) => void
  placeholder?: string
  composerRef?: Ref<HTMLTextAreaElement>
  /** Shows the attach button; receives the picked files. */
  onAttach?: (files: File[]) => void
  /** Shows the mention button, e.g. to reference the current page. */
  onMention?: () => void
  /** The composer's @ picker and slash commands, as PromptInput takes them. */
  composer?: Pick<LumiPromptInputProps, 'mentions' | 'mentionPicker' | 'commands' | 'onCommand' | 'approvalMode' | 'onApprovalModeChange'>
  /** Header commands; each button appears only when its handler is given. */
  onNew?: () => void
  onClose?: () => void
  /** Earlier conversations. The header toggles it when `onToggle` is given. */
  history?: { open: boolean, onToggle: () => void, items: readonly { key: string, label: string, onSelect: () => void }[], emptyLabel?: string }
  /** Message actions, citations and approval decisions, as ChatThread takes them. */
  thread?: Omit<LumiChatThreadProps, 'messages' | 'streaming'>
}

const LazyAssistantPanel = lazy(async () => ({ default: (await import('../agent-bundle.js')).LumiAssistantPanelInner }))

/**
 * Generic assistant panel for the Shell `assistant` slot, composed from the
 * Lumi UI agent components: context chips, a chat thread and a prompt input.
 * The host owns the conversation, the model and which registered actions an
 * approval runs.
 */
export function LumiAssistantPanel(props: LumiAssistantPanelProps): ReactElement {
  return (
    <Suspense fallback={null}>
      <LazyAssistantPanel {...props} />
    </Suspense>
  )
}
