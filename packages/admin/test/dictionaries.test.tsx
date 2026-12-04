// @vitest-environment jsdom
import type { DataProvider } from '@duxweb/lumi'
import type { BaseComponentProps } from '@json-render/react'
import type { ReactNode } from 'react'
import { createLumi, LumiProvider, withDictionaryOptions } from '@duxweb/lumi'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it, vi } from 'vitest'
import { useDictionaryColumns } from '../src/react/dictionary-columns.js'

(
  globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true

const rows = [
  { value: 'web', label: 'Website', tone: 'info', disabled: false },
  { value: 'ads', label: 'Advertising', tone: 'neutral', disabled: true },
  { value: '3', label: 'Fair', tone: 'success', disabled: false },
]

function setup(config: { dictionaries?: { resource: string } } = {}) {
  const getList = vi.fn(async (_params: { resource: string }) => ({ data: rows, total: rows.length }))
  const provider = { getList, getOne: async () => ({ data: {} }), create: async () => ({ data: {} }), update: async () => ({ data: {} }), deleteOne: async () => ({ data: {} }) } as unknown as DataProvider
  const lumi = createLumi({ dataProvider: provider, ...config })
  const render = async (element: ReactNode): Promise<HTMLElement> => {
    const host = document.createElement('div')
    document.body.append(host)
    await act(async () => {
      createRoot(host).render(<LumiProvider context={lumi} registry={{}}>{element}</LumiProvider>)
    })
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0))
    })
    return host
  }
  return { getList, render }
}

describe('dictionaries', () => {
  it('fills a column from its dictionary, read once for every column that names it', async () => {
    const { getList, render } = setup()
    let seen: any[] = []
    function Probe(): null {
      seen = useDictionaryColumns([
        { field: 'source', dictionary: 'crm.source' },
        { field: 'origin', dictionary: 'crm.source', kind: 'tags', editable: true, valueMap: { web: 'Site' } },
        { field: 'name' },
      ])
      return null
    }
    await render(<Probe />)
    expect(getList).toHaveBeenCalledTimes(1)
    expect(getList.mock.calls[0]![0]).toMatchObject({ resource: 'dictionaries/crm.source' })
    expect(seen[0]).toMatchObject({ kind: 'badge', valueMap: { web: 'Website', ads: 'Advertising' }, toneMap: { web: 'info' } })
    expect(seen[0].options).toBeUndefined()
    // What the column sets itself wins; an editable cell offers only enabled entries.
    expect(seen[1]).toMatchObject({ kind: 'tags', valueMap: { web: 'Site' } })
    expect(seen[1].options.map((option: { value: string }) => option.value)).toEqual(['web', '3'])
    expect(seen[2]).toEqual({ field: 'name' })
  })

  it('offers enabled entries, keeps the disabled one a record holds, and matches numbers', async () => {
    const { getList, render } = setup({ dictionaries: { resource: 'system/dicts/{code}/options' } })
    const received: Record<string, unknown>[] = []
    const Entry = withDictionaryOptions(({ props }: BaseComponentProps) => {
      received.push(props)
      return null
    })
    const element = (props: Record<string, unknown>): BaseComponentProps => ({ props, emit: () => {} } as unknown as BaseComponentProps)
    await render(
      <>
        <Entry {...element({ value: 'ads', source: { dictionary: 'crm.source' } })} />
        <Entry {...element({ value: null, source: { dictionary: 'crm.source', valueType: 'number' } })} />
        <Entry {...element({ options: [{ label: 'A', value: 'a' }] })} />
      </>,
    )
    expect(getList.mock.calls[0]![0]).toMatchObject({ resource: 'system/dicts/crm.source/options' })
    const last = (match: (props: any) => boolean): any => received.findLast(match)
    const first = last(props => props.value === 'ads')
    const second = last(props => props.value === null)
    const third = last(props => props.options?.[0]?.value === 'a')
    expect(first!.source).toBeUndefined()
    expect(first!.options).toEqual([{ label: 'Website', value: 'web' }, { label: 'Advertising', value: 'ads', disabled: true }, { label: 'Fair', value: '3' }])
    // A value that is not a number is left out of a numeric field.
    expect(second!.options).toEqual([{ label: 'Fair', value: 3 }])
    expect(third!.options).toEqual([{ label: 'A', value: 'a' }])
  })
})
