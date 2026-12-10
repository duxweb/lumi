// @vitest-environment jsdom
import type { DataProvider } from '@duxweb/lumi'
import type { SelectionExtra, TableColumn } from '@duxweb/lumi-ui'
import type { ReactElement } from 'react'
import { createLumi, formatAgentStream, LumiProvider } from '@duxweb/lumi'
import { LumiButton, LumiSelectionExtras } from '@duxweb/lumi-ui'
import { QueryClient } from '@tanstack/react-query'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useAgentConversation } from '../src/react/agent-conversation.js'
import { LumiDataGrid } from '../src/react/pages/LumiDataGrid.js'
import { LumiListPage } from '../src/react/pages/LumiListPage.js'

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

async function settled<T>(check: () => T): Promise<T> {
  const environment = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
  environment.IS_REACT_ACT_ENVIRONMENT = false
  try {
    return await vi.waitFor(check)
  }
  finally {
    environment.IS_REACT_ACT_ENVIRONMENT = true
  }
}

const roots: Array<() => void> = []
afterEach(async () => {
  for (const unmount of roots.splice(0)) {
    await act(async () => {
      unmount()
    })
  }
  vi.unstubAllGlobals()
  document.body.replaceChildren()
})

function mountNode(node: ReactElement): HTMLDivElement {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  act(() => {
    root.render(node)
  })
  roots.push(() => root.unmount())
  return host
}

const ROWS = [
  { id: 1, name: 'Alice', credits: 120 },
  { id: 2, name: 'Bob', credits: 450 },
]

const COLUMNS: TableColumn[] = [
  { field: 'id', label: 'ID' },
  { field: 'name', label: 'Member' },
  {
    field: 'actions',
    kind: 'actions',
    actions: [{ value: 'edit', label: 'Edit' }],
  },
]

describe('row-level AI reference button', () => {
  it('prepends the reference button before declarative row actions and supports quoting multiple rows without firing onRowClick', () => {
    const onSelect = vi.fn()
    const onRowClick = vi.fn()
    const extras: readonly SelectionExtra[] = [
      { value: 'agent-reference', label: 'Reference in chat', icon: 'bubble-chat', onSelect },
    ]
    const host = mountNode(
      <LumiSelectionExtras extras={extras}>
        <LumiDataGrid
          rows={ROWS}
          columns={COLUMNS}
          page={1}
          pageSize={10}
          total={2}
          onPageChange={() => {}}
          onRowClick={onRowClick}
        />
      </LumiSelectionExtras>,
    )

    const actionCells = host.querySelectorAll<HTMLElement>('[data-slot="table-row-actions"]')
    expect(actionCells).toHaveLength(2)

    for (const cell of actionCells) {
      const buttons = cell.querySelectorAll('button')
      expect(buttons.length).toBeGreaterThanOrEqual(2)
      expect(buttons[0]?.getAttribute('data-slot')).toBe('table-row-reference')
      expect(buttons[0]?.getAttribute('aria-label')).toBe('Reference in chat')
    }

    const refButtons = host.querySelectorAll<HTMLButtonElement>('[data-slot="table-row-reference"]')
    act(() => {
      refButtons[0]?.click()
      refButtons[1]?.click()
    })

    expect(onSelect).toHaveBeenCalledTimes(2)
    expect(onSelect).toHaveBeenNthCalledWith(1, { keys: [1], rows: [ROWS[0]] })
    expect(onSelect).toHaveBeenNthCalledWith(2, { keys: [2], rows: [ROWS[1]] })
    expect(onRowClick).not.toHaveBeenCalled()
  })

  it('prepends the reference button before custom renderRowActions menu', () => {
    const onSelect = vi.fn()
    const extras: readonly SelectionExtra[] = [
      { value: 'agent-reference', label: 'Reference in chat', icon: 'bubble-chat', onSelect },
    ]
    const host = mountNode(
      <LumiSelectionExtras extras={extras}>
        <LumiDataGrid
          rows={ROWS}
          columns={[{ field: 'name', label: 'Name' }, { field: 'actions', kind: 'actions' }]}
          page={1}
          pageSize={10}
          total={2}
          onPageChange={() => {}}
          renderRowActions={() => <LumiButton label="Edit" onClick={() => {}} />}
        />
      </LumiSelectionExtras>,
    )

    const actionCells = host.querySelectorAll<HTMLElement>('[data-slot="table-row-actions"]')
    expect(actionCells).toHaveLength(2)
    expect(actionCells[0]?.querySelectorAll('button')[0]?.getAttribute('data-slot')).toBe('table-row-reference')
  })

  it('omits the reference button when agent-reference extra is absent or aiReference is false', () => {
    const withoutExtra = mountNode(
      <LumiDataGrid
        rows={ROWS}
        columns={COLUMNS}
        page={1}
        pageSize={10}
        total={2}
        onPageChange={() => {}}
      />,
    )
    expect(withoutExtra.querySelectorAll('[data-slot="table-row-reference"]')).toHaveLength(0)

    const disabledByProp = mountNode(
      <LumiSelectionExtras extras={[{ value: 'agent-reference', label: 'Reference in chat', icon: 'bubble-chat', onSelect: vi.fn() }]}>
        <LumiDataGrid
          rows={ROWS}
          columns={COLUMNS}
          page={1}
          pageSize={10}
          total={2}
          aiReference={false}
          onPageChange={() => {}}
        />
      </LumiSelectionExtras>,
    )
    expect(disabledByProp.querySelectorAll('[data-slot="table-row-reference"]')).toHaveLength(0)
  })

  it('renders row reference buttons inside LumiListPage without duplicating the selection bar', () => {
    const onSelect = vi.fn()
    const extras: readonly SelectionExtra[] = [
      { value: 'agent-reference', label: 'Reference in chat', icon: 'bubble-chat', onSelect },
    ]
    const host = mountNode(
      <LumiSelectionExtras extras={extras}>
        <LumiListPage
          title="Usage Logs"
          grid={{
            rows: ROWS,
            columns: COLUMNS,
            page: 1,
            pageSize: 10,
            total: 2,
            selectable: true,
            selectedKeys: [1],
            onSelectionChange: () => {},
            onPageChange: () => {},
          }}
        />
      </LumiSelectionExtras>,
    )

    const refButtons = host.querySelectorAll<HTMLButtonElement>('[data-slot="table-row-reference"]')
    expect(refButtons).toHaveLength(2)
    act(() => {
      refButtons[0]?.click()
    })
    expect(onSelect).toHaveBeenCalledWith({ keys: [1], rows: [ROWS[0]] })

    // Only LumiListPage's own selection bar should render (1 total, 0 inside LumiDataGrid).
    expect(host.querySelectorAll('.lumi-list-page__batch')).toHaveLength(1)
    expect(host.querySelectorAll('.lumi-data-grid .lumi-list-page__batch')).toHaveLength(0)
  })
})

describe('useAgentConversation query invalidation on backend mutations', () => {
  function makeDataProvider(historyMessages: unknown[] = []): DataProvider {
    return {
      async getList() { return { data: [], total: 0 } },
      async getOne() { return { data: { id: 'hist-1', messages: historyMessages } } },
      async create() { return { data: {} } },
      async update() { return { data: {} } },
      async deleteOne() { return { data: {} } },
      async custom() { return { data: {} } },
    } as unknown as DataProvider
  }

  function streamResponse(chunks: Parameters<typeof formatAgentStream>[0]): Response {
    return new Response(formatAgentStream(chunks), {
      status: 200,
      headers: { 'content-type': 'text/event-stream' },
    })
  }

  it('invalidates active lumi queries once when admin.api.write succeeds, but ignores reads, errors, and history loads', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries').mockResolvedValue()

    const fetchMock = vi.fn()
      .mockResolvedValueOnce(streamResponse([
        { type: 'start', messageId: 'm-write' },
        { type: 'tool-input-available', toolCallId: 'tc-write-1', toolName: 'admin.api.write', input: { path: '/credits' } },
        { type: 'tool-output-available', toolCallId: 'tc-write-1', output: { ok: true } },
        { type: 'finish', finishReason: 'stop' },
      ]))
      .mockResolvedValueOnce(streamResponse([
        { type: 'start', messageId: 'm-read-err' },
        { type: 'tool-input-available', toolCallId: 'tc-get-1', toolName: 'admin.api.get', input: { path: '/credits' } },
        { type: 'tool-output-available', toolCallId: 'tc-get-1', output: { data: [] } },
        { type: 'tool-input-available', toolCallId: 'tc-del-err', toolName: 'admin.api.delete', input: { path: '/credits/1' } },
        { type: 'tool-output-error', toolCallId: 'tc-del-err', errorText: 'forbidden' },
        { type: 'finish', finishReason: 'stop' },
      ]))
    vi.stubGlobal('fetch', fetchMock)

    const lumi = createLumi({
      dataProvider: makeDataProvider([
        {
          id: 'old-1',
          role: 'assistant',
          parts: [
            { type: 'tool-call', toolCallId: 'tc-history-1', toolName: 'admin.api.write', status: 'success' },
          ],
        },
      ]),
      agent: { endpoint: '/agent/chat' },
    })

    let latest!: ReturnType<typeof useAgentConversation>
    function Harness({ sessionId }: { sessionId?: string | null }): ReactElement | null {
      latest = useAgentConversation({ sessionId })
      return null
    }

    const activeLumiInvalidations = (): unknown[] =>
      invalidateSpy.mock.calls.filter(([arg]) =>
        arg && typeof arg === 'object'
        && 'refetchType' in arg && arg.refetchType === 'active'
        && Array.isArray(arg.queryKey) && arg.queryKey.length === 1 && arg.queryKey[0] === 'lumi',
      )

    // 1) Loading an existing session from history must NOT trigger invalidation.
    const host = document.createElement('div')
    document.body.appendChild(host)
    const root = createRoot(host)
    roots.push(() => root.unmount())
    await act(async () => {
      root.render(
        <LumiProvider context={lumi} queryClient={queryClient} registry={{}}>
          <Harness sessionId="hist-1" />
        </LumiProvider>,
      )
    })
    await settled(() => {
      expect(latest.chat.messages.length).toBeGreaterThanOrEqual(1)
    })
    expect(activeLumiInvalidations()).toHaveLength(0)

    // 2) Live turn with admin.api.write succeeding invalidates active ['lumi'] queries once.
    await act(async () => {
      root.render(
        <LumiProvider context={lumi} queryClient={queryClient} registry={{}}>
          <Harness sessionId={null} />
        </LumiProvider>,
      )
    })
    act(() => {
      latest.send('Add 10000 credits for Alice')
    })
    await settled(() => {
      expect(activeLumiInvalidations()).toHaveLength(1)
      expect(latest.chat.streaming).toBe(false)
    })
    expect(activeLumiInvalidations()).toHaveLength(1)

    // 3) Live turn with only admin.api.get + failed admin.api.delete does NOT invalidate again.
    invalidateSpy.mockClear()
    act(() => {
      latest.send('Query then try failing delete')
    })
    await settled(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2)
      expect(latest.chat.streaming).toBe(false)
    })
    expect(activeLumiInvalidations()).toHaveLength(0)
  })
})
