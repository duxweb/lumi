import { useEffect } from 'react'

const EVENT = 'lumi:assistant-session'

let pending: string | undefined

/**
 * Opens a conversation in the assistant panel from anywhere, such as a notice
 * that an agent waits for approval. The shell opens the panel if it is
 * closed; the panel, once mounted, switches to the conversation.
 */
export function requestAssistantSession(id: string): void {
  if (!id)
    return
  pending = id
  window.dispatchEvent(new CustomEvent(EVENT, { detail: id }))
}

/** Takes the conversation asked for while the panel was closed, once. */
export function takeAssistantSession(): string | undefined {
  const id = pending
  pending = undefined
  return id
}

/** Calls `onRequest` for each conversation asked for while mounted. */
export function useAssistantSessionRequests(onRequest: (id: string) => void): void {
  useEffect(() => {
    const listener = (event: Event): void => onRequest((event as CustomEvent<string>).detail)
    window.addEventListener(EVENT, listener)
    return () => window.removeEventListener(EVENT, listener)
  }, [onRequest])
}
