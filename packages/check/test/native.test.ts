import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { validateDocument } from '@duxweb/lumi/catalog'
import { defineCatalog } from '@json-render/core'
import { schema } from '@json-render/react/schema'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { checkDocument, defaultCatalog, describeComponent, getCatalog } from '../src/index.js'

const valid = { root: 'page', elements: { page: { type: 'Alert', props: { message: 'Hello' } } } }
const cli = fileURLToPath(new URL('../src/cli.ts', import.meta.url))
const root = fileURLToPath(new URL('../../../', import.meta.url))
const lookup = (args: string[]) => spawnSync(process.execPath, ['--conditions=lumi:source', '--import', 'tsx', cli, ...args], { cwd: root, encoding: 'utf8', input: '' })
const run = (input: unknown, args: string[] = []) => spawnSync(process.execPath, ['--conditions=lumi:source', '--import', 'tsx', cli, '-', '--json', ...args], { cwd: root, encoding: 'utf8', input: JSON.stringify(input) })

describe('native Catalog checker', () => {
  it('shares runtime diagnostics and accepts optional native children', () => {
    expect(checkDocument(valid)).toEqual({ valid: true, issues: [] })
    const invalid = { ...valid, elements: { page: { type: 'Missing', props: {} } } }
    expect(checkDocument(invalid)).toEqual(validateDocument(invalid, defaultCatalog))
  })
  it.each([
    { root: 'missing', elements: {} },
    { ...valid, protocolVersion: '1' },
    { ...valid, elements: { page: { type: 'Alert', props: { unknown: true } } } },
    { ...valid, elements: { page: { type: 'Fragment', props: {}, children: ['page'] } } },
    { ...valid, elements: { page: { type: 'Alert', props: {}, on: { click: { action: 'missing' } } } } },
    { ...valid, elements: { page: { type: 'Alert', props: { message: { $state: 42 } } } } },
  ])('rejects malformed documents without translating retired syntax', (value) => {
    expect(checkDocument(value).valid).toBe(false)
  })
  it.each([
    { type: 'Table', props: { rows: [] } },
    { type: 'DataGrid', props: { rows: [], page: 1, pageSize: 10, total: 0 } },
    { type: 'ListPage', props: { resource: 'orders' } },
  ])('documents and validates optional $type table styles in the CLI', ({ type, props }) => {
    const spec = (styles: object) => ({
      root: 'orders',
      state: { bold: true },
      elements: { orders: { type, props: { ...props, columns: [{ field: 'number' }], ...styles } } },
    })
    const fields = ['striped', 'columnDividers', 'headerBold', 'hoverHighlight']
    const description = describeComponent(type)
    expect(checkDocument(spec({})).valid).toBe(true)
    for (const field of fields) {
      expect(description.props).toMatchObject({ properties: { [field]: { type: 'boolean', description: expect.stringContaining('Defaults to false') } } })
      expect(checkDocument(spec({ [field]: { $state: '/bold' } })).valid).toBe(true)
    }
    expect(checkDocument(spec({ striped: true, columnDividers: false, headerBold: { $state: '/bold' }, hoverHighlight: true })).valid).toBe(true)
    const failure = checkDocument(spec({ striped: 'true', columnDividers: 1, headerBold: null, hoverHighlight: 'false' }))
    expect(failure.valid).toBe(false)
    expect(failure.issues.map(issue => issue.path)).toEqual(expect.arrayContaining(fields.map(field => `/elements/orders/props/${field}`)))
  })
  it.each([
    { type: 'Table', props: { rows: [] } },
    { type: 'DataGrid', props: { rows: [], page: 1, pageSize: 10, total: 0 } },
    { type: 'ListPage', props: { resource: 'orders' } },
  ])('validates $type numeric columns and summary options without coercing values', ({ type, props }) => {
    const check = (options: object, column: object = {}) => checkDocument({
      root: 'orders',
      elements: { orders: { type, props: { ...props, columns: [{ field: 'amount', ...column }], ...options } } },
    })
    const options = {
      defaultAlign: 'right',
      showSummary: true,
      summaryBold: false,
      summaryFixed: true,
      summaryLabel: 'Page',
      showGrandSummary: true,
      grandSummaryLabel: 'All',
      grandSummary: { amount: 0, note: 'Final', discount: null },
    }
    const column = { kind: 'number', precision: 0, bold: true, thousands: false, prefix: '$', suffix: ' USD', summary: 'sum' }
    expect(check(options, column).issues).toEqual([])
    for (const summary of ['avg', 'count', 'min', 'max', 'none'])
      expect(check({}, { kind: 'percent', precision: 20, summary }).issues).toEqual([])
    const expressions = (values: object) => Object.fromEntries(Object.keys(values).map(key => [key, { $state: `/${key}` }]))
    expect(check(expressions(options), expressions(column)).issues).toEqual([])
    expect(check({ grandSummary: { amount: { $state: '/amount' } } }).issues).toEqual([])
    for (const invalid of [
      { defaultAlign: 'start' },
      { showSummary: 1 },
      { summaryBold: 'false' },
      { summaryFixed: null },
      { summaryLabel: 0 },
      { showGrandSummary: 'true' },
      { grandSummaryLabel: false },
      { grandSummary: [] },
      { grandSummary: { amount: true } },
      { grandSummary: { amount: [1, 2] } },
      { grandSummary: { amount: { total: 1 } } },
      { grandSummary: { amount: { $state: 1 } } },
    ])
      expect(check(invalid).valid, JSON.stringify(invalid)).toBe(false)
    for (const invalid of [
      { kind: 'decimal' },
      { bold: 1 },
      { precision: -1 },
      { precision: 21 },
      { precision: 1.5 },
      { precision: '2' },
      { thousands: 0 },
      { prefix: false },
      { suffix: 0 },
      { summary: 'average' },
      { summary: true },
      { unknown: true },
    ])
      expect(check({}, invalid).valid, JSON.stringify(invalid)).toBe(false)
    expect(check({}, { kind: 'decimal' }).issues[0]).toMatchObject({
      path: expect.stringMatching(/\/columns\/0\/kind$/),
      message: expect.stringContaining('percent'),
    })
    const aggregate = { url: '/orders/totals', method: 'POST', totalKey: 'count' }
    expect(check({ aggregate }).valid).toBe(type === 'ListPage')
    if (type === 'ListPage') {
      expect(check({ aggregate: expressions(aggregate) }).issues).toEqual([])
      for (const invalid of [{}, { url: '' }, { ...aggregate, method: 'fetch' }, { ...aggregate, totalKey: 1 }, { ...aggregate, payload: {} }])
        expect(check({ aggregate: invalid }).valid, JSON.stringify(invalid)).toBe(false)
    }
  })
  it('checks application component and action definitions', () => {
    const catalog = defineCatalog(schema, { components: { Custom: { props: z.strictObject({ count: z.number() }), events: ['save'] } }, actions: { save: { params: z.strictObject({ id: z.number() }) } } })
    const spec = { root: 'custom', elements: { custom: { type: 'Custom', props: { count: { $state: '/count' } }, on: { save: { action: 'save', params: { id: 4 } } } } } }
    expect(checkDocument(spec, catalog).valid).toBe(true)
    expect(checkDocument({ ...spec, elements: { custom: { ...spec.elements.custom, props: { count: 'bad' } } } }, catalog).valid).toBe(false)
  })
  it('reports a component or action named like an inherited object member as unknown', () => {
    for (const name of ['constructor', 'toString', '__proto__']) {
      expect(checkDocument({ root: 'page', elements: { page: { type: name, props: {} } } }).issues).toEqual([expect.objectContaining({ code: 'unknown_component' })])
      expect(checkDocument({ root: 'page', elements: { page: { type: 'Alert', props: { message: 'Hi' }, on: { click: { action: name } } } } }).issues).toEqual(expect.arrayContaining([expect.objectContaining({ code: 'unknown_action' })]))
    }
  })
  it('checks props and action params whose own keys look like an expression', () => {
    const catalog = defineCatalog(schema, { components: { Custom: { props: z.strictObject({ count: z.number() }), events: ['save'] } }, actions: { save: { params: z.strictObject({ id: z.number() }) } } })
    const page = (props: unknown, params: unknown): unknown => ({ root: 'custom', elements: { custom: { type: 'Custom', props, on: { save: { action: 'save', params } } } } })
    // An expression stands for one value, never for the whole props or params object.
    expect(checkDocument(page({ count: 'bad', bogus: true, $state: '/x' }, { id: 4 }), catalog).issues.map(issue => issue.path)).toEqual(expect.arrayContaining(['/elements/custom/props/count', '/elements/custom/props']))
    expect(checkDocument(page({ count: 1 }, { id: 'bad', $state: '/x' }), catalog).valid).toBe(false)
    expect(checkDocument(page({ count: { $state: '/count' } }, { id: { $state: '/id' } }), catalog).valid).toBe(true)
  })
  it('validates manifest inline Specs and theme with the owning schemas', () => {
    expect(checkDocument({ app: { id: 'test', title: 'Test' }, routes: [{ path: '/', page: { spec: valid } }] }, defaultCatalog, { kind: 'manifest' }).valid).toBe(true)
    expect(checkDocument({ mode: 'light', primary: '#123456' }, defaultCatalog, { kind: 'theme' }).valid).toBe(true)
    expect(checkDocument({ mode: 'unexpected' }, defaultCatalog, { kind: 'theme' }).valid).toBe(false)
  })
  it('checks the prebuilt base config.json, an inline manifest\'s pages with it', () => {
    const config = { data: { url: '/api' }, panels: { manifest: { app: { id: 'a', title: 'A' }, routes: [{ path: '/', page: { spec: valid } }] } } }
    expect(checkDocument(config, defaultCatalog, { kind: 'config' })).toEqual({ valid: true, issues: [] })
    expect(checkDocument({ ...config, data: {} }, defaultCatalog, { kind: 'config' }).valid).toBe(false)
    expect(checkDocument({ ...config, panels: { ...config.panels, auth: 'missing' } }, defaultCatalog, { kind: 'config' }).valid).toBe(false)
    const broken = { ...config, panels: { manifest: { app: { id: 'a', title: 'A' }, routes: [{ path: '/', page: { spec: { root: 'x', elements: { x: { type: 'Nope', props: {} } } } } }] } } }
    expect(checkDocument(broken, defaultCatalog, { kind: 'config' }).issues[0]).toMatchObject({ code: 'unknown_component', path: expect.stringContaining('/panels/manifest/routes/') })
    expect(run(config, ['--kind', 'config']).status).toBe(0)
  })
  it('returns CLI exit codes and the same structured diagnostics', () => {
    const success = run(valid)
    expect(success.status, success.stderr).toBe(0)
    expect(JSON.parse(success.stdout)).toEqual(checkDocument(valid))
    expect(run({ root: 'missing', elements: {} }).status).toBe(1)
    expect(run(valid, ['--kind', 'unknown']).status).toBe(2)
  })
  it('lists the Catalog and describes a component from the definitions validation uses', () => {
    expect(getCatalog().components.some(component => component.name === 'Table')).toBe(true)
    expect(getCatalog().actions.some(action => action.name === 'submitForm')).toBe(true)
    expect(getCatalog(defaultCatalog, { kind: 'actions' }).components).toEqual([])
    // Params are only worked out for the one action asked for by name.
    expect(getCatalog(defaultCatalog, { kind: 'actions' }).actions[0]).not.toHaveProperty('params')
    expect(getCatalog(defaultCatalog, { name: 'submitForm' }).actions).toEqual([expect.objectContaining({ name: 'submitForm', params: expect.objectContaining({ type: 'object' }) })])
    expect(describeComponent('Button')).toMatchObject({ type: 'Button', events: ['press'], props: { type: 'object' } })
    expect(() => describeComponent('Unknown')).toThrow('Unknown component')
    expect(() => describeComponent('constructor')).toThrow('Unknown component')
    const catalog = defineCatalog(schema, { components: { Notice: { props: z.strictObject({ message: z.string() }), slots: [], events: ['dismiss'] } }, actions: {} })
    expect(describeComponent('Notice', catalog)).toMatchObject({ type: 'Notice', events: ['dismiss'] })
  })
  it('answers the catalog and describe subcommands as JSON with exit codes', () => {
    const listed = lookup(['catalog', '--kind', 'actions', '--name', 'submitForm'])
    expect(listed.status, listed.stderr).toBe(0)
    expect(JSON.parse(listed.stdout)).toEqual(JSON.parse(JSON.stringify(getCatalog(defaultCatalog, { kind: 'actions', name: 'submitForm' }))))
    const builtIn = lookup(['catalog', '--kind', 'actions', '--name', 'setState'])
    expect(builtIn.status, builtIn.stderr).toBe(0)
    expect(JSON.parse(builtIn.stdout)).toEqual(JSON.parse(JSON.stringify(getCatalog(defaultCatalog, { kind: 'actions', name: 'setState' }))))
    expect(lookup(['catalog', '--name', 'Missing']).status).toBe(1)
    expect(lookup(['catalog', '--kind', 'pages']).status).toBe(2)
    const described = lookup(['describe', 'Table'])
    expect(described.status, described.stderr).toBe(0)
    expect(JSON.parse(described.stdout)).toEqual(JSON.parse(JSON.stringify(describeComponent('Table'))))
    const unknown = lookup(['describe', 'Missing'])
    expect(unknown.status).toBe(2)
    expect(unknown.stderr).toContain('Unknown component: Missing')
    expect(lookup(['describe']).status).toBe(2)
    expect(lookup(['--help']).stdout).toContain('lumi-check describe <Component>')
  }, 20_000)
})

it('invalid static built-in params and missing update id must fail catalog validation', () => {
  const validate = (action: string, params: object) => checkDocument({ root: 'b', elements: { b: { type: 'Button', props: { label: 'Save' }, on: { press: { action, params } } } } })
  for (const [action, params] of [
    ['setState', { statePath: 42 }],
    ['pushState', { statePath: '/rows', clearStatePath: 42 }],
    ['removeState', { statePath: '/rows', index: 'first' }],
    ['validateForm', { statePath: 42 }],
    ['update', { resource: 'orders', values: { name: 'x' } }],
    ['delete', { resource: 'orders' }],
  ] as const)
    expect(validate(action, params).valid, action).toBe(false)
  expect(validate('setState', { statePath: '/value', value: { $state: '/input' } }).valid).toBe(true)
  expect(validate('update', { resource: 'orders', id: { $state: '/record/id' } }).valid).toBe(true)
  expect(getCatalog(defaultCatalog, { kind: 'actions', name: 'setState' }).builtInActions).toEqual([
    expect.objectContaining({ name: 'setState', params: expect.objectContaining({ properties: expect.objectContaining({ statePath: { type: 'string', minLength: 1 } }) }) }),
  ])
})
