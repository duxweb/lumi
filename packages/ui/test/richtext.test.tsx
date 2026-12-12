// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { createOpenAiRichTextHandlers } from '../src/components/richtext/ai-client.js'
import {
  cleanPastedHtml,
  formatHtmlSource,
  hasRichPasteStyles,
  preserveBasicPasteHtml,
  sanitizeRichTextHtml,
  sanitizeStyledHtml,
} from '../src/components/richtext/extensions.js'
import { LumiRichTextEditor } from '../src/components/richtext/richtext-editor.js'
import { filterSlashCommands } from '../src/components/richtext/slash-menu.js'

async function readSourceText(container: HTMLElement): Promise<string> {
  const textarea = container.querySelector<HTMLTextAreaElement>('.lumi-rt-source-editor textarea')
  if (textarea)
    return textarea.value
  const cm = container.querySelector<HTMLElement>('.lumi-rt-source-editor .cm-editor')
  if (cm) {
    const { EditorView } = await import('@codemirror/view')
    return EditorView.findFromDOM(cm)?.state.doc.toString() ?? ''
  }
  return ''
}

async function writeSourceText(container: HTMLElement, next: string): Promise<void> {
  const textarea = container.querySelector<HTMLTextAreaElement>('.lumi-rt-source-editor textarea')
  if (textarea) {
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!
      setter.call(textarea, next)
      textarea.dispatchEvent(new Event('input', { bubbles: true }))
    })
    return
  }
  const cm = container.querySelector<HTMLElement>('.lumi-rt-source-editor .cm-editor')
  if (cm) {
    const { EditorView } = await import('@codemirror/view')
    const view = EditorView.findFromDOM(cm)!
    await act(async () => {
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: next } })
    })
  }
}

async function mount(element: React.ReactElement) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  await act(async () => {
    root.render(element)
  })
  return { container, root }
}

beforeAll(() => {
  const rect = { x: 0, y: 0, width: 0, height: 0, top: 0, left: 0, right: 0, bottom: 0, toJSON: () => ({}) }
  Range.prototype.getClientRects ??= (() => Object.assign([], { item: () => null })) as unknown as typeof Range.prototype.getClientRects
  Range.prototype.getBoundingClientRect ??= (() => rect) as unknown as typeof Range.prototype.getBoundingClientRect
})

describe('lumiRichText (Tiptap Headless)', () => {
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

    // Full preset exposes grouped Alignment dropdown and Insert more menu
    expect(container.querySelector('button[aria-label="Alignment"]')).toBeTruthy()
    const insertMoreBtn = container.querySelector<HTMLButtonElement>('button[aria-label="Insert more"]')!
    expect(insertMoreBtn).toBeTruthy()
    await act(async () => insertMoreBtn.click())
    expect(document.body.textContent).toContain('Insert video')
    expect(document.body.textContent).toContain('Insert attachment')
    expect(document.body.textContent).toContain('Formula')
    expect(document.body.textContent).toContain('Import Word (.docx)')
    await act(async () => insertMoreBtn.click())

    // Toggle HTML source view (syntax-highlighted CodeEditor) & sanitize malicious script on exit
    const sourceBtn = container.querySelector<HTMLButtonElement>('button[aria-label="HTML source"]')!
    await act(async () => sourceBtn.click())
    expect(container.querySelector('.lumi-rt-source-editor [data-slot="code-editor-frame"]')?.getAttribute('data-language')).toBe('html')
    expect(await readSourceText(container)).toContain('Hello Aula')
    expect(formatHtmlSource('<section><p>One</p><p>Two</p></section>')).toContain('\n  <p>One</p>')

    await writeSourceText(container, '<p>Safe</p><script>alert(1)</script><img src="x" onerror="alert(2)">')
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

    // Image custom percentage width & unsized original image preserve cleanly
    const sizedImg = sanitizeRichTextHtml('<img src="/demo.png" style="width: 65%" data-align="center"><img src="/orig.png">')
    expect(sizedImg).toContain('width: 65%')
    expect(sizedImg).toContain('src="/orig.png"')

    // Math inline & block HTML preserve LaTeX attributes safely
    const mathHtml = sanitizeRichTextHtml('<span data-lumi-math="inline" data-latex="E = mc^2">E = mc^2</span><div data-lumi-math="block" data-latex="\\frac{a}{b}">\\frac{a}{b}</div>')
    expect(mathHtml).toContain('data-lumi-math="inline"')
    expect(mathHtml).toContain('data-latex="E = mc^2"')
    expect(mathHtml).toContain('data-lumi-math="block"')

    await act(async () => root.unmount())
    container.remove()
  })

  it('syncs toolbar heading and font size with cursor selection, omits static table bar, and uses Radix tooltips instead of native title', async () => {
    const { container, root } = await mount(
      <LumiRichTextEditor
        defaultValue='<h2>Release notes</h2><p><span style="font-size: 20px">Sized</span></p><table><tbody><tr><th>A</th><th>B</th></tr><tr><td>1</td><td>2</td></tr></tbody></table>'
        preset="full"
        ariaLabel="Sync test"
      />,
    )

    // No static table bar under the toolbar by default
    expect(container.querySelector('.lumi-rt-table-bar')).toBeNull()

    // Toolbar icon buttons use Radix Tooltip rather than native title attributes
    const boldBtn = container.querySelector<HTMLButtonElement>('button[aria-label="Bold"]')!
    expect(boldBtn).toBeTruthy()
    expect(boldBtn.getAttribute('title')).toBeNull()

    const headingSelect = container.querySelector<HTMLElement>('[aria-label="Heading"]')!
    const fontSizeSelect = container.querySelector<HTMLElement>('[aria-label="Font size"]')!
    const tableBtn = container.querySelector<HTMLButtonElement>('button[aria-label="Insert table"]')!
    const pm = container.querySelector('.lumi-rt-prosemirror') as (HTMLElement & { editor?: import('@tiptap/core').Editor }) | null
    expect(pm?.editor).toBeTruthy()

    // Move selection into <h2> and verify heading select reflects H2 and table button is inactive
    await act(async () => {
      pm!.editor!.commands.setTextSelection(2)
    })
    expect(headingSelect.getAttribute('data-value')).toBe('2')
    expect(headingSelect.textContent).toContain('H2')
    expect(fontSizeSelect.getAttribute('data-value')).toBe('__default__')
    expect(tableBtn.classList.contains('is-active')).toBe(false)

    // Move selection into the 20px span and verify heading resets to Paragraph and font size reflects 20px
    await act(async () => {
      pm!.editor!.commands.setTextSelection(18)
    })
    expect(headingSelect.getAttribute('data-value')).toBe('0')
    expect(fontSizeSelect.getAttribute('data-value')).toBe('20px')
    expect(fontSizeSelect.textContent).toContain('20px')

    // Move selection into the table and verify table button becomes active without rendering a static table bar
    const th = container.querySelector('th')!
    expect(th).toBeTruthy()
    const thPos = pm!.editor!.view.posAtDOM(th, 0)
    await act(async () => {
      pm!.editor!.commands.setTextSelection(thPos + 1)
    })
    expect(tableBtn.classList.contains('is-active')).toBe(true)
    expect(container.querySelector('.lumi-rt-table-bar')).toBeNull()

    await act(async () => root.unmount())
    container.remove()
  })

  it('mounts BubbleMenus without infinite update loops when DOM rects are available', async () => {
    const origGetClientRects = Range.prototype.getClientRects
    const origGetBoundingClientRect = Range.prototype.getBoundingClientRect
    const origRaf = window.requestAnimationFrame
    Range.prototype.getClientRects = (() => ({
      length: 1,
      0: { top: 0, left: 0, bottom: 10, right: 10, width: 10, height: 10, x: 0, y: 0, toJSON: () => ({}) },
      item: () => null,
      * [Symbol.iterator]() {},
    })) as unknown as typeof Range.prototype.getClientRects
    Range.prototype.getBoundingClientRect = (() => ({
      top: 0,
      left: 0,
      bottom: 10,
      right: 10,
      width: 10,
      height: 10,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    })) as unknown as typeof Range.prototype.getBoundingClientRect
    window.requestAnimationFrame = cb => window.setTimeout(cb, 0, 0)

    try {
      vi.resetModules()
      const { LumiRichTextEditor: BrowserRichTextEditor } = await import('../src/components/richtext/richtext-editor.js')
      const { container, root } = await mount(
        <div>
          <BrowserRichTextEditor
            defaultValue="<h2>Release notes</h2><p>Body text</p><table><tbody><tr><th>A</th><th>B</th></tr><tr><td>1</td><td>2</td></tr></tbody></table>"
            preset="full"
            ariaLabel="BubbleMenu stability"
          />
          <BrowserRichTextEditor
            defaultValue="<p>Second editor</p>"
            preset="standard"
            ariaLabel="Second editor"
          />
        </div>,
      )

      const pm = container.querySelector('.lumi-rt-prosemirror') as (HTMLElement & { editor?: import('@tiptap/core').Editor }) | null
      expect(pm?.editor).toBeTruthy()
      expect(container.querySelectorAll('.lumi-rt-body [data-slot="lumi-rt-menu-host"]').length).toBe(2)
      expect(document.body.querySelectorAll(':scope > [data-slot="lumi-rt-portal"]').length).toBe(0)

      const headingSelect = container.querySelector<HTMLElement>('[aria-label="Heading"]')!
      await act(async () => {
        pm!.editor!.commands.setTextSelection(2)
      })
      expect(headingSelect.getAttribute('data-value')).toBe('2')

      await act(async () => root.unmount())
      container.remove()
      expect(document.querySelectorAll('[data-slot="lumi-rt-menu-host"]').length).toBe(0)
    }
    finally {
      Range.prototype.getClientRects = origGetClientRects
      Range.prototype.getBoundingClientRect = origGetBoundingClientRect
      window.requestAnimationFrame = origRaf
      vi.resetModules()
    }
  })

  it('supports format="markdown" with round-trip Markdown source editing, math tokens, and filtered toolbar', async () => {
    const changes: string[] = []
    const { container, root } = await mount(
      <LumiRichTextEditor
        defaultValue={'## Hello & Welcome\n\n**Bold** and $E = mc^2$'}
        preset="full"
        format="markdown"
        ariaLabel="Markdown doc"
        onChange={next => changes.push(next)}
      />,
    )

    expect(container.querySelector('h2')?.textContent).toBe('Hello & Welcome')
    expect(container.querySelector('strong')?.textContent).toBe('Bold')
    expect(container.querySelector('[data-slot="lumi-rt-math-inline"]')).toBeTruthy()

    // HTML-only formatting controls are hidden in markdown mode
    expect(container.querySelector('[aria-label="Font size"]')).toBeNull()
    expect(container.querySelector('button[aria-label="Underline"]')).toBeNull()
    expect(container.querySelector('button[aria-label="Text color"]')).toBeNull()
    expect(container.querySelector('button[aria-label="Alignment"]')).toBeNull()

    // Markdown-compatible controls remain available
    expect(container.querySelector('button[aria-label="Bold"]')).toBeTruthy()
    expect(container.querySelector('button[aria-label="Insert table"]')).toBeTruthy()
    expect(container.querySelector('button[aria-label="Insert more"]')).toBeTruthy()

    // Toggle Markdown source view, edit raw Markdown, and commit
    const sourceBtn = container.querySelector<HTMLButtonElement>('button[aria-label="Markdown source"]')!
    expect(sourceBtn).toBeTruthy()
    await act(async () => sourceBtn.click())
    expect(container.querySelector('.lumi-rt-source-editor [data-slot="code-editor-frame"]')?.getAttribute('data-language')).toBe('markdown')
    const initialMdSource = await readSourceText(container)
    expect(initialMdSource).toContain('## Hello & Welcome')
    expect(initialMdSource).not.toContain('&amp;')
    expect(initialMdSource).toContain('$E = mc^2$')

    await writeSourceText(container, '# Updated\n\n&nbsp;\n\n&nbsp;\n\n- item')
    await act(async () => sourceBtn.click())

    expect(changes.at(-1)).toContain('# Updated')
    expect(container.querySelector('h1')?.textContent).toBe('Updated')
    expect(container.querySelector('li')?.textContent).toContain('item')

    // Re-open source view to verify empty paragraphs do not emit &nbsp; or triple blank lines
    await act(async () => sourceBtn.click())
    const reopenedMd = await readSourceText(container)
    expect(reopenedMd).not.toContain('&nbsp;')
    expect(reopenedMd).not.toMatch(/\n{3,}/)

    // Fenced code blocks preserve &amp; verbatim while regular text decodes &amp;
    await writeSourceText(container, 'A & B\n\n```html\n<span>&amp;</span>\n```')
    await act(async () => sourceBtn.click())
    await act(async () => sourceBtn.click())
    const fencedSource = await readSourceText(container)
    expect(fencedSource).toContain('A & B')
    expect(fencedSource).toContain('<span>&amp;</span>')

    await act(async () => root.unmount())
    container.remove()
  })

  it('blocks image paste uploads in readonly mode and rejects unsafe javascript: media URLs', async () => {
    const onUpload = vi.fn(async () => ({ url: 'https://example.com/a.png' }))
    const { container, root } = await mount(
      <LumiRichTextEditor defaultValue="<p>Readonly</p>" readonly onUpload={onUpload} />,
    )
    const pm = container.querySelector('.lumi-rt-prosemirror') as (HTMLElement & { editor?: import('@tiptap/core').Editor }) | null
    const file = new File(['x'], 'a.png', { type: 'image/png' })
    const pasteResult = pm!.editor!.view.props.handlePaste?.(
      pm!.editor!.view,
      { clipboardData: { files: [file] } } as unknown as ClipboardEvent,
      null as never,
    )
    expect(pasteResult).toBe(false)
    expect(onUpload).not.toHaveBeenCalled()

    await act(async () => root.unmount())
    container.remove()

    // Editable editor: verify javascript: URL in image popover is blocked
    const { container: c2, root: r2 } = await mount(
      <LumiRichTextEditor defaultValue="<p>Safe</p>" preset="full" />,
    )
    const imgBtn = c2.querySelector<HTMLButtonElement>('button[aria-label="Insert image"]')!
    await act(async () => imgBtn.click())
    const urlInput = document.querySelector<HTMLInputElement>('input[type="url"]')!
    expect(urlInput).toBeTruthy()
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
      setter.call(urlInput, 'javascript:alert(1)')
      urlInput.dispatchEvent(new Event('input', { bubbles: true }))
      urlInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    })
    expect(c2.querySelector('img')).toBeNull()

    await act(async () => r2.unmount())
    c2.remove()
  })

  it('cleans Office/WPS/WeChat paste clutter while keeping semantic structure and accent styles', () => {
    const dirty = [
      '<!--[if gte mso 9]><xml><w:WordDocument></w:WordDocument></xml><![endif]-->',
      '<style>.MsoNormal { font-family: SimSun; }</style>',
      '<p class="MsoNormal" style="mso-spacerun: yes; font-family: 宋体; background-color: #ffffff; color: rgb(0, 0, 0); text-align: center">',
      '<span style="color: #000000">Plain</span> ',
      '<span style="color: #dc2626">Accent</span> ',
      '<mark style="background-color: #fef08a">Marked</mark>',
      '<o:p></o:p></p>',
      '<table><tbody><tr><td>Cell</td></tr></tbody></table>',
    ].join('')

    const cleaned = cleanPastedHtml(dirty)
    expect(cleaned).not.toContain('MsoNormal')
    expect(cleaned).not.toContain('mso-spacerun')
    expect(cleaned).not.toContain('font-family')
    expect(cleaned).not.toContain('#ffffff')
    expect(cleaned).not.toContain('rgb(0, 0, 0)')
    expect(cleaned).not.toContain('<style')
    expect(cleaned).not.toContain('o:p')
    expect(cleaned).toContain('text-align: center')
    expect(cleaned).toContain('#dc2626')
    expect(cleaned).toContain('#fef08a')
    expect(cleaned).toContain('<table>')
  })

  it('detects styled paste generically and preserves editable styled HTML containers, spans, and SVGs natively', async () => {
    const styled = '<section style="padding: 12px; border-radius: 12px; background: linear-gradient(90deg, #eff6ff, #dbeafe)"><p style="letter-spacing: 1px">Editable <span style="padding: 2px 6px; background-color: #fef3c7; border-radius: 99px">badge</span> <svg viewBox="0 0 10 10"><circle cx="5" cy="5" r="4" /></svg></p><script>alert(1)</script><img src="https://example.com/test.png" style="border-radius: 8px" onerror="alert(2)"><img data-src="//example.com/lazy.png"></section>'
    expect(hasRichPasteStyles(styled)).toBe(true)

    const safeHtml = sanitizeStyledHtml(styled)
    expect(safeHtml).toContain('<section')
    expect(safeHtml).toContain('border-radius: 12px')
    expect(safeHtml).toContain('<svg')
    expect(safeHtml).not.toContain('<script')
    expect(safeHtml).not.toContain('onerror')
    expect(safeHtml).toContain('referrerpolicy="no-referrer"')
    expect(safeHtml).toContain('src="https://example.com/lazy.png"')

    const basic = preserveBasicPasteHtml('<p style="color: #000000; font-size: 18px; mso-line-height-rule: exactly">Basic</p><img src="https://example.com/basic.png">')
    expect(basic).toContain('font-size: 18px')
    expect(basic).toContain('color: #000000')
    expect(basic).not.toContain('mso-line-height-rule')
    expect(basic).toContain('referrerpolicy="no-referrer"')

    const cleanedImg = cleanPastedHtml('<img data-src="https://example.com/cleaned.png">')
    expect(cleanedImg).toContain('src="https://example.com/cleaned.png"')
    expect(cleanedImg).toContain('referrerpolicy="no-referrer"')

    const { container, root } = await mount(
      <LumiRichTextEditor
        defaultValue={safeHtml}
        preset="full"
        ariaLabel="Styled editable HTML"
      />,
    )
    expect(container.querySelector('.lumi-rt-body .lumi-rt-editor-content')).toBeTruthy()
    const section = container.querySelector('.lumi-rt-prosemirror section')
    expect(section).toBeTruthy()
    expect(section?.getAttribute('style')).toContain('border-radius: 12px')
    expect(section?.textContent).toContain('Editable')
    expect(section?.textContent).toContain('badge')
    expect(container.querySelector('[data-slot="lumi-rt-svg"] svg')).toBeTruthy()
    // Character count reflects real editable text inside styled containers (not 1)
    expect(container.querySelector('[data-slot="lumi-rt-footer"]')?.textContent).not.toContain('1 chars')

    // Round-trip through HTML source preserves section, inline span style, and svg
    const sourceBtn = container.querySelector<HTMLButtonElement>('button[aria-label="HTML source"]')!
    await act(async () => sourceBtn.click())
    const styledSource = await readSourceText(container)
    expect(styledSource).toContain('<section')
    expect(styledSource).toContain('border-radius: 12px')
    expect(styledSource).toContain('border-radius: 99px')
    expect(styledSource).toContain('<svg')

    await act(async () => root.unmount())
    container.remove()

    // Decorative empty styled boxes drop placeholder <br> / <p><br></p> / &nbsp;,
    // multiline inter-tag whitespace does NOT create phantom <p> blank lines,
    // inline spaces survive, data: URL semicolons survive CSS parsing, and nested flex child <div>s stay intact
    const decorative = `<section style="display: flex; background-image: url('data:image/svg+xml;utf8,<svg></svg>')">
      <section style="width: 8px; height: 8px; border-top: 1px solid #60a5fa"><br></section>
      <section style="clear: both;"><p><svg viewBox="0 0 1 1" style="float:left;line-height:0;width:0;"></svg></p></section>
      <section><br></section>
      <br>
      <section style="width: 8px; height: 8px; border-right: 1px solid #60a5fa"><p><br></p></section>
      <div><p><span>Flex</span> <span>item</span></p></div>
    </section>`
    const cleanDecorative = sanitizeStyledHtml(decorative)
    expect(cleanDecorative).not.toContain('<br>')
    expect(cleanDecorative).not.toContain('<p></p>')
    expect(cleanDecorative).not.toContain('<svg viewBox="0 0 1 1"')
    const mountedDeco = await mount(<LumiRichTextEditor defaultValue={cleanDecorative} preset="full" ariaLabel="Decorative" />)
    const outerSection = mountedDeco.container.querySelector('.lumi-rt-prosemirror > section')
    expect(outerSection?.querySelectorAll(':scope > p').length).toBe(0)
    const decoSections = mountedDeco.container.querySelectorAll('.lumi-rt-prosemirror section section')
    expect(decoSections.length).toBe(4)
    expect(decoSections[0]?.querySelector('p')).toBeNull()
    expect(decoSections[1]?.querySelector('p')).toBeNull()
    expect(decoSections[1]?.querySelector('svg')).toBeNull()
    expect(decoSections[2]?.querySelector('p')).toBeNull()
    expect(decoSections[3]?.querySelector('p')).toBeNull()
    expect(mountedDeco.container.querySelector('.lumi-rt-prosemirror section > div')?.textContent).toBe('Flex item')
    expect(outerSection?.getAttribute('style')).toContain('data:image/svg+xml;utf8')
    await act(async () => mountedDeco.root.unmount())
    mountedDeco.container.remove()

    // Two <p><br></p> blank lines passed directly via defaultValue (universal sanitizeRichTextHtml path)
    // stay 2 single blank lines (not doubled to 4), while mid-paragraph <br> is preserved.
    const rawBlankLines = '<section><p>Top</p><p><br></p><p><br></p><p>Line 1<br>Line 2</p></section>'
    const mountedBlanks = await mount(<LumiRichTextEditor defaultValue={rawBlankLines} preset="full" ariaLabel="Blank lines" />)
    const blankParagraphs = mountedBlanks.container.querySelectorAll('.lumi-rt-prosemirror section > p')
    expect(blankParagraphs.length).toBe(4)
    expect(blankParagraphs[1]?.querySelectorAll('br').length).toBeLessThanOrEqual(1)
    expect(blankParagraphs[2]?.querySelectorAll('br').length).toBeLessThanOrEqual(1)
    expect(blankParagraphs[3]?.querySelectorAll('br').length).toBe(1)
    await act(async () => mountedBlanks.root.unmount())
    mountedBlanks.container.remove()
  })

  it('applies default maxHeight for internal scrolling and supports explicit or unbounded maxHeight', async () => {
    const def = await mount(<LumiRichTextEditor defaultValue="<p>Default</p>" minHeight={240} ariaLabel="Default maxHeight" />)
    expect(def.container.querySelector('[data-slot="scroll-area"] [data-slot="scroll-area-viewport"].lumi-rt-body')).toBeTruthy()
    expect(def.container.querySelector('.lumi-rt-body[data-canvas-width="full"]')).toBeTruthy()
    const mobileBtn = def.container.querySelector<HTMLButtonElement>('[data-slot="lumi-rt-footer"] button[aria-label="Mobile 375px"]')!
    expect(mobileBtn).toBeTruthy()
    await act(async () => mobileBtn.click())
    expect(def.container.querySelector('.lumi-rt-body[data-canvas-width="mobile"]')).toBeTruthy()
    expect(def.container.querySelector<HTMLElement>('.lumi-rt-body')?.style.maxHeight).toMatch(/560px/)
    await act(async () => def.root.unmount())
    def.container.remove()

    const capped = await mount(<LumiRichTextEditor defaultValue="<p>Capped</p>" maxHeight={400} ariaLabel="Capped maxHeight" />)
    expect(capped.container.querySelector<HTMLElement>('.lumi-rt-body')?.style.maxHeight).toBe('400px')
    await act(async () => capped.root.unmount())
    capped.container.remove()

    const unbounded = await mount(<LumiRichTextEditor defaultValue="<p>Unbounded</p>" maxHeight="none" ariaLabel="Unbounded maxHeight" />)
    expect(unbounded.container.querySelector<HTMLElement>('.lumi-rt-body')?.style.maxHeight).toBe('')
    await act(async () => unbounded.root.unmount())
    unbounded.container.remove()

    const zero = await mount(<LumiRichTextEditor defaultValue="<p>Zero</p>" maxHeight={0} ariaLabel="Zero maxHeight" />)
    expect(zero.container.querySelector<HTMLElement>('.lumi-rt-body')?.style.maxHeight).toBe('')
    await act(async () => zero.root.unmount())
    zero.container.remove()
  })

  it('closes the rich text stream on abort even while a custom fetcher is waiting', async () => {
    const cancel = vi.fn()
    const handlers = createOpenAiRichTextHandlers({ url: '/ai' }, {
      fetcher: async () => new Response(new ReadableStream({ cancel }), { headers: { 'Content-Type': 'text/event-stream' } }),
    })
    const controller = new AbortController()
    const stream = await handlers.onAiComplete!({ action: 'polish', selection: 'Draft', contextBefore: '', contextAfter: '', format: 'html' }, controller.signal)
    if (typeof stream === 'string')
      throw new Error('Expected a stream')
    const pending = stream[Symbol.asyncIterator]().next()
    controller.abort()
    await expect(pending).resolves.toMatchObject({ done: true })
    expect(cancel).toHaveBeenCalledOnce()
  })

  it('builds OpenAI-compatible text SSE and image generation handlers with source attribution', async () => {
    const requests: Array<{ url: string, headers: Record<string, string>, body: any }> = []
    const fetcher = vi.fn(async (url: string, init?: RequestInit) => {
      const headers = (init?.headers ?? {}) as Record<string, string>
      const body = init?.body ? JSON.parse(String(init.body)) : {}
      requests.push({ url, headers, body })

      if (url.endsWith('/chat/completions')) {
        const enc = new TextEncoder()
        const stream = new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(enc.encode('data: {"choices":[{"delta":{"content":"Hello "}}]}\n\n'))
            controller.enqueue(enc.encode('data: {"choices":[{"delta":{"content":"AI"}}]}\n\n'))
            controller.enqueue(enc.encode('data: [DONE]\n\n'))
            controller.close()
          },
        })
        return new Response(stream, { status: 200, headers: { 'Content-Type': 'text/event-stream' } })
      }
      return new Response(JSON.stringify({ data: [{ url: 'https://cdn.example.com/gen.png' }] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    })

    const handlers = createOpenAiRichTextHandlers(
      { baseUrl: 'https://api.example.com/v1', apiKey: 'sk-test', model: 'gpt-4o-mini', source: 'article' },
      { fetcher },
    )
    expect(handlers.onAiComplete).toBeTruthy()
    expect(handlers.onAiImage).toBeTruthy()

    const chunks: string[] = []
    const stream = await handlers.onAiComplete!(
      { action: 'polish', selection: 'Draft', prompt: 'Make crisp', contextBefore: '', contextAfter: '', format: 'html' },
    )
    if (typeof stream === 'string') {
      chunks.push(stream)
    }
    else {
      for await (const chunk of stream)
        chunks.push(chunk)
    }
    expect(chunks.join('')).toBe('Hello AI')
    expect(chunks).toEqual(['Hello ', 'AI'])
    expect(requests[0]!.url).toBe('https://api.example.com/v1/chat/completions')
    expect(requests[0]!.headers.Authorization).toBe('Bearer sk-test')
    expect(requests[0]!.headers['X-Lumi-Source']).toBe('article')
    expect(requests[0]!.headers['X-Lumi-Action']).toBe('polish')
    expect(requests[0]!.body.metadata).toEqual({ source: 'article', action: 'polish' })

    const img = await handlers.onAiImage!({ prompt: 'Sunset', aspectRatio: '16:9', resolution: '2k' })
    expect(img.url).toBe('https://cdn.example.com/gen.png')
    expect(requests[1]!.url).toBe('https://api.example.com/v1/images/generations')
    expect(requests[1]!.headers['X-Lumi-Source']).toBe('article')
    expect(requests[1]!.headers['X-Lumi-Action']).toBe('image')
    expect(requests[1]!.body).toMatchObject({ prompt: 'Sunset', size: '2560x1440', aspect_ratio: '16:9', resolution: '2k' })
  })

  it('hides AI UI when unconfigured or disabled, and supports AI panel + AI image tab when enabled', async () => {
    // 1. Unconfigured: no AI button
    const plain = await mount(<LumiRichTextEditor defaultValue="<p>Plain</p>" preset="full" />)
    expect(plain.container.querySelector('button[aria-label="AI assistant"]')).toBeNull()
    await act(async () => plain.root.unmount())
    plain.container.remove()

    // 2. Explicitly disabled via ai={false}
    const disabledAi = await mount(
      <LumiRichTextEditor
        defaultValue="<p>No AI</p>"
        preset="full"
        ai={false}
        onAiComplete={async () => 'ignored'}
      />,
    )
    expect(disabledAi.container.querySelector('button[aria-label="AI assistant"]')).toBeNull()
    await act(async () => disabledAi.root.unmount())
    disabledAi.container.remove()

    // 3. Enabled: AI writing panel streams and inserts, AI image tab generates with 1K/2K/4K
    const onAiComplete = vi.fn(async function* () {
      yield 'Streamed '
      yield 'paragraph'
    })
    const onAiImage = vi.fn(async () => ({ url: 'https://cdn.example.com/ai-4k.png', name: 'ai-4k' }))
    const onChange = vi.fn()

    const { container, root } = await mount(
      <LumiRichTextEditor
        defaultValue="<p>Intro</p>"
        preset="full"
        onAiComplete={onAiComplete}
        onAiImage={onAiImage}
        onChange={onChange}
      />,
    )

    const aiBtn = container.querySelector<HTMLButtonElement>('button[aria-label="AI assistant"]')!
    expect(aiBtn).toBeTruthy()
    await act(async () => aiBtn.click())
    const aiPopover = document.querySelector('[data-slot="lumi-rt-ai-popover"]')!
    expect(aiPopover).toBeTruthy()

    const continueOpt = Array.from(aiPopover.querySelectorAll<HTMLButtonElement>('[role="menuitem"]'))
      .find(b => b.textContent?.includes('Continue'))!
    await act(async () => {
      continueOpt.click()
      await Promise.resolve()
    })
    expect(onAiComplete).toHaveBeenCalledTimes(1)
    expect(aiPopover.querySelector('.lumi-rt-ai-preview')?.textContent).toContain('Streamed paragraph')

    const insertBtn = Array.from(aiPopover.querySelectorAll<HTMLButtonElement>('.lumi-rt-ai-footer button'))
      .find(b => b.textContent?.includes('Insert'))!
    await act(async () => insertBtn.click())
    expect(container.querySelector('.lumi-rt-prosemirror')?.textContent).toContain('Streamed paragraph')

    await act(async () => root.unmount())
    container.remove()

    // 4. AI Image tab inside Image Popover (4K generation)
    const imgHost = await mount(
      <LumiRichTextEditor
        defaultValue="<p>Pic</p>"
        preset="full"
        onAiImage={onAiImage}
      />,
    )
    const imgBtn = imgHost.container.querySelector<HTMLButtonElement>('button[aria-label="Insert image"]')!
    expect(imgBtn).toBeTruthy()
    await act(async () => {
      imgBtn.click()
    })
    const tabs = Array.from(document.querySelectorAll<HTMLButtonElement>('[role="tab"]'))
    expect(tabs.map(b => b.textContent)).toContain('AI generate')
    const aiTab = tabs.find(b => b.textContent?.includes('AI'))!
    await act(async () => {
      aiTab.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }))
      aiTab.click()
    })

    const res4k = Array.from(document.querySelectorAll<HTMLButtonElement>('.lumi-rt-ai-choice'))
      .find(b => b.textContent?.includes('4K'))!
    await act(async () => res4k.click())
    const promptArea = document.querySelector<HTMLTextAreaElement>('[data-slot="lumi-rt-ai-image"] textarea')!
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!
      setter.call(promptArea, 'Minimal workspace banner')
      promptArea.dispatchEvent(new Event('input', { bubbles: true }))
    })
    const genBtn = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-slot="lumi-rt-ai-image"] button'))
      .find(b => b.textContent?.includes('Generate'))!
    await act(async () => genBtn.click())
    expect(onAiImage).toHaveBeenCalledWith(
      { prompt: 'Minimal workspace banner', aspectRatio: '16:9', resolution: '4k' },
      expect.any(AbortSignal),
    )

    await act(async () => imgHost.root.unmount())
    imgHost.container.remove()
  })

  it('filters slash commands by English and Chinese keywords', () => {
    const items = [
      { id: 'ai-image', group: 'ai' as const, label: 'AI generate image', keywords: ['ai', 'image', '生图'], isAi: true, run: () => {} },
      { id: 'h2', group: 'basic' as const, label: 'Heading 2', keywords: ['h2', '标题'], run: () => {} },
      { id: 'table', group: 'insert' as const, label: 'Insert table', keywords: ['table', '表格'], run: () => {} },
    ]
    expect(filterSlashCommands(items, '').length).toBe(3)
    expect(filterSlashCommands(items, '生图').map(i => i.id)).toEqual(['ai-image'])
    expect(filterSlashCommands(items, '表格').map(i => i.id)).toEqual(['table'])
    expect(filterSlashCommands(items, 'h2').map(i => i.id)).toEqual(['h2'])
  })
})
