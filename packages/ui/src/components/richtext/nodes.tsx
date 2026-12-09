import type { NodeViewProps } from '@tiptap/react'
import type { ReactElement } from 'react'
import { mergeAttributes, Node } from '@tiptap/core'
import Image from '@tiptap/extension-image'
import { NodeViewWrapper, ReactNodeViewRenderer } from '@tiptap/react'
import { useRef, useState } from 'react'
import { TrashIcon } from '../../icons.js'
import { cn } from '../../internal/utils.js'
import { useUiText } from '../text.js'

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
  const [resizing, setResizing] = useState(false)
  const editable = editor.isEditable
  const align = (node.attrs.align as MediaAlign | undefined) || 'left'
  const width = node.attrs.width as string | undefined
  const src = String(node.attrs.src ?? '')
  const alt = String(node.attrs.alt ?? '')

  const startResize = (event: React.MouseEvent): void => {
    if (!editable || !imgRef.current)
      return
    event.preventDefault()
    event.stopPropagation()
    const startX = event.clientX
    const startWidth = imgRef.current.getBoundingClientRect().width
    setResizing(true)
    const onMove = (moveEvent: MouseEvent): void => {
      const next = Math.max(64, Math.round(startWidth + (moveEvent.clientX - startX)))
      updateAttributes({ width: `${next}px` })
    }
    const onUp = (): void => {
      setResizing(false)
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
  }

  return (
    <NodeViewWrapper
      className={cn('lumi-rt-media-wrap', `lumi-rt-align-${align}`, selected && 'is-selected', resizing && 'is-resizing')}
      data-slot="lumi-rt-image"
    >
      <div className="lumi-rt-media-frame" style={width ? { width } : undefined}>
        <img
          ref={imgRef}
          src={src}
          alt={alt}
          title={node.attrs.title ? String(node.attrs.title) : undefined}
          draggable={false}
          className="lumi-rt-image-el"
        />
        {editable && selected && (
          <>
            <div className="lumi-rt-media-bar" contentEditable={false}>
              {(['left', 'center', 'right'] as const).map(dir => (
                <button
                  key={dir}
                  type="button"
                  className={cn('lumi-rt-media-btn', align === dir && 'is-active')}
                  onMouseDown={e => e.preventDefault()}
                  onClick={() => updateAttributes({ align: dir })}
                >
                  {dir === 'left' ? t('lumi.richText.alignLeft', 'Align left') : dir === 'center' ? t('lumi.richText.alignCenter', 'Align center') : t('lumi.richText.alignRight', 'Align right')}
                </button>
              ))}
              {(['50%', '100%'] as const).map(preset => (
                <button
                  key={preset}
                  type="button"
                  className={cn('lumi-rt-media-btn', width === preset && 'is-active')}
                  onMouseDown={e => e.preventDefault()}
                  onClick={() => updateAttributes({ width: preset })}
                >
                  {preset}
                </button>
              ))}
              <button
                type="button"
                className="lumi-rt-media-btn lumi-rt-media-btn--danger"
                aria-label={t('lumi.common.delete', 'Delete')}
                onMouseDown={e => e.preventDefault()}
                onClick={() => deleteNode()}
              >
                <TrashIcon className="size-3.5" />
              </button>
            </div>
            <span
              className="lumi-rt-resize-handle"
              contentEditable={false}
              title={t('lumi.richText.resize', 'Drag to resize')}
              onMouseDown={startResize}
            />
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
        default: 'left',
        parseHTML: element => element.getAttribute('data-align') || 'left',
        renderHTML: attrs => ({ 'data-align': attrs.align || 'left' }),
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
          <div className="lumi-rt-media-bar" contentEditable={false}>
            {(['left', 'center', 'right'] as const).map(dir => (
              <button
                key={dir}
                type="button"
                className={cn('lumi-rt-media-btn', align === dir && 'is-active')}
                onMouseDown={e => e.preventDefault()}
                onClick={() => updateAttributes({ align: dir })}
              >
                {dir === 'left' ? t('lumi.richText.alignLeft', 'Align left') : dir === 'center' ? t('lumi.richText.alignCenter', 'Align center') : t('lumi.richText.alignRight', 'Align right')}
              </button>
            ))}
            {(['50%', '75%', '100%'] as const).map(preset => (
              <button
                key={preset}
                type="button"
                className={cn('lumi-rt-media-btn', width === preset && 'is-active')}
                onMouseDown={e => e.preventDefault()}
                onClick={() => updateAttributes({ width: preset })}
              >
                {preset}
              </button>
            ))}
            <button
              type="button"
              className="lumi-rt-media-btn lumi-rt-media-btn--danger"
              aria-label={t('lumi.common.delete', 'Delete')}
              onMouseDown={e => e.preventDefault()}
              onClick={() => deleteNode()}
            >
              <TrashIcon className="size-3.5" />
            </button>
          </div>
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
  addNodeView() {
    return ReactNodeViewRenderer(AttachmentNodeView)
  },
})
