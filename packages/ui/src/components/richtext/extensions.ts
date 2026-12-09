import type { Extensions } from '@tiptap/core'
import Highlight from '@tiptap/extension-highlight'
import { TaskItem, TaskList } from '@tiptap/extension-list'
import Subscript from '@tiptap/extension-subscript'
import Superscript from '@tiptap/extension-superscript'
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table'
import TextAlign from '@tiptap/extension-text-align'
import { Color, FontSize, LineHeight, TextStyle } from '@tiptap/extension-text-style'
import { CharacterCount, Placeholder } from '@tiptap/extensions'
import { Markdown } from '@tiptap/markdown'
import StarterKit from '@tiptap/starter-kit'
import DOMPurify from 'dompurify'
import {
  LumiAttachment,
  LumiBlockMath,
  LumiContainer,
  LumiGlobalInlineStyle,
  LumiImage,
  LumiInlineMath,
  LumiStyledSpan,
  LumiSvg,
  LumiVideo,
} from './nodes.js'

export interface RichTextExtensionOptions {
  placeholder?: string
  format?: 'html' | 'markdown'
}

export function createRichTextExtensions(options: RichTextExtensionOptions = {}): Extensions {
  const extensions: Extensions = [
    StarterKit.configure({
      heading: { levels: [1, 2, 3, 4, 5, 6] },
      link: {
        openOnClick: false,
        autolink: true,
        HTMLAttributes: { rel: 'noopener noreferrer nofollow' },
      },
    }),
    TextStyle,
    Color,
    FontSize,
    LineHeight,
    Highlight.configure({ multicolor: true }),
    TextAlign.configure({ types: ['heading', 'paragraph'] }),
    Subscript,
    Superscript,
    Table.configure({ resizable: true }),
    TableRow,
    TableHeader,
    TableCell,
    TaskList,
    TaskItem.configure({ nested: true }),
    Placeholder.configure({ placeholder: options.placeholder ?? '' }),
    CharacterCount,
    LumiImage.configure({ inline: false, allowBase64: true, HTMLAttributes: { referrerpolicy: 'no-referrer' } }),
    LumiVideo,
    LumiAttachment,
    LumiInlineMath,
    LumiBlockMath,
  ]
  if (options.format === 'markdown') {
    extensions.push(Markdown.configure({ markedOptions: { gfm: true } }))
  }
  else {
    extensions.push(LumiContainer, LumiStyledSpan, LumiSvg, LumiGlobalInlineStyle)
  }
  return extensions
}

const STYLED_BLOCK_TAGS = [
  'video',
  'source',
  'colgroup',
  'col',
  'section',
  'article',
  'figure',
  'figcaption',
  'svg',
  'path',
  'circle',
  'rect',
  'line',
  'polyline',
  'polygon',
  'g',
  'defs',
  'lineargradient',
  'stop',
]

const STYLED_BLOCK_ATTRS = [
  'controls',
  'target',
  'rel',
  'download',
  'referrerpolicy',
  'colspan',
  'rowspan',
  'colwidth',
  'data-align',
  'data-size',
  'data-lumi-attachment',
  'data-lumi-math',
  'data-latex',
  'data-type',
  'data-checked',
  'style',
  'width',
  'height',
  'viewbox',
  'd',
  'fill',
  'stroke',
  'stroke-width',
  'rx',
  'ry',
  'cx',
  'cy',
  'r',
  'x',
  'y',
  'x1',
  'y1',
  'x2',
  'y2',
  'points',
  'xmlns',
  'offset',
  'stop-color',
  'stop-opacity',
]

export function sanitizeRichTextHtml(html: string): string {
  if (!html)
    return ''
  let normalized = html
  if (typeof document !== 'undefined') {
    const template = document.createElement('template')
    template.innerHTML = html
    normalizeHtmlImages(template.content)
    collapseEmptyDecorativeBoxes(template.content)
    stripInterBlockWhitespace(template.content)
    stripTrailingParagraphBreaks(template.content)
    normalized = template.innerHTML
  }
  return DOMPurify.sanitize(normalized, {
    ADD_TAGS: STYLED_BLOCK_TAGS,
    ADD_ATTR: STYLED_BLOCK_ATTRS,
  })
}

export function hasRichPasteStyles(html: string): boolean {
  if (!html)
    return false
  return /<(?:section|article|style|svg)\b/i.test(html)
    || /style\s*=\s*["'][^"']*(?:color\s*:|background|font-size\s*:|font-family\s*:|border|padding|margin|box-shadow|border-radius|linear-gradient|display\s*:)/i.test(html)
}

function normalizeHtmlImages(container: ParentNode): void {
  for (const img of Array.from(container.querySelectorAll('img'))) {
    const rawSrc = (img.getAttribute('src') ?? '').trim()
    const dataSrc = (img.getAttribute('data-src') ?? img.getAttribute('_src') ?? '').trim()
    const effectiveSrc = (!rawSrc || /^data:image\//i.test(rawSrc)) && dataSrc ? dataSrc : rawSrc
    if (effectiveSrc) {
      const normalized = effectiveSrc.startsWith('//') ? `https:${effectiveSrc}` : effectiveSrc
      if (normalized !== rawSrc)
        img.setAttribute('src', normalized)
      if (/^https?:\/\//i.test(normalized) && !img.getAttribute('referrerpolicy'))
        img.setAttribute('referrerpolicy', 'no-referrer')
    }
  }
}

const DECORATIVE_BOX_STYLE_RE = /(?:border|background|width|height|padding|transform|box-shadow)/i
const BLOCK_CONTAINER_SELECTOR = 'section, div, article, figure, figcaption, header, footer, main, aside, nav, table, thead, tbody, tfoot, tr, ul, ol'
const BLOCK_TAGS = new Set([
  'SECTION',
  'DIV',
  'ARTICLE',
  'FIGURE',
  'FIGCAPTION',
  'HEADER',
  'FOOTER',
  'MAIN',
  'ASIDE',
  'NAV',
  'P',
  'H1',
  'H2',
  'H3',
  'H4',
  'H5',
  'H6',
  'UL',
  'OL',
  'LI',
  'TABLE',
  'THEAD',
  'TBODY',
  'TFOOT',
  'TR',
  'TD',
  'TH',
  'BLOCKQUOTE',
  'PRE',
  'HR',
])

function stripInterBlockWhitespace(container: ParentNode): void {
  const parents: ParentNode[] = [container, ...Array.from(container.querySelectorAll(BLOCK_CONTAINER_SELECTOR))]
  for (const parent of parents) {
    parent.normalize()
    for (const node of Array.from(parent.childNodes)) {
      if (node.nodeType !== 3)
        continue
      if (!/^[ \t\r\n]+$/.test(node.nodeValue ?? ''))
        continue
      const prev = node.previousSibling
      const next = node.nextSibling
      const prevIsBlock = prev?.nodeType === 1 && BLOCK_TAGS.has((prev as Element).tagName.toUpperCase())
      const nextIsBlock = next?.nodeType === 1 && BLOCK_TAGS.has((next as Element).tagName.toUpperCase())
      if (!prev || !next || prevIsBlock || nextIsBlock)
        node.parentNode?.removeChild(node)
    }
    for (const node of Array.from(parent.childNodes)) {
      if (node.nodeType !== 1 || (node as Element).tagName.toUpperCase() !== 'BR')
        continue
      const prev = node.previousSibling
      const next = node.nextSibling
      const prevEmptyOrBlock = !prev || (prev.nodeType === 1 && BLOCK_TAGS.has((prev as Element).tagName.toUpperCase()))
      const nextEmptyOrBlock = !next || (next.nodeType === 1 && BLOCK_TAGS.has((next as Element).tagName.toUpperCase()))
      if (prevEmptyOrBlock && nextEmptyOrBlock && (prev || next))
        node.parentNode?.removeChild(node)
    }
  }
}

function collapseEmptyDecorativeBoxes(container: ParentNode): void {
  // Remove zero-shape placeholder <svg></svg> tags used to keep empty layout boxes
  // alive in external HTML; otherwise ProseMirror wraps them in a 24px <p> line.
  for (const svg of Array.from(container.querySelectorAll('svg'))) {
    if (svg.children.length === 0 && (svg.textContent ?? '').trim() === '') {
      const parent = svg.parentElement
      svg.remove()
      if (parent && parent.tagName.toUpperCase() === 'P' && !parent.querySelector('br, img, svg, video, iframe') && (parent.textContent ?? '').replace(/[ \t\r\n]+/g, '') === '')
        parent.remove()
    }
  }

  const boxes = Array.from(container.querySelectorAll('section, div[style], article, figure')).reverse()
  for (const el of boxes) {
    if (el.hasAttribute('data-lumi-math') || el.hasAttribute('data-lumi-attachment'))
      continue
    const hasStyle = Boolean(el.getAttribute('style')?.trim())
    const nestedInStyled = Boolean(el.parentElement?.closest('section, div[style], article, figure'))
    if (!hasStyle && !nestedInStyled)
      continue
    if (el.querySelector('img, svg, video, iframe, table, ul, ol, hr, section, div, article, figure'))
      continue
    const text = (el.textContent ?? '').replace(/[\s\u00A0\u200B]+/g, '')
    if (text.length === 0 && el.childNodes.length > 0)
      el.innerHTML = ''
  }
}

/**
 * In HTML, a trailing `<br>` inside `<p><br></p>` represents 1 blank line.
 * If kept, ProseMirror parses `<br>` as a `hardBreak` and appends a second
 * `ProseMirror-trailingBreak`, doubling every blank line into 2 lines.
 * Removing the single trailing `<br>` leaves `<p></p>`, which ProseMirror
 * renders as exactly 1 blank line while preserving mid-paragraph `<br>` breaks.
 */
function stripTrailingParagraphBreaks(container: ParentNode): void {
  for (const el of Array.from(container.querySelectorAll('p, h1, h2, h3, h4, h5, h6, li'))) {
    let tail = el.lastChild
    const trailingWhitespace: Node[] = []
    while (tail && tail.nodeType === 3 && /^[ \t\r\n]+$/.test(tail.nodeValue ?? '')) {
      trailingWhitespace.push(tail)
      tail = tail.previousSibling
    }
    if (tail && tail.nodeType === 1 && (tail as Element).tagName.toUpperCase() === 'BR') {
      tail.parentNode?.removeChild(tail)
      for (const ws of trailingWhitespace)
        ws.parentNode?.removeChild(ws)
    }
  }
}

const FORMAT_BLOCK_OPEN_RE = /^<(?:section|div|article|figure|figcaption|p|h[1-6]|ul|ol|li|table|thead|tbody|tfoot|tr|th|td|blockquote|pre|colgroup)\b/i
const FORMAT_BLOCK_CLOSE_RE = /^<\/(?:section|div|article|figure|figcaption|p|h[1-6]|ul|ol|li|table|thead|tbody|tfoot|tr|th|td|blockquote|pre|colgroup)>/i
const FORMAT_VOID_BLOCK_RE = /^<(?:hr|col)\b[^>]*\/?>$/i

/**
 * Formats compact single-line HTML into readable indented lines for HTML source
 * mode while keeping `<pre>...</pre>` blocks verbatim.
 */
export function formatHtmlSource(html: string): string {
  if (!html)
    return ''
  const preBlocks: string[] = []
  const masked = html.replace(/<pre\b[^>]*>[\s\S]*?<\/pre>/gi, (match) => {
    const token = `__LUMI_PRE_${preBlocks.length}__`
    preBlocks.push(match)
    return token
  })
  const tokens = masked
    .replace(/>\s*</g, '>\n<')
    .split('\n')
    .map(line => line.trim())
    .filter(Boolean)

  const lines: string[] = []
  let depth = 0
  for (const token of tokens) {
    const isClose = FORMAT_BLOCK_CLOSE_RE.test(token)
    const isOpen = FORMAT_BLOCK_OPEN_RE.test(token) && !/\/>$/.test(token)
    const hasMatchingClose = isOpen && /^<([a-z0-9-]+)\b[^>]*>.*<\/\1>$/i.test(token)
    if (isClose && !isOpen)
      depth = Math.max(0, depth - 1)
    lines.push(`${'  '.repeat(depth)}${token}`)
    if (isOpen && !hasMatchingClose && !FORMAT_VOID_BLOCK_RE.test(token))
      depth += 1
  }
  return lines.join('\n').replace(/__LUMI_PRE_(\d+)__/g, (_, i: string) => preBlocks[Number(i)] ?? '')
}

export function sanitizeStyledHtml(html: string): string {
  if (!html)
    return ''
  const stripped = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(?:style|xml|title)\b[^>]*>[\s\S]*?<\/(?:style|xml|title)>/gi, '')
    .replace(/<(?:meta|link)\b[^>]*\/?>/gi, '')
    .replace(/<\/?o:p[^>]*>/gi, '')
  return sanitizeRichTextHtml(stripped).trim()
}

export function preserveBasicPasteHtml(html: string): string {
  if (!html)
    return ''
  const stripped = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(?:style|xml|title)\b[^>]*>[\s\S]*?<\/(?:style|xml|title)>/gi, '')
    .replace(/<(?:meta|link)\b[^>]*\/?>/gi, '')
    .replace(/<\/?o:p[^>]*>/gi, '')

  if (typeof document === 'undefined')
    return sanitizeRichTextHtml(stripped)

  const template = document.createElement('template')
  template.innerHTML = stripped
  for (const el of Array.from(template.content.querySelectorAll('*'))) {
    const style = el.getAttribute('style')
    if (!style)
      continue
    const kept = style
      .split(';')
      .map(part => part.trim())
      .filter((part) => {
        const colon = part.indexOf(':')
        if (colon <= 0)
          return false
        const prop = part.slice(0, colon).trim().toLowerCase()
        return ALLOWED_PASTE_STYLE_PROPS.has(prop)
      })
      .join('; ')
    if (kept)
      el.setAttribute('style', kept)
    else
      el.removeAttribute('style')
  }
  return sanitizeRichTextHtml(template.innerHTML)
}

const NEUTRAL_PASTE_COLORS = new Set([
  '#000',
  '#000000',
  'black',
  'windowtext',
  'auto',
  'rgb(0,0,0)',
  'rgb(34,34,34)',
  'rgb(51,51,51)',
  'rgba(0,0,0,1)',
  '#fff',
  '#ffffff',
  'white',
  'rgb(255,255,255)',
  'rgba(255,255,255,1)',
])

const ALLOWED_PASTE_STYLE_PROPS = new Set([
  'text-align',
  'font-size',
  'line-height',
  'width',
  'font-weight',
  'font-style',
  'text-decoration',
  'color',
  'background-color',
])

function cleanStyleAttr(rawStyle: string, tagName: string): string {
  const kept: string[] = []
  for (const part of rawStyle.split(';')) {
    const colon = part.indexOf(':')
    if (colon <= 0)
      continue
    const prop = part.slice(0, colon).trim().toLowerCase()
    const val = part.slice(colon + 1).trim()
    if (!val || prop.startsWith('mso-') || !ALLOWED_PASTE_STYLE_PROPS.has(prop))
      continue
    if (prop === 'background-color' && tagName !== 'MARK')
      continue
    if (prop === 'color') {
      const normalized = val.toLowerCase().replace(/\s+/g, '')
      if (NEUTRAL_PASTE_COLORS.has(normalized))
        continue
    }
    kept.push(`${prop}: ${val}`)
  }
  return kept.join('; ')
}

/**
 * Strips external paste clutter (comments, style/meta tags, hardcoded
 * black/white text or background colors that break dark mode, external class
 * names, and empty `<span>`/`<font>` wrappers) while preserving headings,
 * emphasis, lists, links, images, and tables.
 */
export function cleanPastedHtml(html: string): string {
  if (!html)
    return ''
  const stripped = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(?:style|xml|meta|link|title)\b[^>]*>[\s\S]*?<\/(?:style|xml|title)>/gi, '')
    .replace(/<(?:meta|link)\b[^>]*\/?>/gi, '')
    .replace(/<\/?o:p[^>]*>/gi, '')

  if (typeof document === 'undefined')
    return sanitizeRichTextHtml(stripped)

  const template = document.createElement('template')
  template.innerHTML = stripped

  const elements = Array.from(template.content.querySelectorAll('*')).reverse()
  for (const el of elements) {
    const tag = el.tagName.toUpperCase()
    if (tag === 'STYLE' || tag === 'META' || tag === 'LINK' || tag === 'TITLE' || tag === 'SCRIPT' || tag === 'XML') {
      el.remove()
      continue
    }

    const cls = el.getAttribute('class')
    if (cls) {
      const filtered = tag === 'CODE'
        ? cls.split(/\s+/).filter(c => /^language-/i.test(c))
        : []
      if (filtered.length > 0)
        el.setAttribute('class', filtered.join(' '))
      else
        el.removeAttribute('class')
    }

    el.removeAttribute('lang')
    el.removeAttribute('dir')

    const style = el.getAttribute('style')
    if (style !== null) {
      const cleaned = cleanStyleAttr(style, tag)
      if (cleaned)
        el.setAttribute('style', cleaned)
      else
        el.removeAttribute('style')
    }

    if ((tag === 'SPAN' || tag === 'FONT') && el.attributes.length === 0) {
      el.replaceWith(...Array.from(el.childNodes))
    }
  }

  return sanitizeRichTextHtml(template.innerHTML)
}
