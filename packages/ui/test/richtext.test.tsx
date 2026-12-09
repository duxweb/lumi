// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it } from 'vitest'
import { LumiRichTextEditor } from '../src/components/richtext/richtext-editor.js'
import { sanitizeRichTextHtml } from '../src/components/richtext/extensions.js'

async function mount(element: React.ReactElement) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  await act(async () => {
    root.render(element)
  })
  return { container, root }
}

describe('LumiRichText (Tiptap Headless)', () => {
  it('renders HTML content, updates via toolbar, toggles source with XSS sanitization, and toggles fullscreen', async () => {
    const changes: string[] = []
    const { container, root } = await mount(
      <LumiRichTextEditor
        defaultValue="<p>Hello Aula</p>"
        preset="full"
        ariaLabel="Article"
        onChange={next => changes.push(next)}
      />,
    )

    const editorEl = container.querySelector('.lumi-rt-prosemirror')
    expect(editorEl?.textContent).toContain('Hello Aula')
    expect(container.querySelector('[data-slot="lumi-rt-footer"]')?.textContent).toContain('10')

    // Full preset exposes video & attachment triggers
    expect(container.querySelector('button[aria-label="Insert video"]')).toBeTruthy()
    expect(container.querySelector('button[aria-label="Insert attachment"]')).toBeTruthy()

    // Toggle HTML source view & sanitize malicious script on exit
    const sourceBtn = container.querySelector<HTMLButtonElement>('button[aria-label="HTML source"]')!
    await act(async () => sourceBtn.click())
    const sourceArea = container.querySelector<HTMLTextAreaElement>('textarea.lumi-rt-source')!
    expect(sourceArea).toBeTruthy()
    expect(sourceArea.value).toContain('Hello Aula')

    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!
      setter.call(sourceArea, '<p>Safe</p><script>alert(1)</script><img src="x" onerror="alert(2)">')
      sourceArea.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await act(async () => sourceBtn.click())
    const latest = changes.at(-1) ?? ''
    expect(latest).toContain('Safe')
    expect(latest).not.toContain('<script')
    expect(latest).not.toContain('onerror')

    // Fullscreen toggle
    const fsBtn = container.querySelector<HTMLButtonElement>('button[aria-label="Fullscreen"]')!
    await act(async () => fsBtn.click())
    expect(container.querySelector('[data-slot="lumi-rich-text"]')?.getAttribute('data-fullscreen')).toBe('true')
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    })
    expect(container.querySelector('[data-slot="lumi-rich-text"]')?.getAttribute('data-fullscreen')).toBeNull()

    await act(async () => root.unmount())
    container.remove()
  })

  it('respects readonly mode and preserves safe table/video/attachment HTML in sanitizer', async () => {
    const { container, root } = await mount(
      <LumiRichTextEditor defaultValue="<p>Locked</p>" readonly />,
    )
    expect(container.querySelector('.lumi-rt-prosemirror')?.getAttribute('contenteditable')).toBe('false')
    expect(container.querySelector<HTMLButtonElement>('button[aria-label="Bold"]')?.disabled).toBe(true)

    const clean = sanitizeRichTextHtml(
      '<table><tr><th colspan="2">H</th></tr></table><video controls src="/a.mp4" data-align="center"></video><a data-lumi-attachment="true" href="/doc.pdf" download="doc.pdf" data-size="1024">doc.pdf</a><script>bad()</script>',
    )
    expect(clean).toContain('<table')
    expect(clean).toContain('<video')
    expect(clean).toContain('data-lumi-attachment="true"')
    expect(clean).not.toContain('<script')

    await act(async () => root.unmount())
    container.remove()
  })
})
