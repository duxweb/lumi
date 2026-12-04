// @vitest-environment jsdom
import type { ReactNode } from 'react'
import type { LumiTranslations } from '../src/react/pages/LumiLocalizedInput.js'
import { createLumi, createSimpleDataProvider, LumiProvider } from '@duxweb/lumi'
import { act, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it, vi } from 'vitest'
import { LumiLocalizedInput } from '../src/react/pages/LumiLocalizedInput.js'

const locales = [
  { value: 'en-US', label: 'English' },
  { value: 'zh-CN', label: '简体中文' },
  { value: 'ja-JP', label: '日本語' },
]

async function render(children: ReactNode) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  await act(async () => root.render(<LumiProvider context={createLumi({ dataProvider: createSimpleDataProvider({ apiUrl: 'https://example.test' }) })} registry={{}}>{children}</LumiProvider>))
  return {
    container,
    cleanup: async () => {
      await act(async () => root.unmount())
      container.remove()
    },
  }
}

async function type(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
  await act(async () => {
    setter.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

describe('localized input', () => {
  it('edits the interface language in place and the others behind a counted button', async () => {
    const changed = vi.fn()
    function Field() {
      const [value, setValue] = useState<LumiTranslations>({ 'zh-CN': { title: '角色', note: '备注' } })
      return (
        <LumiLocalizedInput
          value={value}
          field="title"
          locales={locales}
          placeholders={{ 'en-US': 'Roles', 'ja-JP': 'ロール' }}
          ariaLabel="Title"
          onChange={(next) => {
            changed(next)
            setValue(next)
          }}
        />
      )
    }
    const view = await render(<Field />)
    // One input however many languages there are; the default shows as a placeholder.
    const inputs = (): HTMLInputElement[] => [...view.container.querySelectorAll('input')]
    expect(inputs()).toHaveLength(1)
    expect(inputs()[0]!.getAttribute('aria-label')).toBe('Title (English)')
    expect(inputs()[0]!.placeholder).toBe('Roles')
    const trigger = view.container.querySelector<HTMLButtonElement>('[data-slot="localized-input"] > button')!
    expect(trigger.textContent).toBe('1/3')

    await type(inputs()[0]!, 'Job roles')
    // Other fields and languages of the record are kept.
    expect(changed).toHaveBeenLastCalledWith({ 'zh-CN': { title: '角色', note: '备注' }, 'en-US': { title: 'Job roles' } })
    expect(trigger.textContent).toBe('2/3')

    await act(async () => trigger.click())
    const panel = [...document.querySelectorAll<HTMLInputElement>('[data-slot="popover-content"] input')]
    expect(panel.map(input => input.getAttribute('aria-label'))).toEqual(['简体中文', '日本語'])
    expect(panel[0]!.value).toBe('角色')
    expect(panel[1]!.placeholder).toBe('ロール')
    // Clearing a language drops this field only; an emptied language is removed.
    await type(panel[0]!, '')
    expect(changed).toHaveBeenLastCalledWith({ 'zh-CN': { note: '备注' }, 'en-US': { title: 'Job roles' } })
    await type(inputs()[0]!, '')
    expect(changed).toHaveBeenLastCalledWith({ 'zh-CN': { note: '备注' } })
    await view.cleanup()
  })

  it('shows no translation button when the admin has one language', async () => {
    const view = await render(<LumiLocalizedInput field="title" locales={[locales[0]!]} />)
    expect(view.container.querySelectorAll('input')).toHaveLength(1)
    expect(view.container.querySelector('button[aria-haspopup]')).toBeNull()
    await view.cleanup()
  })
})
