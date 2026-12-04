import type { LiveEvent } from '@duxweb/lumi'
import type { ActionHandler } from '@json-render/core'
import type { ReactElement } from 'react'
import { useInvalidate, useNotify, useSubscription, useToast } from '@duxweb/lumi'
import { useAdminHandlers } from './actions.js'

/**
 * A listener an admin extension registers for realtime messages on a channel,
 * e.g. `{ channel: 'ai/sessions', onLiveEvent: event => … }`. Resources need
 * none: their lists and records refetch on their `resources/<name>` channel.
 */
export interface AdminRealtimeListener {
  channel: string
  types?: readonly string[]
  onLiveEvent: (event: LiveEvent) => void
}

/** One action a realtime message on the `admin` channel runs, as a JSON page action. */
interface RealtimeAction {
  action: string
  params?: Record<string, unknown>
}

function Listener({ listener }: { listener: AdminRealtimeListener }): null {
  useSubscription({ channel: listener.channel, ...(listener.types ? { types: listener.types } : {}), onLiveEvent: listener.onLiveEvent })
  return null
}

/**
 * Wires the admin's realtime stream to what it should do: actions the backend
 * sends on the `admin` channel run like JSON page actions (`toast`, `notify`,
 * `invalidate`, `navigate`, `openDrawer`, and every handler extensions add),
 * and extensions' listeners hear their channels. Renders nothing.
 */
export function AdminRealtime({ handlers, listeners }: { handlers?: Record<string, ActionHandler>, listeners?: readonly AdminRealtimeListener[] }): ReactElement {
  const admin = useAdminHandlers(handlers)
  const toast = useToast()
  const notify = useNotify()
  const invalidate = useInvalidate()
  useSubscription({
    channel: 'admin',
    types: ['actions'],
    onLiveEvent: (event) => {
      const actions = (event.payload as { actions?: RealtimeAction[] } | undefined)?.actions ?? []
      for (const item of actions) {
        const params = item.params ?? {}
        try {
          if (item.action === 'toast')
            toast.open(params as unknown as Parameters<typeof toast.open>[0])
          else if (item.action === 'notify')
            notify.open(params as unknown as Parameters<typeof notify.open>[0])
          else if (item.action === 'invalidate')
            void invalidate(params as Parameters<typeof invalidate>[0])
          else if (admin[item.action])
            void admin[item.action]!(params)
          else
            console.warn(`[lumi-admin] a realtime message asked for the unknown action "${item.action}"`)
        }
        catch (error) {
          console.warn(`[lumi-admin] the realtime action "${item.action}" failed`, error)
        }
      }
    },
  })
  return <>{(listeners ?? []).map((listener, index) => <Listener key={`${listener.channel}:${index}`} listener={listener} />)}</>
}
