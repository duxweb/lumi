import type { StateStore } from '@json-render/core'
import {
  createHttpClient,
  createLumi,
  createSimpleDataProvider,
  formatAgentStream,
  LumiProvider,
  lumiRegistry,
  useAgentChat,
  validateDocument,
} from '@duxweb/lumi'
import { uiRegistry } from '@duxweb/lumi-ui'
import { uiComponentDefinitions } from '@duxweb/lumi-ui/catalog'
import { lumiActionDefinitions, lumiComponentDefinitions } from '@duxweb/lumi/catalog'
import { createStateStore, defineCatalog } from '@json-render/core'
import { Renderer } from '@json-render/react'
import { schema } from '@json-render/react/schema'
import { QueryClient } from '@tanstack/react-query'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
// @vitest-environment jsdom
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LumiAdminShellProvider } from '../../src/react/components/ShellContext.js'
import { LumiAgentPanelInner } from '../../src/react/pages/LumiAgentPanelInner.js'

const catalog = defineCatalog(schema, {
  components: { ...uiComponentDefinitions, ...lumiComponentDefinitions },
  actions: lumiActionDefinitions,
})
const registry = { ...uiRegistry, ...lumiRegistry }
const roots: ReturnType<typeof createRoot>[] = []
afterEach(async () => {
  await act(async () => {
    roots.splice(0).forEach(root => root.unmount())
  })
  vi.unstubAllGlobals()
  document.body.replaceChildren()
})

const spec = {
  root: 'session',
  elements: {
    session: {
      type: 'AgentSession',
      props: { statePath: '/chat', endpoint: '/agent/chat', sessionId: { $state: '/current' }, resource: 'agent-sessions' },
      children: ['send', 'approve'],
    },
    send: {
      type: 'Button',
      props: { label: 'Send' },
      children: [],
      on: { press: { action: 'agentSend', params: { session: '/chat', text: { $state: '/input' }, clear: ['/input'] } } },
    },
    approve: {
      type: 'Button',
      props: { label: 'Approve' },
      children: [],
      on: { press: { action: 'agentEvent', params: { session: '/chat', event: { type: 'approve', partId: 'ap1' } } } },
    },
  },
}

function mount(store: StateStore, dataProvider: Record<string, unknown>) {
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  roots.push(root)
  const context = createLumi({ dataProvider: dataProvider as never, agent: { headers: { Authorization: 'token' } } })
  return {
    host,
    render: () => act(async () => root.render(
      <LumiProvider context={context} registry={registry} store={store} queryClient={new QueryClient()}>
        <Renderer registry={registry} spec={spec as never} />
      </LumiProvider>,
    )),
    press: (label: string) => act(async () => {
      [...host.querySelectorAll('button')].find(button => button.textContent === label)!.click()
    }),
  }
}

describe('agentSession', () => {
  it('validates as a native Spec', () => {
    expect(validateDocument(spec, catalog)).toMatchObject({ valid: true })
  })

  it('loads a conversation, sends from page state, clears the box and continues after an approval', async () => {
    const bodies: Record<string, unknown>[] = []
    const replies = [
      [
        { type: 'start', messageId: 'a2' },
        { type: 'text-start', id: 't' },
        { type: 'text-delta', id: 't', delta: 'Remind 3 customers?' },
        { type: 'text-end', id: 't' },
        { type: 'data-approval', id: 'ap1', data: { title: 'Send reminders', status: 'pending' } },
        { type: 'finish' },
      ],
      [{ type: 'data-approval', id: 'ap1', data: { title: 'Send reminders', status: 'approved' } }, { type: 'finish' }],
    ]
    const fetch = vi.fn(async (_url: string, init: RequestInit) => {
      bodies.push(JSON.parse(init.body as string))
      return new Response(formatAgentStream(replies[bodies.length - 1] as never))
    })
    vi.stubGlobal('fetch', fetch)
    const getOne = vi.fn(async () => ({ data: { id: 's1', messages: [{ id: 'u1', role: 'user', parts: [{ type: 'text', text: 'Earlier' }] }] } }))
    const getList = vi.fn(async () => ({ data: [], total: 0 }))
    const store = createStateStore({ current: 's1', input: 'Remind late customers' })
    const view = mount(store, { getList, getOne, create: vi.fn(), update: vi.fn(), deleteOne: vi.fn(), getApiUrl: () => 'http://api.test' })
    await view.render()
    await act(async () => {
      await vi.waitFor(() => expect(store.get('/chat')).toMatchObject({ status: 'ready' }))
    })
    expect(getOne).toHaveBeenCalledWith(expect.objectContaining({ resource: 'agent-sessions', id: 's1' }))
    expect(store.get('/chat')).toMatchObject({ id: 's1', status: 'ready', streaming: false, messages: [{ id: 'u1' }] })

    await view.press('Send')
    expect(store.get('/input')).toBe('')
    await act(async () => {
      await vi.waitFor(() => expect(store.get('/chat')).toMatchObject({ status: 'ready', messages: expect.arrayContaining([expect.objectContaining({ id: 'a2' })]) }))
    })
    expect(fetch.mock.calls[0]![0]).toBe('http://api.test/agent/chat')
    expect(fetch.mock.calls[0]![1].headers).toMatchObject({ Authorization: 'token' })
    expect(bodies[0]).toMatchObject({ id: 's1', trigger: 'submit-message' })
    expect((bodies[0]!.messages as unknown[]).length).toBe(2)
    const chat = store.get('/chat') as { messages: { id: string, parts: { type: string, status?: string }[] }[], status: string }
    expect(chat.status).toBe('ready')
    expect(chat.messages.at(-1)).toMatchObject({ id: 'a2', parts: [{ type: 'text', text: 'Remind 3 customers?' }, { type: 'approval', status: 'pending' }] })

    // An empty box sends nothing.
    await view.press('Send')
    expect(fetch).toHaveBeenCalledTimes(1)

    await view.press('Approve')
    await act(async () => {
      await vi.waitFor(() => expect(bodies).toHaveLength(2))
    })
    expect(bodies[1]).toMatchObject({ trigger: 'approval-response', messageId: 'a2' })
    expect((store.get('/chat') as typeof chat).messages.at(-1)!.parts[1]).toMatchObject({ status: 'approved' })
  })
})

it('isolates history and the request client when the reader changes', async () => {
  let finish!: (result: unknown) => void
  const getOne = vi.fn(() => new Promise((resolve) => {
    finish = resolve
  }))
  const context = createLumi({ dataProvider: { getList: vi.fn(), getOne } as never })
  const client = new QueryClient()
  const invalidate = vi.spyOn(client, 'invalidateQueries')
  const accepted = vi.fn()
  const fetch = vi.fn(async () => new Response(formatAgentStream([
    { type: 'tool-input-available', toolCallId: 'c', toolName: 'orders.save', input: {} },
    { type: 'tool-output-available', toolCallId: 'c', output: {} },
    { type: 'finish' },
  ])))
  vi.stubGlobal('fetch', fetch)
  let chat!: ReturnType<typeof useAgentChat>
  function Probe() {
    chat = useAgentChat({ sessionId: 'same', resource: 'sessions', ui: false })
    return null
  }
  const root = createRoot(document.createElement('div'))
  roots.push(root)
  await act(async () => root.render(<LumiProvider context={context} queryClient={client} registry={{}}><Probe /></LumiProvider>))
  expect(chat.loading).toBe(true)
  expect(await chat.send({ text: 'Too early' }, accepted)).toBe(false)
  expect(accepted).not.toHaveBeenCalled()
  expect(fetch).not.toHaveBeenCalled()
  await act(async () => finish({ data: { messages: [{ id: 'old', role: 'user', parts: [] }] } }))
  expect(chat.messages[0]?.id).toBe('old')
  await act(async () => {
    const sending = chat.send({ text: 'Save' }, accepted)
    expect(await chat.send({ text: 'Duplicate' }, accepted)).toBe(false)
    await sending
  })
  expect(accepted).toHaveBeenCalledOnce()
  expect(invalidate).toHaveBeenCalledOnce()
  await act(async () => context.session.advance())
  expect(chat.messages).toEqual([])
  expect(getOne).toHaveBeenCalledTimes(2)
  await act(async () => finish({ data: { messages: [{ id: 'new', role: 'user', parts: [] }] } }))
  expect(chat.messages.map(message => message.id)).toEqual(['new'])
  client.clear()
})

it('agent endpoint should join a relative API root exactly once', async () => {
  const urls: string[] = []
  const http = createHttpClient({ fetcher: (async (url: string) => {
    urls.push(url)
    return new Response('data: {"type":"finish"}\n\ndata: [DONE]\n\n')
  }) as typeof fetch })
  const context = createLumi({ dataProvider: createSimpleDataProvider({ apiUrl: '/api', http }) })
  const client = new QueryClient()
  let chat!: ReturnType<typeof useAgentChat>
  function Probe() {
    chat = useAgentChat({ ui: false })
    return null
  }
  const root = createRoot(document.createElement('div'))
  try {
    await act(async () => root.render(<LumiProvider context={context} queryClient={client} registry={{}}><Probe /></LumiProvider>))
    await act(async () => {
      await chat.send({ text: 'Hello' })
    })
    expect(urls).toEqual(['/api/agent/chat'])
  }
  finally {
    await act(async () => root.unmount())
    client.clear()
  }
})

it('opens the latest session by default and stays empty after clicking New', async () => {
  const getList = vi.fn().mockResolvedValue({
    data: [
      { id: 'latest-1', title: 'Most recent chat' },
      { id: 'older-2', title: 'Older chat' },
    ],
    total: 2,
  })
  const getOne = vi.fn().mockResolvedValue({
    data: {
      id: 'latest-1',
      title: 'Most recent chat',
      messages: [
        { id: 'u1', role: 'user', parts: [{ type: 'text', text: 'Previous question' }] },
        { id: 'a1', role: 'assistant', parts: [{ type: 'text', text: 'Previous answer' }] },
      ],
    },
  })
  const context = createLumi({
    dataProvider: {
      getList,
      getOne,
      create: vi.fn(),
      update: vi.fn(),
      deleteOne: vi.fn(),
    },
  })
  const client = new QueryClient()

  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  roots.push(root)
  try {
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/ai/assistants']}>
          <LumiProvider context={context} queryClient={client} registry={registry}>
            <LumiAdminShellProvider app={{ id: 'test', title: 'Admin' }} menu={[]} context={context}>
              <LumiAgentPanelInner endpoint="/api/admin/ai/chat" />
            </LumiAdminShellProvider>
          </LumiProvider>
        </MemoryRouter>,
      )
    })
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 20))
    })
    expect(getOne).toHaveBeenCalledWith(expect.objectContaining({ resource: 'agent-sessions', id: 'latest-1' }))
    expect(container.textContent).toContain('Previous answer')
    // Current page is rendered as an @tag chip in the composer, without a separate top viewing bar.
    expect(container.querySelector('[data-slot="context-viewing"]')).toBeNull()
    expect(container.querySelector('[data-slot="prompt-input"] [data-slot="context-chip"]')?.textContent).toContain('@Admin')

    const newBtn = container.querySelector<HTMLButtonElement>('button[aria-label="New conversation"]')!
    expect(newBtn).toBeTruthy()
    await act(async () => {
      newBtn.click()
      await new Promise(resolve => setTimeout(resolve, 20))
    })
    expect(container.textContent).not.toContain('Previous answer')
    expect(getOne).toHaveBeenCalledTimes(1)
  }
  finally {
    container.remove()
    client.clear()
  }
})

it('populates the @ mention picker with admin menu pages and merges extra mention tabs', async () => {
  const context = createLumi({
    dataProvider: {
      getList: vi.fn().mockResolvedValue({ data: [], total: 0 }),
      getOne: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      deleteOne: vi.fn(),
    },
  })
  const client = new QueryClient()
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  roots.push(root)
  try {
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/ai/assistants']}>
          <LumiProvider context={context} queryClient={client} registry={registry}>
            <LumiAdminShellProvider
              app={{ id: 'test', title: 'Admin' }}
              menu={[
                { type: 'page', name: 'ai.assistants', label: 'Assistants', path: '/ai/assistants' },
                { type: 'page', name: 'system.settings', label: 'Settings', path: '/system/settings' },
              ]}
              context={context}
            >
              <LumiAgentPanelInner
                endpoint="/api/admin/ai/chat"
                mentions={{
                  types: [{ value: 'users', label: 'Users' }],
                  options: [{ value: 42, label: 'Alice', type: 'users' }],
                }}
              />
            </LumiAdminShellProvider>
          </LumiProvider>
        </MemoryRouter>,
      )
    })
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 20))
    })
    const mentionBtn = container.querySelector<HTMLButtonElement>('button[aria-label="Reference a page or record"]')
    expect(mentionBtn).toBeTruthy()
    await act(async () => {
      mentionBtn!.click()
      for (let i = 0; i < 50; i++) {
        await new Promise(resolve => setTimeout(resolve, 20))
        if (document.querySelectorAll('[data-slot="prompt-mention"] [role="tab"]').length > 0)
          break
      }
    })
    const picker = document.querySelector('[data-slot="prompt-mention"]')
    expect(picker).toBeTruthy()
    const tabs = Array.from(picker!.querySelectorAll('[role="tab"]')).map(el => el.textContent)
    expect(tabs).toEqual(['Pages', 'Users'])
    const options = Array.from(picker!.querySelectorAll('[role="option"]')).map(el => el.textContent)
    expect(options.some(text => text?.includes('Settings'))).toBe(true)
  }
  finally {
    container.remove()
    client.clear()
  }
})
