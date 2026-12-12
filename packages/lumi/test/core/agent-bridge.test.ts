import type { AgentClientTool, AgentPageHandle, AgentPageSpec, AgentUiRoute } from '../../src/core/agent/bridge.js'
import type { AgentRequest, AgentTransport } from '../../src/core/agent/session.js'
import type { AgentChunk } from '../../src/core/agent/stream.js'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { compactAgentState, createAgentBridge, describeAgentElements } from '../../src/core/agent/bridge.js'
import { createAgentSession } from '../../src/core/agent/session.js'

const spec: AgentPageSpec = {
  root: 'page',
  elements: {
    page: { type: 'Page', props: { title: 'Orders' }, children: ['filters', 'table', 'form', 'note'] },
    filters: { type: 'Filters', props: { value: { $bindState: '/filters' }, schema: { fields: [{ field: 'q', label: { $t: 'Search' }, widget: 'search' }] } } },
    table: { type: 'Table', props: { resource: 'orders', selectedKeys: { $bindState: '/selection' }, columns: [{ field: 'no', label: 'No.' }] } },
    form: { type: 'Form', props: { statePath: '/draft', title: 'New note' }, on: { submit: { action: 'create', params: { resource: 'notes' } } } },
    note: { type: 'Text', props: { text: 'Plain' } },
    refresh: { type: 'Button', props: { label: 'Refresh' }, on: { press: [{ action: 'invalidate' }, { action: 'toast' }] } },
    archive: { type: 'Button', props: { label: 'Archive' }, on: { press: { action: 'setState', confirm: { title: 'Sure?' } } } },
  },
}

function mount(overrides: Partial<AgentPageHandle> = {}) {
  const state: Record<string, unknown> = { filters: { status: 'paid' }, selection: [], draft: { title: '' } }
  const fired: string[] = []
  const handle: AgentPageHandle = {
    id: 'p1',
    title: 'Orders',
    spec,
    // Like the StateStore, each read is its own value: later changes do not reach an earlier one.
    getState: () => ({ ...state }),
    setState: (path, value) => {
      state[path.slice(1).split('/')[0]!] = path.split('/').length > 2 ? { ...(state[path.split('/')[1]!] as object), [path.split('/')[2]!]: value } : value
    },
    trigger: async (element, event) => {
      fired.push(`${element}.${event}`)
    },
    ...overrides,
  }
  return { handle, state, fired }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('agent bridge', () => {
  it('describes the elements with bound state or events, labelled and with what they work on', () => {
    const elements = describeAgentElements(spec, key => `T:${key}`)
    expect(elements.map(element => element.id)).toEqual(['filters', 'table', 'form', 'refresh', 'archive'])
    expect(elements[0]).toEqual({ id: 'filters', type: 'Filters', bind: { value: '/filters' }, info: { fields: [{ field: 'q', label: 'T:Search', widget: 'search' }] } })
    expect(elements[1]).toMatchObject({ bind: { selectedKeys: '/selection' }, info: { resource: 'orders', columns: [{ field: 'no', label: 'No.' }] } })
    // Events that change data are listed apart: the front end only fills and points.
    expect(elements[2]).toMatchObject({ label: 'New note', bind: { statePath: '/draft' }, writes: ['submit'] })
    expect(elements[2]!.events).toBeUndefined()
    expect(elements[3]).toMatchObject({ id: 'refresh', events: ['press'] })
    expect(elements[4]).toMatchObject({ id: 'archive', writes: ['press'] })
  })

  it('shortens long lists, text and deep values in the page state', () => {
    const compact = compactAgentState({ rows: Array.from({ length: 12 }, (_, index) => index), text: 'x'.repeat(320), deep: { a: { b: { c: { d: { e: { f: 1 } } } } } } }) as Record<string, unknown>
    expect(compact.rows).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, '…2 more'])
    expect(String(compact.text)).toHaveLength(301)
    expect(JSON.stringify(compact.deep)).toContain('"{…}"')
  })

  it('snapshots the route, the routes and the page in front, and forgets a page once unmounted', () => {
    const bridge = createAgentBridge()
    const routes: AgentUiRoute[] = [{ path: '/orders', title: 'Orders' }, { path: '/notes', title: 'Notes' }]
    bridge.registerNavigation({ current: () => routes[0], routes: () => routes, navigate: () => {} })
    const { handle } = mount()
    const off = bridge.registerPage(handle)
    const snapshot = bridge.snapshot()
    expect(snapshot).toMatchObject({ route: routes[0], routes, approvalMode: 'ask', page: { id: 'p1', title: 'Orders', state: { filters: { status: 'paid' } } } })
    expect(snapshot.page!.elements).toHaveLength(5)
    expect(bridge.toolDefinitions().map(tool => tool.name)).toEqual(['ui_navigate', 'ui_set_state', 'ui_highlight', 'ui_snapshot', 'ui_trigger', 'ui_click', 'ui_fill'])
    off()
    expect(bridge.snapshot().page).toBeUndefined()
  })

  it('sets only bound paths or below, and fires only light events', async () => {
    const bridge = createAgentBridge()
    const { handle, state, fired } = mount()
    bridge.registerPage(handle)
    const tools = bridge.tools()
    expect(await tools.ui_set_state!.execute({ path: '/filters/q', value: '1042' })).toEqual({ set: '/filters/q', value: '1042' })
    expect(state.filters).toEqual({ status: 'paid', q: '1042' })
    expect(() => tools.ui_set_state!.execute({ path: '/secret', value: 1 })).toThrow('/secret is not bound')
    await tools.ui_trigger!.execute({ element: 'refresh', event: 'press' })
    expect(fired).toEqual(['refresh.press'])
    // Saving, deleting or anything with a confirm is the reader's or a backend tool's.
    await expect(tools.ui_trigger!.execute({ element: 'form', event: 'submit' })).rejects.toThrow('changes data')
    await expect(tools.ui_trigger!.execute({ element: 'archive', event: 'press' })).rejects.toThrow('changes data')
    await expect(tools.ui_trigger!.execute({ element: 'note', event: 'press' })).rejects.toThrow('note has no press event')
    expect(fired).toEqual(['refresh.press'])
    expect(tools.ui_trigger!.approval).toBeUndefined()
  })

  it('exposes ListPage filterFields, views and search bindings for ui_set_state', () => {
    const state: Record<string, unknown> = { list: {} }
    const spec = {
      root: 'list',
      elements: {
        list: {
          type: 'ListPage',
          props: {
            resource: 'administrators',
            title: 'Administrators',
            statePath: '/list',
            views: [{ name: 'enabled', label: 'Enabled' }],
            filterFields: [{ field: 'role_id', label: 'Role', widget: 'select', source: { resource: 'roles' } }],
          },
        },
      },
    }
    const bridge = createAgentBridge()
    bridge.registerPage({
      id: 'admins',
      title: 'Administrators',
      spec,
      getState: () => state,
      setState: (path, value) => {
        const parts = path.split('/').slice(1)
        let target: Record<string, unknown> = state
        for (const segment of parts.slice(0, -1))
          target = (target[segment] = (target[segment] as Record<string, unknown>) ?? {}) as Record<string, unknown>
        target[parts.at(-1)!] = value
      },
      trigger: async () => {},
    })
    const snapshot = bridge.snapshot()
    const listEl = snapshot.page!.elements.find(el => el.id === 'list')
    expect(listEl?.bind).toMatchObject({ statePath: '/list', filters: '/list/filters', view: '/list/view', keyword: '/list/keyword' })
    expect(listEl?.info).toMatchObject({
      resource: 'administrators',
      searchField: 'keyword',
      views: [{ name: 'enabled', label: 'Enabled' }],
      filterFields: [{ field: 'role_id', label: 'Role', widget: 'select', resource: 'roles' }],
    })
    const tools = bridge.tools()
    expect(tools.ui_set_state!.execute({ path: '/list/filters/role_id', value: 1 })).toEqual({ set: '/list/filters/role_id', value: 1 })
    expect(tools.ui_set_state!.execute({ path: '/list/view', value: 'enabled' })).toEqual({ set: '/list/view', value: 'enabled' })
    expect(tools.ui_set_state!.execute({ path: '/list/keyword', value: 'admin' })).toEqual({ set: '/list/keyword', value: 'admin' })
    expect(state.list).toEqual({ filters: { role_id: 1 }, view: 'enabled', keyword: 'admin' })
  })

  it('refuses calls meant for a page the reader has left', async () => {
    const bridge = createAgentBridge()
    bridge.registerPage(mount().handle)
    bridge.snapshot()
    const { handle, state } = mount({ id: 'p2' })
    bridge.registerPage(handle)
    expect(() => bridge.tools().ui_set_state!.execute({ path: '/filters/q', value: 'x' })).toThrow('another page')
    await expect(bridge.tools().ui_trigger!.execute({ element: 'refresh', event: 'press' })).rejects.toThrow('another page')
    expect(state.filters).toEqual({ status: 'paid' })
    // The next request shows the new page, and calls answering it land.
    bridge.snapshot()
    expect(bridge.tools().ui_set_state!.execute({ path: '/filters/q', value: 'x' })).toMatchObject({ value: 'x' })
  })

  it('keeps what the reader changed since the snapshot and the field they are typing in', () => {
    let focused: string | undefined
    const bridge = createAgentBridge()
    const { handle, state } = mount({ focused: () => focused })
    bridge.registerPage(handle)
    state.draft = { title: '', note: '' }
    bridge.snapshot()
    // While the agent thinks, the reader filters by status and types a title.
    state.filters = { status: 'late' }
    state.draft = { title: 'Mine', note: '' }
    const tools = bridge.tools()
    expect(tools.ui_set_state!.execute({ path: '/filters', value: { status: 'paid', q: '1042' } })).toEqual({
      set: '/filters',
      value: { status: 'late', q: '1042' },
      kept: ['/filters/status'],
      note: expect.any(String),
    })
    expect(tools.ui_set_state!.execute({ path: '/draft/title', value: 'Agent' })).toMatchObject({ value: 'Mine', kept: ['/draft/title'] })
    // A field in focus stays the reader's even before they type.
    focused = 'note'
    expect(tools.ui_set_state!.execute({ path: '/draft', value: { title: 'Mine', note: 'Agent note' } })).toMatchObject({ value: { title: 'Mine', note: '' }, kept: ['/draft/note'] })
    focused = undefined
    // The agent's own earlier write is not mistaken for the reader's.
    expect(tools.ui_set_state!.execute({ path: '/filters/q', value: '1047' })).toEqual({ set: '/filters/q', value: '1047' })
    expect(tools.ui_set_state!.execute({ path: '/draft/note', value: 'Agent note' })).toEqual({ set: '/draft/note', value: 'Agent note' })
  })

  it('waits for the next page after navigating so the reply sees it', async () => {
    let path = '/orders'
    const bridge = createAgentBridge()
    bridge.registerNavigation({
      current: () => ({ path }),
      routes: () => [],
      navigate: (next) => {
        setTimeout(() => {
          path = next
          bridge.registerPage({ ...mount().handle, id: 'p2', title: 'Notes' })
        }, 120)
      },
    })
    bridge.registerPage(mount().handle)
    expect(await bridge.tools().ui_navigate!.execute({ path: '/notes' })).toMatchObject({
      opened: '/notes',
      title: 'Notes',
      route: { path: '/notes' },
      page: { id: 'p2', title: 'Notes' },
    })
    // Navigation refreshes the seen page so follow-up ui_set_state lands immediately.
    expect(bridge.tools().ui_set_state!.execute({ path: '/filters/q', value: 'hello' })).toEqual({ set: '/filters/q', value: 'hello' })
    expect(bridge.snapshot().page?.id).toBe('p2')
    await expect(bridge.tools().ui_navigate!.execute({ path: 'notes' })).rejects.toThrow('Cannot open notes')
  })

  it('says so when a move is held, e.g. by unsaved changes', async () => {
    vi.useFakeTimers()
    const bridge = createAgentBridge()
    bridge.registerNavigation({ current: () => ({ path: '/orders/7/edit' }), routes: () => [], navigate: () => {} })
    bridge.registerPage(mount().handle)
    const moved = bridge.tools().ui_navigate!.execute({ path: '/orders' }) as Promise<unknown>
    const outcome = expect(moved).rejects.toThrow('did not open')
    await vi.advanceTimersByTimeAsync(2000)
    await outcome
    vi.useRealTimers()
  })

  it('passes references to the open conversation, keeping them until one listens', () => {
    const bridge = createAgentBridge()
    bridge.reference([{ id: 'row:1', label: 'Lamp', kind: 'record', data: { id: 1 } }])
    const heard: string[][] = []
    const off = bridge.onReference(items => heard.push(items.map(item => item.label)))
    expect(heard).toEqual([['Lamp']])
    bridge.reference([{ id: 'row:2', label: 'Shade' }])
    bridge.reference([])
    expect(heard).toEqual([['Lamp'], ['Shade']])
    off()
  })

  it('points at rows or controls through the page and reports the workspace read only', () => {
    const highlight = vi.fn()
    const flash = vi.fn((label: string) => label === 'Refresh')
    const bridge = createAgentBridge()
    bridge.registerNavigation({ current: () => ({ path: '/orders' }), routes: () => [], navigate: () => {}, workspace: () => ({ value: 'north', label: 'North store' }) })
    bridge.registerPage(mount({ highlight, flash }).handle)
    expect(bridge.snapshot().workspace).toEqual({ value: 'north', label: 'North store' })
    const tool = bridge.tools().ui_highlight!
    expect(tool.execute({ keys: [1042, '1047', null] })).toEqual({ highlighted: [1042, '1047'] })
    expect(highlight).toHaveBeenCalledWith([1042, '1047'])
    expect(tool.execute({ element: 'refresh' })).toEqual({ highlighted: 'refresh' })
    expect(flash).toHaveBeenCalledWith('Refresh')
    expect(() => tool.execute({ element: 'archive' })).toThrow('not on screen')
    expect(tool.approval).toBeUndefined()
    bridge.registerPage(mount().handle)
    bridge.snapshot()
    expect(() => tool.execute({ keys: [1] })).toThrow('Nothing to highlight')
  })

  it('keeps the approval mode between visits', () => {
    const store = new Map<string, string>()
    vi.stubGlobal('localStorage', { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => store.set(key, value) })
    const bridge = createAgentBridge({ storageKey: 'mode' })
    const listener = vi.fn()
    bridge.subscribe(listener)
    bridge.setApprovalMode('auto')
    expect(listener).toHaveBeenCalledTimes(1)
    expect(store.get('mode')).toBe('auto')
    expect(createAgentBridge({ storageKey: 'mode' }).getApprovalMode()).toBe('auto')
    // Blocked storage leaves the default, and is not touched until the mode is read.
    const getItem = vi.fn(() => {
      throw new Error('blocked')
    })
    vi.stubGlobal('localStorage', { getItem, setItem: getItem })
    const blocked = createAgentBridge({ storageKey: 'mode', approvalMode: 'auto' })
    expect(getItem).not.toHaveBeenCalled()
    expect(blocked.getApprovalMode()).toBe('auto')
    blocked.setApprovalMode('ask')
    expect(blocked.getApprovalMode()).toBe('ask')
  })
})

describe('agent session client tools', () => {
  function setup(mode: 'ask' | 'auto', after: AgentChunk[] = [{ type: 'text-start', id: 't2' }, { type: 'text-delta', id: 't2', delta: 'Done.' }, { type: 'finish' }]) {
    const ran: unknown[] = []
    // A host's own client tool that wants the reader's go-ahead.
    const tools: Record<string, AgentClientTool> = {
      print_labels: {
        description: 'Print shipping labels on the local printer.',
        inputSchema: { type: 'object' },
        execute: (input) => {
          ran.push(input)
          return { printed: 2 }
        },
        approval: () => ({ title: 'Print 2 labels', tone: 'warning' }),
      },
    }
    const replies: AgentChunk[][] = [
      [
        { type: 'start', messageId: 'a1' },
        { type: 'tool-input-available', toolCallId: 'c1', toolName: 'print_labels', input: { ids: [7, 8] } },
        { type: 'finish', finishReason: 'tool-calls' },
      ],
      after,
    ]
    const requests: AgentRequest[] = []
    const transport: AgentTransport = {
      async send(request) {
        requests.push(structuredClone({ ...request, signal: undefined }) as unknown as AgentRequest)
        const reply = replies[requests.length - 1] ?? []
        return (async function* () {
          yield* reply
        })()
      },
    }
    const session = createAgentSession({ transport, clientTools: () => tools, approvalMode: () => mode })
    return { session, requests, ran }
  }

  it('asks first in ask mode, runs the call once approved and goes on with its output', async () => {
    const { session, requests, ran } = setup('ask')
    await session.send({ text: 'Print them' })
    await vi.waitFor(() => expect(session.getSnapshot().messages[1]!.parts.some(part => part.type === 'approval')).toBe(true))
    const card = session.getSnapshot().messages[1]!.parts.find(part => part.type === 'approval')!
    expect(card).toMatchObject({ id: 'client:c1', toolCallId: 'c1', status: 'pending', client: true, title: 'Print 2 labels' })
    expect(ran).toEqual([])
    expect(requests).toHaveLength(1)
    expect(await session.approve('client:c1', true)).toBe(true)
    await vi.waitFor(() => expect(requests).toHaveLength(2))
    expect(ran).toEqual([{ ids: [7, 8] }])
    expect(requests[1]).toMatchObject({ trigger: 'tool-output', messageId: 'a1' })
    expect(requests[1]!.messages.at(-1)!.parts.find(part => part.type === 'tool-call')).toMatchObject({ status: 'success', output: { printed: 2 } })
    await vi.waitFor(() => expect(session.getSnapshot().status).toBe('ready'))
    expect(session.getSnapshot().messages[1]!.parts.map(part => part.type)).toEqual(['tool-call', 'approval', 'text'])
  })

  it('reports a declined call to the model as a failure', async () => {
    const { session, requests, ran } = setup('ask')
    await session.send({ text: 'Print them' })
    await vi.waitFor(() => expect(session.getSnapshot().messages[1]!.parts.some(part => part.type === 'approval')).toBe(true))
    await session.approve('client:c1', false)
    await vi.waitFor(() => expect(requests).toHaveLength(2))
    expect(ran).toEqual([])
    expect(requests[1]!.messages.at(-1)!.parts.find(part => part.type === 'tool-call')).toMatchObject({ status: 'error', errorText: 'The reader declined.' })
  })

  it('runs the call at once in auto mode', async () => {
    const { session, requests, ran } = setup('auto')
    await session.send({ text: 'Print them' })
    await vi.waitFor(() => expect(requests).toHaveLength(2))
    expect(ran).toEqual([{ ids: [7, 8] }])
    expect(session.getSnapshot().messages[1]!.parts.some(part => part.type === 'approval')).toBe(false)
  })

  it('runs the bridge tools without asking, as they only fill and point', async () => {
    const bridge = createAgentBridge({ approvalMode: 'ask' })
    const page = mount()
    bridge.registerPage(page.handle)
    const requests: AgentRequest[] = []
    const replies: AgentChunk[][] = [
      [
        { type: 'start', messageId: 'a1' },
        { type: 'tool-input-available', toolCallId: 'c1', toolName: 'ui_set_state', input: { path: '/filters/q', value: '1042' } },
        { type: 'finish', finishReason: 'tool-calls' },
      ],
      [{ type: 'finish' }],
    ]
    const transport: AgentTransport = {
      async send(request) {
        requests.push(request)
        bridge.snapshot()
        const reply = replies[requests.length - 1] ?? []
        return (async function* () {
          yield* reply
        })()
      },
    }
    const session = createAgentSession({ transport, clientTools: () => bridge.tools(), approvalMode: () => bridge.getApprovalMode() })
    await session.send({ text: 'Find 1042' })
    await vi.waitFor(() => expect(requests).toHaveLength(2))
    expect(page.state.filters).toEqual({ status: 'paid', q: '1042' })
    expect(session.getSnapshot().messages[1]!.parts.some(part => part.type === 'approval')).toBe(false)
  })

  it('handles approval decided while another client tool is running without duplicate runs', async () => {
    let resolveSlow!: (value: unknown) => void
    const slowPromise = new Promise((resolve) => {
      resolveSlow = resolve
    })
    const ran: string[] = []
    const tools: Record<string, AgentClientTool> = {
      print_labels: {
        description: 'Print labels',
        parameters: { type: 'object' },
        approval: () => ({ title: 'Print labels', action: 'print' }),
        execute: async () => {
          ran.push('print_labels')
          return { printed: 1 }
        },
      },
      slow_read: {
        description: 'Read slowly',
        parameters: { type: 'object' },
        execute: async () => {
          ran.push('slow_read:start')
          const result = await slowPromise
          ran.push('slow_read:end')
          return result
        },
      },
    }
    const requests: AgentRequest[] = []
    const replies: AgentChunk[][] = [
      [
        { type: 'start', messageId: 'a1' },
        { type: 'tool-input-available', toolCallId: 'c1', toolName: 'print_labels', input: {} },
        { type: 'tool-input-available', toolCallId: 'c2', toolName: 'slow_read', input: {} },
        { type: 'finish', finishReason: 'tool-calls' },
      ],
      [
        { type: 'text-delta', text: 'All done.' },
        { type: 'finish' },
      ],
    ]
    const transport: AgentTransport = {
      async send(request) {
        requests.push(request)
        const reply = replies[requests.length - 1] ?? []
        return (async function* () {
          yield* reply
        })()
      },
    }
    const session = createAgentSession({ transport, clientTools: () => tools, approvalMode: () => 'ask' })
    await session.send({ text: 'Run both' })

    // c1 posted a pending approval card and c2 is currently executing (toolRun !== null).
    await vi.waitFor(() => {
      expect(ran).toEqual(['slow_read:start'])
      expect(session.getSnapshot().messages[1]!.parts.find(part => part.type === 'approval')).toMatchObject({ id: 'client:c1', status: 'pending' })
    })
    expect(session.getSnapshot().status).toBe('streaming')

    // Approve c1 while c2 is still running: must update snapshot directly and NOT fire a duplicate run.
    expect(await session.approve('client:c1', true)).toBe(true)
    expect(session.getSnapshot().messages[1]!.parts.find(part => part.type === 'approval')).toMatchObject({ id: 'client:c1', status: 'approved' })
    expect(requests).toHaveLength(1)

    // Finish c2: the active toolRun pass picks up approved c1, runs it, then sends exactly one tool-output run.
    resolveSlow({ ok: true })
    await vi.waitFor(() => expect(session.getSnapshot().status).toBe('ready'))
    expect(ran).toEqual(['slow_read:start', 'slow_read:end', 'print_labels'])
    expect(requests).toHaveLength(2)
    expect(requests[1]).toMatchObject({ trigger: 'tool-output', messageId: 'a1' })
    const toolCalls = requests[1]!.messages.at(-1)!.parts.filter(part => part.type === 'tool-call')
    expect(toolCalls).toEqual([
      expect.objectContaining({ toolCallId: 'c1', status: 'success', output: { printed: 1 } }),
      expect.objectContaining({ toolCallId: 'c2', status: 'success', output: { ok: true } }),
    ])
  })
})

it.each(['onSuccess', 'onError'])('refuses nested writes in %s before triggering any part of the event', async (branch) => {
  const bridge = createAgentBridge()
  const trigger = vi.fn()
  const binding = { action: 'toast', [branch]: { action: 'toast', onSuccess: { action: 'delete' } } }
  const { handle } = mount({
    trigger,
    spec: { root: 'b', elements: { b: { type: 'Button', props: { label: 'Remove' }, on: { press: binding } } } },
  })
  bridge.registerPage(handle)
  expect(bridge.snapshot().page?.elements[0]).toMatchObject({ writes: ['press'] })
  await expect(bridge.tools().ui_trigger!.execute({ element: 'b', event: 'press' })).rejects.toThrow('changes data')
  expect(trigger).not.toHaveBeenCalled()
})

it('waits for a drawer page after ui_trigger openDrawer, merges registerState, and uses provider-safe highlight schema', async () => {
  const bridge = createAgentBridge()
  const drawerSpec: AgentPageSpec = {
    root: 'form',
    elements: {
      form: { type: 'FormPage', props: { title: 'New user', statePath: '/values' } },
      username: { type: 'FormField', props: { name: 'username', label: 'Username', value: { $bindState: '/values/username' } } },
    },
  }
  const drawerState: Record<string, unknown> = { values: { username: '' } }
  const openSpec: AgentPageSpec = {
    root: 'list',
    elements: {
      create: { type: 'Button', props: { label: 'Create' }, on: { press: { action: 'openDrawer', params: { src: '/create.json' } } } },
    },
  }
  bridge.registerPage({
    id: 'list',
    title: 'Users',
    spec: openSpec,
    getState: () => ({}),
    setState: () => {},
    trigger: async () => {
      setTimeout(() => {
        bridge.registerPage({
          id: 'drawer',
          title: 'New user',
          spec: drawerSpec,
          getState: () => ({ ...drawerState }),
          setState: (path, value) => {
            if (path === '/values/username')
              drawerState.values = { ...(drawerState.values as object), username: value }
          },
          trigger: async () => {},
        })
      }, 60)
    },
  })
  const offState = bridge.registerState('listSummary', () => ({ total: 2, rows: [{ id: 1, name: 'Alice' }] }))
  expect(bridge.snapshot().page?.state).toMatchObject({ listSummary: { total: 2, rows: [{ id: 1, name: 'Alice' }] } })

  const triggered = await bridge.tools().ui_trigger!.execute({ element: 'create', event: 'press' })
  expect(triggered).toMatchObject({ fired: 'press', element: 'create', page: { id: 'drawer', title: 'New user' } })
  // Follow-up ui_set_state works immediately on the newly opened drawer.
  expect(bridge.tools().ui_set_state!.execute({ path: '/values/username', value: 'bob' })).toEqual({ set: '/values/username', value: 'bob' })
  expect(drawerState.values).toEqual({ username: 'bob' })

  const highlightDef = bridge.toolDefinitions().find(tool => tool.name === 'ui_highlight')
  expect((highlightDef?.inputSchema as any).properties.keys.items.type).toBe('string')
  offState()
})

it('supports ui_snapshot, stacked registerState isolation, valuesPath/ListPage bindings, and rowId in ui_trigger', async () => {
  const bridge = createAgentBridge()
  const state: Record<string, unknown> = { list: {} }
  const fired: unknown[] = []
  const listSpec: AgentPageSpec = {
    root: 'list',
    elements: {
      list: {
        type: 'ListPage',
        props: {
          title: 'Admins',
          statePath: '/list',
          selectable: true,
        },
      },
      edit: {
        type: 'Button',
        props: { label: 'Edit' },
        on: { press: { action: 'openDrawer', params: { src: '/edit.json' } } },
      },
      form: {
        type: 'FormPage',
        props: { title: 'Profile', valuesPath: '/values' },
      },
    },
  }
  bridge.registerPage({
    id: 'admins',
    title: 'Admins',
    spec: listSpec,
    getState: () => ({ ...state }),
    setState: (path, value) => {
      if (path === '/list/row')
        state.list = { ...(state.list as object), row: value }
      if (path === '/list/page')
        state.list = { ...(state.list as object), page: value }
    },
    trigger: async (element, event) => {
      fired.push({ element, event, row: (state.list as Record<string, unknown>).row })
    },
  })

  const elements = describeAgentElements(listSpec)
  expect(elements.find(el => el.id === 'list')?.bind).toMatchObject({
    statePath: '/list',
    keyword: '/list/keyword',
    page: '/list/page',
    row: '/list/row',
    selectedKeys: '/list/selectedKeys',
  })
  expect(elements.find(el => el.id === 'form')?.bind).toMatchObject({ valuesPath: '/values' })

  const offParent = bridge.registerState('listSummary', () => ({ total: 2, rowKey: 'id', rows: [{ id: 7, name: 'Bob' }] }))
  const offChild = bridge.registerState('listSummary', () => ({ total: 1, rowKey: 'id', rows: [{ id: 99, name: 'Nested' }] }))
  expect(bridge.snapshot().page?.state).toMatchObject({ listSummary: { total: 1, rows: [{ id: 99, name: 'Nested' }] } })
  // Closing the nested drawer restores parent listSummary cleanly.
  offChild()
  const snap = await bridge.tools().ui_snapshot!.execute({})
  expect(snap).toMatchObject({ page: { state: { listSummary: { total: 2, rows: [{ id: 7, name: 'Bob' }] } } } })

  // ui_trigger with rowId pre-populates /list/row from listSummary before firing the event.
  await bridge.tools().ui_trigger!.execute({ element: 'edit', event: 'press', rowId: '7' })
  expect(fired).toEqual([{ element: 'edit', event: 'press', row: { id: 7, name: 'Bob' } }])

  // ui_set_state can write /list/page directly.
  expect(bridge.tools().ui_set_state!.execute({ path: '/list/page', value: 3 })).toEqual({ set: '/list/page', value: 3 })
  expect((state.list as Record<string, unknown>).page).toBe(3)
  offParent()
})

it('ui_trigger(rowId) reads uncompacted rows beyond compaction cap and ui_set_state preserves routePath', async () => {
  let currentPath = '/orders'
  const bridge = createAgentBridge({
    navigation: () => ({
      current: () => ({ path: currentPath }),
      routes: () => [],
      navigate: (path) => { currentPath = path },
    }),
  })
  const state: Record<string, unknown> = {
    listA: { row: null, page: 1, rows: [{ id: 1, name: 'A-1' }] },
    listB: { row: null, page: 1, rows: Array.from({ length: 20 }, (_, i) => ({ id: i + 1, name: `B-${i + 1}`, secret: `full-${i + 1}` })) },
  }
  const fired: Array<{ element: string, event: string, rowA: unknown, rowB: unknown }> = []
  const spec: AgentPageSpec = {
    root: 'page',
    elements: {
      page: { type: 'Page', children: ['listA', 'listB'] },
      listA: { type: 'ListPage', props: { statePath: '/listA', resource: 'a' }, on: { rowAction: { action: 'openDrawer', params: { target: 'a' } } } },
      listB: { type: 'ListPage', props: { statePath: '/listB', resource: 'b' }, on: { rowAction: { action: 'openDrawer', params: { target: 'b' } } } },
    },
  }
  bridge.registerPage({
    id: 'orders',
    spec,
    getState: () => state,
    setState: (path, value) => {
      const parts = path.split('/').filter(Boolean)
      let cursor = state
      for (const seg of parts.slice(0, -1))
        cursor = cursor[seg] as Record<string, unknown>
      cursor[parts.at(-1)!] = value
    },
    trigger: async (element, event) => {
      fired.push({
        element,
        event,
        rowA: (state.listA as Record<string, unknown>).row,
        rowB: (state.listB as Record<string, unknown>).row,
      })
    },
  })

  bridge.snapshot()
  // Triggering row 18 (beyond compactAgentState array cap of 12) on listB resolves listB's uncompacted row.
  await bridge.tools().ui_trigger!.execute({ element: 'listB', event: 'rowAction', rowId: '18' })
  expect(fired[0]).toEqual({
    element: 'listB',
    event: 'rowAction',
    rowA: null,
    rowB: { id: 18, name: 'B-18', secret: 'full-18' },
  })

  // ui_set_state preserves seen.routePath.
  bridge.tools().ui_set_state!.execute({ path: '/listB/page', value: 2 })
  currentPath = '/other'
  expect(() => bridge.tools().ui_set_state!.execute({ path: '/listB/page', value: 3 })).not.toThrow()
  // Route drift is still detected on ui_click/ui_fill when DOM is present (tested in DOM suite).
})

it('cancels a pending snapshot before it reads another page', async () => {
  vi.useFakeTimers()
  try {
    const bridge = createAgentBridge()
    const controller = new AbortController()
    const pending = bridge.tools().ui_snapshot!.execute({ waitMs: 1000 }, controller.signal)
    controller.abort()
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
    expect(vi.getTimerCount()).toBe(0)
  }
  finally {
    vi.useRealTimers()
  }
})
