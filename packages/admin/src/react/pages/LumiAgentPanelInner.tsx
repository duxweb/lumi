import type { AgentContextItem } from '@duxweb/lumi-ui'
import type { ReactElement } from 'react'
import type { UseAgentConversationOptions } from '../agent-conversation.js'
import type { AdminPromptMentions } from '../agent-mention.js'
import { useUiText } from '@duxweb/lumi-ui'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import { flattenAdminMenuPages } from '../../menu.js'
import { useAgentConversation } from '../agent-conversation.js'
import { mergeAssistantAdditions } from '../assistant-additions.js'
import { useAssistantContextItems } from '../assistant-context.js'
import { takeAssistantSession, useAssistantSessionRequests } from '../assistant-session.js'
import { useShellChrome } from '../components/ShellContext.js'
import { useShellText } from '../components/ShellParts.js'
import { LumiAssistantPanelInner } from './LumiAssistantPanelInner.js'

export interface LumiAgentPanelProps extends Pick<UseAgentConversationOptions, 'endpoint' | 'resource' | 'dataProviderName' | 'body' | 'mentions' | 'commands' | 'onCommand'> {
  title?: string
  placeholder?: string
  /** Prompts offered while the conversation is empty; `prompt` is the text sent, the label by default. */
  suggestions?: readonly { key: string, label: string, prompt?: string, icon?: string }[]
  /** Whether the page being viewed is shared with the agent before the reader changes it; defaults to true. */
  shareContext?: boolean
}

/**
 * The Shell's assistant panel connected to an agent endpoint: the open
 * conversation, earlier ones under the history button, and the composer. The
 * page being viewed goes with each message as context while it is shared.
 * Put it in the `assistant` slot of mountAdmin or createAdmin.
 */
export function LumiAgentPanelInner(props: LumiAgentPanelProps): ReactElement {
  const { title, placeholder, suggestions, shareContext = true, ...service } = props
  const shell = useShellChrome()
  const text = useShellText()
  const { t } = useUiText()
  const { pathname } = useLocation()
  const [shared, setShared] = useState(shareContext)
  const [historyOpen, setHistoryOpen] = useState(false)
  const pageMentions = useMemo<AdminPromptMentions | undefined>(() => {
    const pages = flattenAdminMenuPages([...shell.menu])
    if (!pages.length)
      return undefined
    const seen = new Set<string>()
    const options = pages.flatMap((item) => {
      if (seen.has(item.path))
        return []
      seen.add(item.path)
      const itemLabel = text(item.label)
      const moduleLabel = item.module ? text(item.module.label) : ''
      const groupLabel = item.group ? text(item.group.label) : ''
      const trail = [moduleLabel, groupLabel]
        .filter((part, index, list) => Boolean(part) && part !== itemLabel && list.indexOf(part) === index)
        .join(' / ')
      const description = trail ? `${trail} · ${item.path}` : item.path
      return [{ value: item.path, label: itemLabel, description, type: 'page' }]
    })
    if (!options.length)
      return undefined
    return {
      types: [{ value: 'page', label: t('lumi.assistant.mentionPages', 'Pages'), icon: 'file' }],
      options,
    }
  }, [shell.menu, text, t])
  const mentions = useMemo(
    () => mergeAssistantAdditions({ mentions: pageMentions }, { mentions: service.mentions }).mentions,
    [pageMentions, service.mentions],
  )
  const label = shell.active.item ? text(shell.active.item.label) : shell.app.title
  const pageDescription = pageMentions?.options?.find(option => option.value === pathname)?.description ?? pathname
  const pageItem = useMemo<AgentContextItem>(() => ({ id: `page:${pathname}`, label, kind: 'page', description: pageDescription }), [pathname, label, pageDescription])
  const conversation = useAgentConversation({ ...service, ...(mentions ? { mentions } : {}) })
  const identityKey = shell.identity.value?.id !== undefined ? String(shell.identity.value.id) : (shell.identity.value?.name ?? '')
  const initialized = useRef(false)
  const prevIdentity = useRef(identityKey)
  // A conversation asked for elsewhere (a notice of a waiting approval) opens here.
  useEffect(() => {
    const asked = takeAssistantSession()
    if (asked) {
      initialized.current = true
      conversation.open(asked)
    }
    // Only the request made while the panel was closed; later ones arrive below.
  }, [])
  useAssistantSessionRequests(useCallback((id: string) => {
    takeAssistantSession()
    initialized.current = true
    setHistoryOpen(false)
    conversation.open(id)
  }, [conversation]))
  const { chat, sessions, thread, prompt } = conversation
  useEffect(() => {
    const previous = prevIdentity.current
    if (previous !== identityKey) {
      prevIdentity.current = identityKey
      if (previous) {
        initialized.current = false
        setHistoryOpen(false)
        conversation.reset()
      }
    }
  }, [identityKey, conversation])
  // Open the signed-in user's most recent conversation by default once the list loads,
  // unless they already picked/started one or clicked New.
  useEffect(() => {
    if (initialized.current || sessions.loading)
      return
    if (conversation.sessionId || chat.streaming || chat.messages.length > 0) {
      initialized.current = true
      return
    }
    initialized.current = true
    if (sessions.sessions.length > 0)
      conversation.open(sessions.sessions[0]!.id)
  }, [sessions.loading, sessions.sessions, conversation.sessionId, chat.streaming, chat.messages.length, conversation.open])
  // Navigating to a different page offers the new page chip again when shareContext is on.
  const prevPath = useRef(pathname)
  useEffect(() => {
    if (prevPath.current !== pathname) {
      prevPath.current = pathname
      setShared(shareContext)
    }
  }, [pathname, shareContext])
  // The current page (when shared) and items registered with useAssistantContext join
  // the composer's removable @tag chips: navigating replaces the page chip, and removing
  // it turns off sharing for the current page until the reader navigates elsewhere.
  const registered = useAssistantContextItems()
  const desired = useMemo<AgentContextItem[]>(
    () => [...(shared ? [pageItem] : []), ...registered],
    [shared, pageItem, registered],
  )
  const offered = useRef(new Set<string>())
  const latest = useRef(prompt)
  latest.current = prompt
  useEffect(() => {
    const { context: picked, onContextChange } = latest.current
    const ids = new Set(desired.map(item => item.id))
    const kept = picked.filter(item => ids.has(item.id) || !offered.current.has(item.id))
    const added = desired.filter(item => !offered.current.has(item.id) && !kept.some(entry => entry.id === item.id))
    for (const id of offered.current) {
      if (!ids.has(id))
        offered.current.delete(id)
    }
    for (const item of added)
      offered.current.add(item.id)
    if (added.length || kept.length !== picked.length)
      onContextChange([...added, ...kept])
  }, [desired])
  // Sending or starting over clears the picked references; what is still active
  // (the shared current page + registered items) is offered again for the next message.
  const offerAgain = (): void => {
    offered.current = new Set(desired.map(item => item.id))
    if (desired.length)
      prompt.onContextChange([...desired])
  }

  return (
    <LumiAssistantPanelInner
      {...(title ? { title } : {})}
      {...(placeholder ? { placeholder } : {})}
      messages={thread.messages}
      streaming={chat.streaming}
      onStop={prompt.onStop}
      draft={conversation.draft}
      onDraftChange={conversation.setDraft}
      onSend={(text) => {
        initialized.current = true
        conversation.send(text)
        // A message that was not accepted keeps its references.
        if (chat.session.getSnapshot().status === 'submitted')
          offerAgain()
      }}
      references={prompt.context}
      onReferencesChange={(next) => {
        if (shared && !next.some(item => item.id === pageItem.id))
          setShared(false)
        prompt.onContextChange(next)
      }}
      composer={{
        ...(prompt.mentions ? { mentions: prompt.mentions, mentionPicker: prompt.mentionPicker } : {}),
        ...(prompt.commands ? { commands: prompt.commands } : {}),
        onCommand: prompt.onCommand,
        approvalMode: prompt.approvalMode,
        onApprovalModeChange: prompt.onApprovalModeChange,
      }}
      {...(suggestions && !chat.messages.length
        ? { suggestions, onSuggestion: (key: string) => {
            initialized.current = true
            const item = suggestions.find(entry => entry.key === key)
            conversation.send(item?.prompt ?? item?.label ?? key)
            if (chat.session.getSnapshot().status === 'submitted')
              offerAgain()
          } }
        : {})}
      onNew={() => {
        initialized.current = true
        setHistoryOpen(false)
        conversation.reset()
        offerAgain()
      }}
      onClose={shell.assistant.toggle}
      history={{
        open: historyOpen,
        onToggle: () => setHistoryOpen(!historyOpen),
        items: sessions.sessions.map(session => ({
          key: session.id,
          label: session.title,
          onSelect: () => {
            setHistoryOpen(false)
            conversation.open(session.id)
          },
        })),
      }}
      thread={{
        onApprove: thread.onApprove,
        onReject: thread.onReject,
        onAnswer: thread.onAnswer,
        onSkip: thread.onSkip,
        onRegenerate: thread.onRegenerate,
        onEditMessage: thread.onEditMessage,
        onSuggestion: thread.onSuggestion,
      }}
    />
  )
}
