import type { NodeViewProps } from '@tiptap/react'
import type { CSSProperties, ReactElement } from 'react'
import {
  TextAlignCenterIcon as AlignCenterData,
  TextAlignLeftIcon as AlignLeftData,
  TextAlignRightIcon as AlignRightData,
  ArrowExpand01Icon as OriginalSizeData,
} from '@hugeicons/core-free-icons'
import { Extension, Mark, mergeAttributes, Node } from '@tiptap/core'
import Image from '@tiptap/extension-image'
import { NodeViewWrapper, ReactNodeViewRenderer } from '@tiptap/react'
import DOMPurify from 'dompurify'
import { Tooltip as TooltipPrimitive } from 'radix-ui'
import { useEffect, useRef, useState } from 'react'
import { createOutlineIcon, TrashIcon } from '../../icons.js'
import { Button } from '../../internal/shadcn/button.js'
import { Popover, PopoverAnchor, PopoverContent } from '../../internal/shadcn/popover.js'
import { Textarea } from '../../internal/shadcn/textarea.js'
import { cn } from '../../internal/utils.js'
import { useUiText } from '../text.js'
import { useRenderedMath } from './math.js'
import { RichTextTooltip } from './toolbar.js'

const AlignLeftIcon = createOutlineIcon(AlignLeftData, 'align-left')
const AlignCenterIcon = createOutlineIcon(AlignCenterData, 'align-center')
const AlignRightIcon = createOutlineIcon(AlignRightData, 'align-right')
const OriginalSizeIcon = createOutlineIcon(OriginalSizeData, 'original-size')

const UNSAFE_CSS_RE = /expression\s*\(|javascript\s*:|vbscript\s*:|behavior\s*:|-moz-binding/i
const CONTAINER_TAGS = new Set(['section', 'div', 'article', 'figure', 'figcaption'])
const IMAGE_OMIT_STYLE_PROPS = new Set(['width'])
const SPAN_OMIT_STYLE_PROPS = new Set(['color', 'font-size', 'line-height'])
const BLOCK_OMIT_STYLE_PROPS = new Set(['text-align'])

function splitCssDeclarations(raw: string): string[] {
  const parts: string[] = []
  let start = 0
  let quote: '"' | '\'' | null = null
  let parenDepth = 0
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i]!
    if (quote) {
      if (ch === '\\') {
        i += 1
        continue
      }
      if (ch === quote)
        quote = null
      continue
    }
    if (ch === '"' || ch === '\'') {
      quote = ch
    }
    else if (ch === '(') {
      parenDepth += 1
    }
    else if (ch === ')' && parenDepth > 0) {
      parenDepth -= 1
    }
    else if (ch === ';' && parenDepth === 0) {
      parts.push(raw.slice(start, i))
      start = i + 1
    }
  }
  if (start < raw.length)
    parts.push(raw.slice(start))
  return parts
}

function sanitizeCssStyle(raw: string | null | undefined, omitProps?: Set<string>): string | null {
  if (!raw)
    return null
  const kept: string[] = []
  for (const part of splitCssDeclarations(raw)) {
    const colon = part.indexOf(':')
    if (colon <= 0)
      continue
    const prop = part.slice(0, colon).trim().toLowerCase()
    const val = part.slice(colon + 1).trim()
    if (!prop || !val || prop.startsWith('mso-') || UNSAFE_CSS_RE.test(part))
      continue
    if (omitProps?.has(prop))
      continue
    kept.push(`${prop}: ${val}`)
  }
  return kept.length > 0 ? kept.join('; ') : null
}

const CAMEL_CASE_RE = /-([a-z])/g
const PERCENT_WIDTH_RE = /^(\d+(?:\.\d+)?)%$/
const NON_NUMERIC_DOT_RE = /[^\d.]/g
const INLINE_MATH_RE = /^\$(?!\s)((?:\\.|[^$\n])+)(?<!\s)\$/
const BLOCK_MATH_RE = /^\$\$(?:\r?\n)?([\s\S]+?)(?:\r?\n)?\$\$(?:\r?\n|$)/

function cssToReactStyle(css: string | null | undefined): CSSProperties | undefined {
  if (!css)
    return undefined
  const out: Record<string, string> = {}
  let hasAny = false
  for (const part of splitCssDeclarations(css)) {
    const colon = part.indexOf(':')
    if (colon <= 0)
      continue
    const prop = part.slice(0, colon).trim().toLowerCase()
    const val = part.slice(colon + 1).trim()
    if (!prop || !val || prop.startsWith('--') || UNSAFE_CSS_RE.test(part))
      continue
    const camel = prop.replace(CAMEL_CASE_RE, (_, ch: string) => ch.toUpperCase())
    out[camel] = val
    hasAny = true
  }
  return hasAny ? (out as CSSProperties) : undefined
}

function sanitizeSvgHtml(raw: string): string {
  if (!raw)
    return ''
  return DOMPurify.sanitize(raw, {
    USE_PROFILES: { svg: true, svgFilters: true },
  })
}

function percentFromWidth(width: string | undefined): string {
  const match = width?.match(PERCENT_WIDTH_RE)
  return match?.[1] ?? ''
}

function MediaWidthInput({
  width,
  allowOriginal,
  onChange,
}: {
  width: string | undefined
  allowOriginal?: boolean
  onChange: (next: string | null) => void
}): ReactElement {
  const { t } = useUiText()
  const [draft, setDraft] = useState(() => percentFromWidth(width))

  useEffect(() => {
    setDraft(percentFromWidth(width))
  }, [width])

  const commit = (): void => {
    const trimmed = draft.trim()
    if (!trimmed) {
      if (allowOriginal)
        onChange(null)
      else
        setDraft(percentFromWidth(width))
      return
    }
    const parsed = Number(trimmed)
    if (!Number.isFinite(parsed)) {
      setDraft(percentFromWidth(width))
      return
    }
    const clamped = Math.min(100, Math.max(10, Math.round(parsed)))
    setDraft(String(clamped))
    onChange(`${clamped}%`)
  }

  const label = t('lumi.richText.customWidth', 'Custom width (%)')

  return (
    <RichTextTooltip label={label}>
      <label
        className="lumi-rt-media-width"
        onMouseDown={e => e.stopPropagation()}
        onClick={e => e.stopPropagation()}
      >
        <input
          type="text"
          inputMode="numeric"
          className="lumi-rt-media-width__input"
          aria-label={t('lumi.richText.widthPercent', 'Width %')}
          placeholder="auto"
          value={draft}
          onChange={e => setDraft(e.target.value.replace(NON_NUMERIC_DOT_RE, ''))}
          onBlur={commit}
          onKeyDown={(e) => {
            e.stopPropagation()
            if (e.key === 'Enter') {
              e.preventDefault()
              commit()
              e.currentTarget.blur()
            }
            else if (e.key === 'Escape') {
              e.preventDefault()
              setDraft(percentFromWidth(width))
              e.currentTarget.blur()
            }
          }}
        />
        <span className="lumi-rt-media-width__unit">%</span>
      </label>
    </RichTextTooltip>
  )
}

type MediaAlign = 'left' | 'center' | 'right'

function formatByteSize(bytes: number | undefined): string {
  if (!bytes || !Number.isFinite(bytes) || bytes <= 0)
    return ''
  if (bytes < 1024)
    return `${bytes} B`
  if (bytes < 1024 * 1024)
    return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function ImageNodeView({ node, updateAttributes, deleteNode, selected, editor }: NodeViewProps): ReactElement {
  const { t } = useUiText()
  const imgRef = useRef<HTMLImageElement>(null)
  const resizeCleanupRef = useRef<(() => void) | null>(null)
  const [resizing, setResizing] = useState(false)
  const editable = editor.isEditable
  const isMarkdown = Boolean((editor.storage as unknown as Record<string, unknown>).markdown)
  const explicitAlign = (node.attrs.align as MediaAlign | null | undefined) ?? null
  const activeAlign: MediaAlign = explicitAlign || 'left'
  const width = node.attrs.width as string | undefined
  const src = String(node.attrs.src ?? '')
  const alt = String(node.attrs.alt ?? '')

  useEffect(() => () => {
    resizeCleanupRef.current?.()
  }, [])

  const startResize = (event: React.MouseEvent): void => {
    if (!editable || isMarkdown || !imgRef.current)
      return
    event.preventDefault()
    event.stopPropagation()
    resizeCleanupRef.current?.()
    const startX = event.clientX
    const startWidth = imgRef.current.getBoundingClientRect().width
    const prevUserSelect = document.body.style.userSelect
    document.body.style.userSelect = 'none'
    setResizing(true)
    const onMove = (moveEvent: MouseEvent): void => {
      const next = Math.max(64, Math.round(startWidth + (moveEvent.clientX - startX)))
      updateAttributes({ width: `${next}px` })
    }
    const cleanup = (): void => {
      setResizing(false)
      document.body.style.userSelect = prevUserSelect
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', cleanup)
      if (resizeCleanupRef.current === cleanup)
        resizeCleanupRef.current = null
    }
    resizeCleanupRef.current = cleanup
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', cleanup)
  }

  return (
    <NodeViewWrapper
      className={cn(
        'lumi-rt-media-wrap',
        explicitAlign ? `lumi-rt-align-${explicitAlign}` : 'lumi-rt-align-inherit',
        selected && 'is-selected',
        resizing && 'is-resizing',
      )}
      data-slot="lumi-rt-image"
      data-align={explicitAlign || undefined}
    >
      <div className={cn('lumi-rt-media-frame', Boolean(width) && 'is-sized')} style={width ? { width } : undefined}>
        <img
          ref={imgRef}
          src={src}
          alt={alt}
          title={node.attrs.title ? String(node.attrs.title) : undefined}
          style={cssToReactStyle(node.attrs.inlineStyle as string | undefined)}
          referrerPolicy="no-referrer"
          draggable={false}
          className="lumi-rt-image-el"
        />
        {editable && selected && (
          <>
            <TooltipPrimitive.Provider delayDuration={250} skipDelayDuration={120}>
              <div className="lumi-glass-panel lumi-rt-media-bar" contentEditable={false}>
                {!isMarkdown && (
                  <>
                    {([
                      ['left', t('lumi.richText.alignLeft', 'Align left'), AlignLeftIcon],
                      ['center', t('lumi.richText.alignCenter', 'Align center'), AlignCenterIcon],
                      ['right', t('lumi.richText.alignRight', 'Align right'), AlignRightIcon],
                    ] as const).map(([dir, label, Icon]) => (
                      <RichTextTooltip key={dir} label={label}>
                        <button
                          type="button"
                          className={cn('lumi-rt-media-btn', activeAlign === dir && 'is-active')}
                          aria-label={label}
                          aria-pressed={activeAlign === dir}
                          onMouseDown={e => e.preventDefault()}
                          onClick={() => updateAttributes({ align: dir })}
                        >
                          <Icon className="size-3.5" />
                        </button>
                      </RichTextTooltip>
                    ))}
                    <span className="lumi-rt-bubble-sep" aria-hidden="true" />
                    <RichTextTooltip label={t('lumi.richText.originalSize', 'Original size')}>
                      <button
                        type="button"
                        className={cn('lumi-rt-media-btn', !width && 'is-active')}
                        aria-label={t('lumi.richText.originalSize', 'Original size')}
                        aria-pressed={!width}
                        onMouseDown={e => e.preventDefault()}
                        onClick={() => updateAttributes({ width: null })}
                      >
                        <OriginalSizeIcon className="size-3.5" />
                      </button>
                    </RichTextTooltip>
                    {(['50%', '100%'] as const).map(preset => (
                      <RichTextTooltip key={preset} label={preset}>
                        <button
                          type="button"
                          className={cn('lumi-rt-media-btn', width === preset && 'is-active')}
                          aria-label={preset}
                          aria-pressed={width === preset}
                          onMouseDown={e => e.preventDefault()}
                          onClick={() => updateAttributes({ width: preset })}
                        >
                          {preset}
                        </button>
                      </RichTextTooltip>
                    ))}
                    <MediaWidthInput
                      width={width}
                      allowOriginal
                      onChange={next => updateAttributes({ width: next })}
                    />
                    <span className="lumi-rt-bubble-sep" aria-hidden="true" />
                  </>
                )}
                <RichTextTooltip label={t('lumi.common.delete', 'Delete')}>
                  <button
                    type="button"
                    className="lumi-rt-media-btn lumi-rt-media-btn--danger"
                    aria-label={t('lumi.common.delete', 'Delete')}
                    onMouseDown={e => e.preventDefault()}
                    onClick={() => deleteNode()}
                  >
                    <TrashIcon className="size-3.5" />
                  </button>
                </RichTextTooltip>
              </div>
            </TooltipPrimitive.Provider>
            {!isMarkdown && (
              <span
                className="lumi-rt-resize-handle"
                contentEditable={false}
                title={t('lumi.richText.resize', 'Drag to resize')}
                onMouseDown={startResize}
              />
            )}
          </>
        )}
      </div>
    </NodeViewWrapper>
  )
}

export const LumiImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      width: {
        default: null,
        parseHTML: element => element.style.width || element.getAttribute('width') || null,
        renderHTML: attrs => (attrs.width ? { style: `width: ${attrs.width}` } : {}),
      },
      align: {
        default: null,
        parseHTML: element => element.getAttribute('data-align') || null,
        renderHTML: attrs => (attrs.align ? { 'data-align': attrs.align } : {}),
      },
      inlineStyle: {
        default: null,
        parseHTML: element => sanitizeCssStyle(element.getAttribute('style'), IMAGE_OMIT_STYLE_PROPS),
        renderHTML: attrs => (attrs.inlineStyle ? { style: String(attrs.inlineStyle) } : {}),
      },
    }
  },
  addNodeView() {
    return ReactNodeViewRenderer(ImageNodeView)
  },
})

function VideoNodeView({ node, updateAttributes, deleteNode, selected, editor }: NodeViewProps): ReactElement {
  const { t } = useUiText()
  const editable = editor.isEditable
  const align = (node.attrs.align as MediaAlign | undefined) || 'left'
  const width = (node.attrs.width as string | undefined) || '100%'
  const src = String(node.attrs.src ?? '')

  return (
    <NodeViewWrapper
      className={cn('lumi-rt-media-wrap', `lumi-rt-align-${align}`, selected && 'is-selected')}
      data-slot="lumi-rt-video"
    >
      <div className="lumi-rt-media-frame" style={{ width }}>
        <video src={src} controls className="lumi-rt-video-el" />
        {editable && selected && (
          <TooltipPrimitive.Provider delayDuration={250} skipDelayDuration={120}>
            <div className="lumi-glass-panel lumi-rt-media-bar" contentEditable={false}>
              {([
                ['left', t('lumi.richText.alignLeft', 'Align left'), AlignLeftIcon],
                ['center', t('lumi.richText.alignCenter', 'Align center'), AlignCenterIcon],
                ['right', t('lumi.richText.alignRight', 'Align right'), AlignRightIcon],
              ] as const).map(([dir, label, Icon]) => (
                <RichTextTooltip key={dir} label={label}>
                  <button
                    type="button"
                    className={cn('lumi-rt-media-btn', align === dir && 'is-active')}
                    aria-label={label}
                    aria-pressed={align === dir}
                    onMouseDown={e => e.preventDefault()}
                    onClick={() => updateAttributes({ align: dir })}
                  >
                    <Icon className="size-3.5" />
                  </button>
                </RichTextTooltip>
              ))}
              <span className="lumi-rt-bubble-sep" aria-hidden="true" />
              {(['50%', '75%', '100%'] as const).map(preset => (
                <RichTextTooltip key={preset} label={preset}>
                  <button
                    type="button"
                    className={cn('lumi-rt-media-btn', width === preset && 'is-active')}
                    aria-label={preset}
                    aria-pressed={width === preset}
                    onMouseDown={e => e.preventDefault()}
                    onClick={() => updateAttributes({ width: preset })}
                  >
                    {preset}
                  </button>
                </RichTextTooltip>
              ))}
              <MediaWidthInput
                width={width}
                onChange={next => updateAttributes({ width: next ?? '100%' })}
              />
              <span className="lumi-rt-bubble-sep" aria-hidden="true" />
              <RichTextTooltip label={t('lumi.common.delete', 'Delete')}>
                <button
                  type="button"
                  className="lumi-rt-media-btn lumi-rt-media-btn--danger"
                  aria-label={t('lumi.common.delete', 'Delete')}
                  onMouseDown={e => e.preventDefault()}
                  onClick={() => deleteNode()}
                >
                  <TrashIcon className="size-3.5" />
                </button>
              </RichTextTooltip>
            </div>
          </TooltipPrimitive.Provider>
        )}
      </div>
    </NodeViewWrapper>
  )
}

export const LumiVideo = Node.create({
  name: 'lumiVideo',
  group: 'block',
  atom: true,
  draggable: true,
  addAttributes() {
    return {
      src: { default: null },
      width: {
        default: '100%',
        parseHTML: element => element.style.width || element.getAttribute('width') || '100%',
        renderHTML: attrs => (attrs.width ? { style: `width: ${attrs.width}` } : {}),
      },
      align: {
        default: 'left',
        parseHTML: element => element.getAttribute('data-align') || 'left',
        renderHTML: attrs => ({ 'data-align': attrs.align || 'left' }),
      },
    }
  },
  parseHTML() {
    return [{ tag: 'video[src]' }]
  },
  renderHTML({ HTMLAttributes }) {
    return ['video', mergeAttributes({ controls: 'true' }, HTMLAttributes)]
  },
  addNodeView() {
    return ReactNodeViewRenderer(VideoNodeView)
  },
})

function AttachmentNodeView({ node, deleteNode, selected, editor }: NodeViewProps): ReactElement {
  const { t } = useUiText()
  const editable = editor.isEditable
  const href = String(node.attrs.href ?? '')
  const name = String(node.attrs.name || href.split('/').pop() || 'attachment')
  const size = typeof node.attrs.size === 'number' ? node.attrs.size : Number(node.attrs.size || 0)
  const sizeText = formatByteSize(size)

  return (
    <NodeViewWrapper as="span" className={cn('lumi-rt-attachment', selected && 'is-selected')} data-slot="lumi-rt-attachment">
      <a href={href} download={name} target="_blank" rel="noopener noreferrer" className="lumi-rt-attachment__link" contentEditable={false}>
        <span className="lumi-rt-attachment__name">{name}</span>
        {sizeText && <span className="lumi-rt-attachment__size">{sizeText}</span>}
      </a>
      {editable && (
        <TooltipPrimitive.Provider delayDuration={250}>
          <RichTextTooltip label={t('lumi.common.delete', 'Delete')}>
            <button
              type="button"
              className="lumi-rt-attachment__remove"
              aria-label={t('lumi.common.delete', 'Delete')}
              contentEditable={false}
              onMouseDown={e => e.preventDefault()}
              onClick={() => deleteNode()}
            >
              ×
            </button>
          </RichTextTooltip>
        </TooltipPrimitive.Provider>
      )}
    </NodeViewWrapper>
  )
}

export const LumiAttachment = Node.create({
  name: 'lumiAttachment',
  group: 'inline',
  inline: true,
  atom: true,
  addAttributes() {
    return {
      href: { default: null },
      name: { default: '' },
      size: {
        default: 0,
        parseHTML: element => Number(element.getAttribute('data-size') || 0),
        renderHTML: attrs => (attrs.size ? { 'data-size': String(attrs.size) } : {}),
      },
    }
  },
  parseHTML() {
    return [{
      tag: 'a[data-lumi-attachment]',
      getAttrs: (element) => {
        if (typeof element === 'string')
          return false
        return {
          href: element.getAttribute('href'),
          name: element.getAttribute('download') || element.textContent || '',
          size: Number(element.getAttribute('data-size') || 0),
        }
      },
    }]
  },
  renderHTML({ HTMLAttributes, node }) {
    const name = String(node.attrs.name || 'attachment')
    return [
      'a',
      mergeAttributes(
        {
          'data-lumi-attachment': 'true',
          'download': name,
          'target': '_blank',
          'rel': 'noopener noreferrer',
        },
        HTMLAttributes,
      ),
      name,
    ]
  },
  renderMarkdown(node) {
    const name = String(node.attrs?.name || 'attachment')
    const href = String(node.attrs?.href ?? '')
    return `[${name}](${href})`
  },
  addNodeView() {
    return ReactNodeViewRenderer(AttachmentNodeView)
  },
})

function MathNodeView({ node, updateAttributes, deleteNode, selected, editor }: NodeViewProps): ReactElement {
  const { t } = useUiText()
  const editable = editor.isEditable
  const display = node.type.name === 'lumiBlockMath'
  const latex = String(node.attrs.latex ?? '')
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState(latex)
  const skipCommitRef = useRef(false)
  const rendered = useRenderedMath(open ? draft : latex, display)

  useEffect(() => {
    setDraft(latex)
  }, [latex])

  useEffect(() => {
    if (!selected)
      setOpen(false)
  }, [selected])

  const commit = (): void => {
    const trimmed = draft.trim()
    if (!trimmed) {
      deleteNode()
      return
    }
    if (trimmed !== latex)
      updateAttributes({ latex: trimmed })
  }

  const handleOpenChange = (nextOpen: boolean): void => {
    if (!nextOpen) {
      if (skipCommitRef.current)
        skipCommitRef.current = false
      else
        commit()
    }
    setOpen(nextOpen)
  }

  return (
    <Popover open={editable && open} onOpenChange={handleOpenChange}>
      <PopoverAnchor asChild>
        <NodeViewWrapper
          as={display ? 'div' : 'span'}
          className={cn('lumi-rt-math', display ? 'lumi-rt-math--block' : 'lumi-rt-math--inline', (selected || open) && 'is-selected')}
          data-slot={display ? 'lumi-rt-math-block' : 'lumi-rt-math-inline'}
          onClick={() => {
            if (editable)
              setOpen(true)
          }}
        >
          {rendered
            ? <span className="lumi-rt-math__render" contentEditable={false} dangerouslySetInnerHTML={{ __html: rendered }} />
            : <code className="lumi-rt-math__fallback" contentEditable={false}>{(open ? draft : latex) || 'LaTeX'}</code>}
        </NodeViewWrapper>
      </PopoverAnchor>
      <PopoverContent className="w-80 p-2.5" side="bottom" align="center" sideOffset={8}>
        <div className="flex flex-col gap-2">
          <Textarea
            autoFocus
            rows={display ? 3 : 2}
            className="min-h-14 font-mono text-xs"
            aria-label={t('lumi.richText.math', 'Formula')}
            placeholder={t('lumi.richText.mathPlaceholder', 'LaTeX, e.g. E = mc^2')}
            value={draft}
            onChange={e => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                e.preventDefault()
                commit()
                setOpen(false)
              }
              else if (!display && e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                commit()
                setOpen(false)
              }
              else if (e.key === 'Escape') {
                e.preventDefault()
                skipCommitRef.current = true
                setDraft(latex)
                setOpen(false)
              }
            }}
          />
          <div className="flex items-center justify-between gap-1.5">
            <TooltipPrimitive.Provider delayDuration={250}>
              <RichTextTooltip label={t('lumi.common.delete', 'Delete')}>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="text-destructive hover:text-destructive"
                  aria-label={t('lumi.common.delete', 'Delete')}
                  onClick={() => {
                    setOpen(false)
                    deleteNode()
                  }}
                >
                  <TrashIcon className="size-3.5" />
                </Button>
              </RichTextTooltip>
            </TooltipPrimitive.Provider>
            <Button
              type="button"
              variant="default"
              onClick={() => {
                commit()
                setOpen(false)
              }}
            >
              {t('lumi.common.confirm', 'Confirm')}
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}

export const LumiInlineMath = Node.create({
  name: 'lumiInlineMath',
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,
  addAttributes() {
    return {
      latex: {
        default: '',
        parseHTML: element => element.getAttribute('data-latex') || element.textContent || '',
        renderHTML: attrs => ({ 'data-latex': String(attrs.latex ?? '') }),
      },
    }
  },
  parseHTML() {
    return [{ tag: 'span[data-lumi-math="inline"]' }]
  },
  renderHTML({ HTMLAttributes, node }) {
    return ['span', mergeAttributes({ 'data-lumi-math': 'inline' }, HTMLAttributes), String(node.attrs.latex ?? '')]
  },
  markdownTokenName: 'lumiInlineMath',
  markdownTokenizer: {
    name: 'lumiInlineMath',
    level: 'inline',
    start: (src: string) => src.indexOf('$'),
    tokenize(src: string) {
      if (src.startsWith('$$'))
        return undefined
      const match = INLINE_MATH_RE.exec(src)
      if (!match)
        return undefined
      return {
        type: 'lumiInlineMath',
        raw: match[0],
        text: match[1]!.trim(),
      }
    },
  },
  parseMarkdown(token) {
    return {
      type: 'lumiInlineMath',
      attrs: { latex: String(token.text ?? '').trim() },
    }
  },
  renderMarkdown(node) {
    return `$${String(node.attrs?.latex ?? '').trim()}$`
  },
  addNodeView() {
    return ReactNodeViewRenderer(MathNodeView)
  },
})

export const LumiBlockMath = Node.create({
  name: 'lumiBlockMath',
  group: 'block',
  atom: true,
  selectable: true,
  addAttributes() {
    return {
      latex: {
        default: '',
        parseHTML: element => element.getAttribute('data-latex') || element.textContent || '',
        renderHTML: attrs => ({ 'data-latex': String(attrs.latex ?? '') }),
      },
    }
  },
  parseHTML() {
    return [{ tag: 'div[data-lumi-math="block"]' }]
  },
  renderHTML({ HTMLAttributes, node }) {
    return ['div', mergeAttributes({ 'data-lumi-math': 'block' }, HTMLAttributes), String(node.attrs.latex ?? '')]
  },
  markdownTokenName: 'lumiBlockMath',
  markdownTokenizer: {
    name: 'lumiBlockMath',
    level: 'block',
    start: (src: string) => src.indexOf('$$'),
    tokenize(src: string) {
      const match = BLOCK_MATH_RE.exec(src)
      if (!match)
        return undefined
      return {
        type: 'lumiBlockMath',
        raw: match[0],
        text: match[1]!.trim(),
      }
    },
  },
  parseMarkdown(token) {
    return {
      type: 'lumiBlockMath',
      attrs: { latex: String(token.text ?? '').trim() },
    }
  },
  renderMarkdown(node) {
    return `$$\n${String(node.attrs?.latex ?? '').trim()}\n$$`
  },
  addNodeView() {
    return ReactNodeViewRenderer(MathNodeView)
  },
})

export const LumiContainer = Node.create({
  name: 'lumiContainer',
  group: 'block',
  content: 'block*',
  defining: false,
  addAttributes() {
    return {
      tag: {
        default: 'section',
        rendered: false,
      },
      style: {
        default: null,
        parseHTML: element => sanitizeCssStyle(element.getAttribute('style')),
        renderHTML: attrs => (attrs.style ? { style: String(attrs.style) } : {}),
      },
    }
  },
  parseHTML() {
    return [
      {
        tag: 'section',
        getAttrs: (element) => {
          if (typeof element === 'string')
            return false
          return { tag: 'section', style: sanitizeCssStyle(element.getAttribute('style')) }
        },
      },
      {
        tag: 'article',
        getAttrs: (element) => {
          if (typeof element === 'string')
            return false
          return { tag: 'article', style: sanitizeCssStyle(element.getAttribute('style')) }
        },
      },
      {
        tag: 'figure',
        getAttrs: (element) => {
          if (typeof element === 'string')
            return false
          return { tag: 'figure', style: sanitizeCssStyle(element.getAttribute('style')) }
        },
      },
      {
        tag: 'figcaption',
        getAttrs: (element) => {
          if (typeof element === 'string')
            return false
          return { tag: 'figcaption', style: sanitizeCssStyle(element.getAttribute('style')) }
        },
      },
      {
        tag: 'div',
        priority: 40,
        getAttrs: (element) => {
          if (typeof element === 'string')
            return false
          if (element.hasAttribute('data-lumi-math') || element.hasAttribute('data-lumi-attachment'))
            return false
          const style = sanitizeCssStyle(element.getAttribute('style'))
          if (style)
            return { tag: 'div', style }
          if (element.parentElement?.closest('section, article, figure, div[style]'))
            return { tag: 'div', style: null }
          return false
        },
      },
    ]
  },
  renderHTML({ node, HTMLAttributes }) {
    const rawTag = String(node.attrs.tag ?? 'section')
    const tag = CONTAINER_TAGS.has(rawTag) ? rawTag : 'section'
    return [tag, mergeAttributes(HTMLAttributes), 0]
  },
})

export const LumiStyledSpan = Mark.create({
  name: 'lumiStyledSpan',
  addAttributes() {
    return {
      style: {
        default: null,
        parseHTML: element => sanitizeCssStyle(element.getAttribute('style'), SPAN_OMIT_STYLE_PROPS),
        renderHTML: attrs => (attrs.style ? { style: String(attrs.style) } : {}),
      },
    }
  },
  parseHTML() {
    return [{
      tag: 'span[style]',
      priority: 40,
      getAttrs: (element) => {
        if (typeof element === 'string')
          return false
        const style = sanitizeCssStyle(element.getAttribute('style'), SPAN_OMIT_STYLE_PROPS)
        return style ? { style } : false
      },
    }]
  },
  renderHTML({ HTMLAttributes }) {
    return ['span', mergeAttributes(HTMLAttributes), 0]
  },
})

export const LumiGlobalInlineStyle = Extension.create({
  name: 'lumiGlobalInlineStyle',
  addGlobalAttributes() {
    return [{
      types: [
        'paragraph',
        'heading',
        'blockquote',
        'bulletList',
        'orderedList',
        'listItem',
        'table',
        'tableRow',
        'tableCell',
        'tableHeader',
      ],
      attributes: {
        inlineStyle: {
          default: null,
          parseHTML: element => sanitizeCssStyle(element.getAttribute('style'), BLOCK_OMIT_STYLE_PROPS),
          renderHTML: attrs => (attrs.inlineStyle ? { style: String(attrs.inlineStyle) } : {}),
        },
      },
    }]
  },
})

function SvgNodeView({ node, selected }: NodeViewProps): ReactElement {
  const svg = sanitizeSvgHtml(String(node.attrs.svg ?? ''))
  return (
    <NodeViewWrapper
      as="span"
      className={cn('lumi-rt-svg', selected && 'is-selected')}
      data-slot="lumi-rt-svg"
      contentEditable={false}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  )
}

export const LumiSvg = Node.create({
  name: 'lumiSvg',
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,
  addAttributes() {
    return {
      svg: {
        default: '',
      },
    }
  },
  parseHTML() {
    return [{
      tag: 'svg',
      getAttrs: (element) => {
        if (typeof element === 'string')
          return false
        if (element.children.length === 0 && !(element.textContent ?? '').trim())
          return false
        const svg = sanitizeSvgHtml(element.outerHTML)
        return svg ? { svg } : false
      },
    }]
  },
  renderHTML({ node }) {
    const svg = sanitizeSvgHtml(String(node.attrs.svg ?? ''))
    if (typeof document !== 'undefined' && svg) {
      const template = document.createElement('template')
      template.innerHTML = svg
      const first = template.content.firstElementChild
      if (first)
        return first
    }
    return ['span', { 'data-lumi-svg': 'true' }]
  },
  addNodeView() {
    return ReactNodeViewRenderer(SvgNodeView)
  },
})
