import type { AgentMessage } from '@duxweb/lumi-ui'
import type { ReactElement, ReactNode } from 'react'
import type { LumiAssistantPanelProps } from './LumiAssistantPanel.js'
import { LumiEmpty as Empty, LumiScrollArea, useUiText } from '@duxweb/lumi-ui'
import { LumiChatThread as ChatThread, LumiContextChips as ContextChips, LumiAgentAvatar, LumiPromptInput as PromptInput } from '@duxweb/lumi-ui/agent'
import { useMemo } from 'react'
import { ShellIcon } from '../components/ShellIcon.js'

function IconButton({ icon, label, onClick }: { icon: string, label: string, onClick?: () => void }): ReactElement {
  return (
    <button type="button" className="lumi-assistant__icon-button" aria-label={label} title={label} onClick={onClick}>
      <ShellIcon name={icon} />
    </button>
  )
}

/**
 * Generic assistant panel for the Shell `assistant` slot, composed from the
 * Lumi UI agent components: context chips, a chat thread and a prompt input.
 * The host owns the conversation, the model and which registered actions an
 * approval runs.
 */
export function LumiAssistantPanelInner(props: LumiAssistantPanelProps): ReactElement {
  const { t } = useUiText()
  const { title = t('lumi.assistant.title', 'Assistant'), model, models, onModelChange, messages, streaming, onStop, context, references, onReferencesChange, attachments, onAttachmentsChange, suggestions, onSuggestion, draft, onDraftChange, onSend, placeholder, composerRef, onAttach, onMention, composer, onNew, onClose, history, thread } = props
  const { data, content } = useMemo(() => {
    const bodies = new Map<string, ReactNode>()
    const list: AgentMessage[] = messages.map((item) => {
      // Streaming sessions already supply immutable messages in the thread's format.
      if (typeof item.id === 'string' && item.parts && item.content === undefined)
        return item as AgentMessage
      const { id, parts, content: body, ...message } = item
      if (body !== undefined)
        bodies.set(String(id), body)
      return { ...message, id: String(id), parts: parts ?? [] }
    })
    return { data: list, content: bodies }
  }, [messages])
  return (
    <div className="lumi-assistant" data-agent-surface>
      <header className="lumi-assistant__header">
        <LumiAgentAvatar className="lumi-assistant__avatar" size={22} mood={streaming ? 'thinking' : 'idle'} />
        <strong>{title}</strong>
        {model && !models?.length && <span className="lumi-assistant__model">{model}</span>}
        <span className="lumi-assistant__spacer" />
        {history && <IconButton icon="clock" label={t('lumi.assistant.history', 'Conversation history')} onClick={history.onToggle} />}
        {onNew && <IconButton icon="plus" label={t('lumi.assistant.new', 'New conversation')} onClick={onNew} />}
        {onClose && <IconButton icon="x" label={t('lumi.assistant.close', 'Close assistant')} onClick={onClose} />}
      </header>
      {context && (
        <ContextChips className="lumi-assistant__context" data-testid="assistant-context" viewing={context.label} shared={context.shared} onSharedChange={context.onSharedChange} />
      )}
      {history?.open
        ? (
            <LumiScrollArea className="lumi-assistant__history-box" viewportAs="ul" contentClassName="lumi-assistant__history" viewportProps={{ 'aria-label': t('lumi.assistant.history', 'Conversation history') }}>
              {history.items.length
                ? history.items.map(item => (
                    <li key={item.key}>
                      <button type="button" onClick={item.onSelect}>
                        <ShellIcon name="clock" />
                        <span>{item.label}</span>
                      </button>
                    </li>
                  ))
                : <li><Empty size="sm" icon={<ShellIcon name="clock" />} title={history.emptyLabel ?? t('lumi.assistant.noHistory', 'No earlier conversations')} /></li>}
            </LumiScrollArea>
          )
        : (
            <ChatThread
              {...thread}
              className="lumi-assistant__thread"
              messages={data}
              streaming={streaming}
              ariaLabel={t('lumi.assistant.conversation', 'Conversation')}
              emptyTitle={thread?.emptyTitle ?? t('lumi.assistant.emptyTitle', 'How can I help?')}
              emptyDescription={thread?.emptyDescription ?? t('lumi.assistant.emptyDescription', 'Ask about this page or pick a suggestion')}
              renderContent={content.size ? message => content.get(message.id) ?? thread?.renderContent?.(message) : thread?.renderContent}
            />
          )}
      <div className="lumi-assistant__dock">
        <PromptInput
          value={draft}
          onChange={onDraftChange}
          onSubmit={onSend}
          placeholder={placeholder}
          ariaLabel={t('lumi.assistant.message', 'Message')}
          textareaRef={composerRef}
          streaming={streaming}
          onStop={onStop}
          attachments={attachments ? [...attachments] : undefined}
          onAttachmentsChange={onAttachmentsChange}
          context={references ? [...references] : undefined}
          onContextChange={onReferencesChange}
          models={models ? [...models] : undefined}
          model={models?.length ? model : undefined}
          onModelChange={onModelChange}
          onAttach={onAttach}
          onMention={onMention}
          suggestions={suggestions?.map(item => ({ id: item.key, label: item.label, icon: item.icon }))}
          onSuggestion={onSuggestion ? suggestion => onSuggestion(suggestion.id ?? suggestion.label) : undefined}
          maxRows={6}
          {...composer}
        />
      </div>
    </div>
  )
}
