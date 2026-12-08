// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createAgentBridge } from '../../src/core/agent/bridge.js'

afterEach(() => {
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

function stubVisible(root: HTMLElement): void {
  const rect = [{ top: 0, left: 0, width: 100, height: 32, bottom: 32, right: 100 }] as unknown as DOMRectList
  for (const el of [root, ...root.querySelectorAll('*')]) {
    Object.defineProperty(el, 'getClientRects', {
      configurable: true,
      value: () => rect,
    })
  }
}

describe('agent bridge DOM interactions', () => {
  it('targets the exact control by id across duplicate labels, includes tr context and portal options, and extracts text via ui_snapshot', async () => {
    const clicked: string[] = []
    const main = document.createElement('main')
    main.innerHTML = `
      <h1>Dashboard</h1>
      <div class="lumi-filter-bar">
        <button type="button" id="reset-btn">重置</button>
      </div>
      <table>
        <tbody>
          <tr><td>Alice</td><td><button type="button">编辑</button></td></tr>
          <tr><td>Bob</td><td><button type="button">编辑</button></td></tr>
        </tbody>
      </table>
      <button type="button" data-agent-risk="safe">保存草稿</button>
      <button type="button">禁用</button>
      <button type="button" data-tone="danger">删除</button>
    `
    const popover = document.createElement('div')
    popover.setAttribute('role', 'listbox')
    popover.innerHTML = `<div role="option">管理员</div><div role="option">运营</div>`
    document.body.append(main, popover)
    stubVisible(main)
    stubVisible(popover)

    const editButtons = main.querySelectorAll('tbody button')
    editButtons[0]!.addEventListener('click', () => clicked.push('alice'))
    editButtons[1]!.addEventListener('click', () => clicked.push('bob'))
    const optionButtons = popover.querySelectorAll('[role="option"]')
    optionButtons[1]!.addEventListener('click', () => clicked.push('opt-ops'))

    let currentPath = '/system/administrators'
    const bridge = createAgentBridge()
    bridge.registerNavigation({
      current: () => ({ path: currentPath, title: 'Administrators' }),
      routes: () => [{ path: '/system/administrators', title: 'Administrators' }, { path: '/system/logs', title: 'Logs' }],
      navigate: (path) => {
        currentPath = path
      },
    })

    const snap = bridge.snapshot()
    const controls = snap.page?.controls ?? []
    // Portal option appears first and is discoverable.
    const opsOption = controls.find(c => c.kind === 'option' && c.label === '运营')
    expect(opsOption).toBeDefined()

    // Duplicate "编辑" buttons carry distinct ids and row contexts.
    const edits = controls.filter(c => c.label === '编辑')
    expect(edits).toHaveLength(2)
    expect(edits[0]!.context).toBe('Alice')
    expect(edits[1]!.context).toBe('Bob')
    expect(edits[0]!.id).not.toBe(edits[1]!.id)

    // Risk classification: filter-bar reset & data-agent-risk="safe" are safe; "禁用" is write/warning; "删除" is danger.
    const tools = bridge.tools()
    expect(tools.ui_click!.approval?.({ id: 'reset-btn' })).toBeUndefined()
    expect(tools.ui_click!.approval?.({ label: '保存草稿' })).toBeUndefined()
    expect(tools.ui_click!.approval?.({ label: '禁用' })).toMatchObject({ tone: 'warning' })
    expect(tools.ui_click!.approval?.({ label: '删除' })).toMatchObject({ tone: 'danger' })

    // Clicking Bob's edit button by id hits Bob (not Alice!).
    await tools.ui_click!.execute({ id: edits[1]!.id })
    expect(clicked).toEqual(['bob'])

    // Clicking portal option works.
    await tools.ui_click!.execute({ id: opsOption!.id })
    expect(clicked).toEqual(['bob', 'opt-ops'])

    // ui_snapshot with includeText returns visible page text.
    const textSnap = await tools.ui_snapshot!.execute({ includeText: true }) as { text?: string }
    expect(textSnap.text).toContain('Dashboard')
    expect(textSnap.text).toContain('Alice')

    // Route drift guard blocks ui_click and ui_fill until ui_snapshot refreshes seen route.
    currentPath = '/system/logs'
    await expect(tools.ui_click!.execute({ label: '重置' })).rejects.toThrow('Call ui_snapshot before acting')
    expect(() => tools.ui_fill!.execute({ field: 'q', value: 'x' })).toThrow('Call ui_snapshot before acting')
    await tools.ui_snapshot!.execute({})
    await expect(tools.ui_click!.execute({ id: 'reset-btn' })).resolves.toMatchObject({ clicked: '重置' })
  })

  it('fills inputs with Enter submit and matches native select by label', () => {
    const main = document.createElement('main')
    main.innerHTML = `
      <input name="q" placeholder="Search..." />
      <select name="role">
        <option value="1">Admin</option>
        <option value="2">Editor</option>
      </select>
    `
    document.body.append(main)
    stubVisible(main)

    const input = main.querySelector('input')!
    const select = main.querySelector('select')!
    const keys: string[] = []
    input.addEventListener('keydown', e => keys.push(e.key))

    const bridge = createAgentBridge()
    bridge.snapshot()
    const tools = bridge.tools()
    tools.ui_fill!.execute({ field: 'q', value: 'alice', submit: true })
    expect(input.value).toBe('alice')
    expect(keys).toEqual(['Enter'])

    tools.ui_fill!.execute({ field: 'role', value: 'Editor' })
    expect(select.value).toBe('2')
  })

  it('keeps stable cN ids across snapshots, enforces activeWorkspaceRoots, rejects fuzzy fallback on explicit id, and survives missing CSS.escape', async () => {
    let currentPath = '/items'
    const main = document.createElement('main')
    main.innerHTML = `
      <label for='weird"id'>Special Field</label>
      <input id='weird"id' name="special" />
      <button type="button">Target Action</button>
    `
    document.body.append(main)
    stubVisible(main)

    const clicked: string[] = []
    const targetBtn = main.querySelector('button')!
    targetBtn.addEventListener('click', () => clicked.push('target'))

    const bridge = createAgentBridge({
      navigation: () => ({ current: () => ({ path: currentPath }), routes: () => [], navigate: (p) => { currentPath = p } }),
    })
    const state: Record<string, unknown> = { filters: { q: '' } }
    bridge.registerPage({
      id: 'items',
      spec: {
        root: 'p',
        elements: { p: { type: 'Page', props: { statePath: '/filters' } } },
      },
      getState: () => state,
      setState: (path, value) => {
        if (path === '/filters/q')
          (state.filters as Record<string, unknown>).q = value
      },
      trigger: async () => {},
    })

    // Survive missing global CSS.escape when reading labels.
    const originalCss = globalThis.CSS
    try {
      // @ts-expect-error testing missing CSS global
      globalThis.CSS = undefined
      const snap1 = bridge.snapshot()
      const btnControl1 = snap1.page?.controls?.find(c => c.label === 'Target Action')
      expect(btnControl1).toBeTruthy()
      const originalId = btnControl1!.id

      // Prepend a new button before targetBtn: targetBtn must keep its original stable ID!
      const newBtn = document.createElement('button')
      newBtn.type = 'button'
      newBtn.textContent = 'New First Button'
      main.prepend(newBtn)
      stubVisible(newBtn)

      const snap2 = bridge.snapshot()
      const btnControl2 = snap2.page?.controls?.find(c => c.label === 'Target Action')
      const newControl = snap2.page?.controls?.find(c => c.label === 'New First Button')
      expect(btnControl2?.id).toBe(originalId)
      expect(newControl?.id).not.toBe(originalId)

      // Explicit id that does not exist must NOT fall back to fuzzy label matching.
      await expect(bridge.tools().ui_click!.execute({ id: 'nonexistent-id', label: 'Target Action' }))
        .rejects
        .toThrow('Could not find a visible clickable control')

      // Opening a modal dialog scopes activeWorkspaceRoots to the dialog; cached ref behind dialog must be rejected.
      const dialog = document.createElement('div')
      dialog.setAttribute('role', 'dialog')
      dialog.innerHTML = '<button type="button">Modal Confirm</button>'
      document.body.append(dialog)
      stubVisible(dialog)
      await expect(bridge.tools().ui_click!.execute({ id: originalId }))
        .rejects
        .toThrow('Could not find a visible clickable control')
      dialog.remove()

      // ui_set_state must preserve seen.routePath so route drift still blocks ui_click.
      bridge.snapshot()
      bridge.tools().ui_set_state!.execute({ path: '/filters/q', value: 'hello' })
      currentPath = '/other-route'
      await expect(bridge.tools().ui_click!.execute({ id: originalId }))
        .rejects
        .toThrow('Call ui_snapshot before acting')
    }
    finally {
      globalThis.CSS = originalCss
    }
  })
})
