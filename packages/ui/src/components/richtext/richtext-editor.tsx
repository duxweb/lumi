import type { ReactElement } from 'react'
import type { RichTextProps } from '../../catalog/props.js'
import type { HostProps } from './types.js'
import { EditorContent, useEditor } from '@tiptap/react'
import { BubbleMenu } from '@tiptap/react/menus'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { BoldIcon, ItalicIcon } from '../../icons.js'
import { FIELD_DISABLED_WITHIN, FIELD_FOCUS_WITHIN, FIELD_SURFACE } from '../../internal/field-surface.js'
import { cn } from '../../internal/utils.js'
import { useControllableValue } from '../control.js'
import { useFieldPlaceholder } from '../field-placeholder.js'
import { useUiText } from '../text.js'
import { createRichTextExtensions, sanitizeRichTextHtml } from './extensions.js'
import { RichTextToolbar } from './toolbar.js'

const HAS_DOM_RECTS = typeof Range !== 'undefined' && typeof Range.prototype.getClientRects === 'function'

function normalizeHeight(value: number | string | undefined, rows: number): string {
  if (typeof value === 'number' && Number.isFinite(value))
    return `${value}px`
  if (typeof value === 'string' && value.trim())
    return value
  return `${Math.max(rows, 4) * 26}px`
}

export function LumiRichTextEditor(given: RichTextProps & HostProps): ReactElement {
  const props = useFieldPlaceholder(given, 'enter')
  const { t } = useUiText()
  const {
    value,
    defaultValue,
    onChange,
    onUpload,
    onPickMedia,
    ariaLabel,
    invalid,
    readonly,
    disabled,
    placeholder,
    appearance = 'outline',
    size,
    className,
    rows = 8,
    preset = 'standard',
    minHeight,
    maxHeight,
    sourceView,
    fullscreen: allowFullscreenProp,
    showCount: showCountProp,
    id,
  } = props

  const [current, setCurrent] = useControllableValue(value, defaultValue ?? '', next => onChange?.(String(next)))
  const locked = Boolean(readonly || disabled)
  const allowSource = sourceView ?? preset !== 'minimal'
  const allowFullscreen = allowFullscreenProp ?? preset !== 'minimal'
  const showCount = showCountProp ?? preset !== 'minimal'

  const [sourceMode, setSourceMode] = useState(false)
  const [sourceDraft, setSourceDraft] = useState('')
  const [isFullscreen, setIsFullscreen] = useState(false)
  const lastEmittedRef = useRef<string>(current ?? '')
  const onUploadRef = useRef(onUpload)
  onUploadRef.current = onUpload

  const extensions = useMemo(() => createRichTextExtensions({ placeholder }), [placeholder])

  const uploadDroppedImage = useCallback((file: File, insert: (src: string, alt: string) => void): boolean => {
    const uploader = onUploadRef.current
    if (!uploader || !file.type.startsWith('image/'))
      return false
    void uploader(file, 'image').then((result) => {
      if (result?.url)
        insert(result.url, result.name ?? file.name)
    }).catch(() => {
      // Host upload provider surfaces errors via its own toast/feedback channel.
    })
    return true
  }, [])

  const editor = useEditor({
    immediatelyRender: false,
    extensions,
    content: current || '',
    editable: !locked,
    editorProps: {
      attributes: {
        ...(ariaLabel ? { 'aria-label': ariaLabel } : {}),
        ...(invalid ? { 'aria-invalid': 'true' } : {}),
        ...(id ? { id } : {}),
        class: 'lumi-rt-prosemirror',
      },
      handlePaste(view, event) {
        const files = Array.from(event.clipboardData?.files ?? []).filter(f => f.type.startsWith('image/'))
        if (files.length === 0 || !onUploadRef.current)
          return false
        for (const file of files) {
          uploadDroppedImage(file, (src, alt) => {
            const node = view.state.schema.nodes.image?.create({ src, alt })
            if (node)
              view.dispatch(view.state.tr.replaceSelectionWith(node))
          })
        }
        return true
      },
      handleDrop(view, event, _slice, moved) {
        if (moved || !onUploadRef.current)
          return false
        const files = Array.from(event.dataTransfer?.files ?? []).filter(f => f.type.startsWith('image/'))
        if (files.length === 0)
          return false
        event.preventDefault()
        const coords = view.posAtCoords({ left: event.clientX, top: event.clientY })
        for (const file of files) {
          uploadDroppedImage(file, (src, alt) => {
            const node = view.state.schema.nodes.image?.create({ src, alt })
            if (!node)
              return
            const pos = coords?.pos ?? view.state.selection.from
            view.dispatch(view.state.tr.insert(pos, node))
          })
        }
        return true
      },
    },
    onUpdate({ editor: instance }) {
      const html = instance.isEmpty ? '' : instance.getHTML()
      lastEmittedRef.current = html
      setCurrent(html)
    },
  })

  useEffect(() => {
    if (!editor)
      return
    editor.setEditable(!locked)
  }, [editor, locked])

  useEffect(() => {
    if (!editor || sourceMode)
      return
    const next = current ?? ''
    if (next === lastEmittedRef.current)
      return
    const editorHtml = editor.isEmpty ? '' : editor.getHTML()
    if (next !== editorHtml) {
      lastEmittedRef.current = next
      editor.commands.setContent(next, { emitUpdate: false })
    }
  }, [editor, current, sourceMode])

  useEffect(() => {
    if (!isFullscreen)
      return
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape')
        setIsFullscreen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isFullscreen])

  const commitSource = (raw: string): void => {
    const clean = sanitizeRichTextHtml(raw)
    lastEmittedRef.current = clean
    setCurrent(clean)
    editor?.commands.setContent(clean, { emitUpdate: false })
  }

  const handleToggleSource = (): void => {
    if (!editor)
      return
    if (!sourceMode) {
      setSourceDraft(editor.isEmpty ? '' : editor.getHTML())
      setSourceMode(true)
    }
    else {
      commitSource(sourceDraft)
      setSourceMode(false)
    }
  }

  const contentMinHeight = normalizeHeight(minHeight, rows)
  const contentMaxHeight = maxHeight !== undefined ? normalizeHeight(maxHeight, rows) : undefined
  const characters = editor?.storage.characterCount?.characters?.() ?? 0
  const words = editor?.storage.characterCount?.words?.() ?? 0

  return (
    <div
      className={cn(
        FIELD_SURFACE,
        FIELD_FOCUS_WITHIN,
        FIELD_DISABLED_WITHIN,
        'lumi-richtext transition-colors',
        isFullscreen && 'lumi-richtext--fullscreen',
        className,
      )}
      data-slot="lumi-rich-text"
      data-appearance={appearance}
      data-lumi-control-size={size ?? 'md'}
      data-preset={preset}
      data-disabled={disabled || undefined}
      data-readonly={readonly || undefined}
      data-fullscreen={isFullscreen || undefined}
    >
      {editor && (
        <RichTextToolbar
          editor={editor}
          preset={preset}
          locked={locked}
          sourceMode={sourceMode}
          allowSource={allowSource}
          fullscreen={isFullscreen}
          allowFullscreen={allowFullscreen}
          onToggleSource={handleToggleSource}
          onToggleFullscreen={() => setIsFullscreen(prev => !prev)}
          onUpload={onUpload}
          onPickMedia={onPickMedia}
        />
      )}

      {editor && HAS_DOM_RECTS && !locked && !sourceMode && (
        <BubbleMenu editor={editor} className="lumi-rt-bubble">
          <button type="button" className={cn('lumi-rt-bubble-btn', editor.isActive('bold') && 'is-active')} aria-label={t('lumi.richText.bold', 'Bold')} onMouseDown={e => e.preventDefault()} onClick={() => editor.chain().focus().toggleBold().run()}>
            <BoldIcon className="size-3.5" />
          </button>
          <button type="button" className={cn('lumi-rt-bubble-btn', editor.isActive('italic') && 'is-active')} aria-label={t('lumi.richText.italic', 'Italic')} onMouseDown={e => e.preventDefault()} onClick={() => editor.chain().focus().toggleItalic().run()}>
            <ItalicIcon className="size-3.5" />
          </button>
          <button type="button" className={cn('lumi-rt-bubble-btn', editor.isActive('underline') && 'is-active')} aria-label={t('lumi.richText.underline', 'Underline')} onMouseDown={e => e.preventDefault()} onClick={() => editor.chain().focus().toggleUnderline().run()}>
            <span className="underline text-xs">U</span>
          </button>
          <button type="button" className={cn('lumi-rt-bubble-btn', editor.isActive('strike') && 'is-active')} aria-label={t('lumi.richText.strike', 'Strikethrough')} onMouseDown={e => e.preventDefault()} onClick={() => editor.chain().focus().toggleStrike().run()}>
            <span className="line-through text-xs">S</span>
          </button>
          <button type="button" className={cn('lumi-rt-bubble-btn', editor.isActive('code') && 'is-active')} aria-label={t('lumi.richText.code', 'Inline code')} onMouseDown={e => e.preventDefault()} onClick={() => editor.chain().focus().toggleCode().run()}>
            <span className="font-mono text-[11px]">{'</>'}</span>
          </button>
        </BubbleMenu>
      )}

      {sourceMode
        ? (
            <textarea
              className="lumi-rt-source"
              aria-label={t('lumi.richText.source', 'HTML source')}
              style={{ minHeight: isFullscreen ? undefined : contentMinHeight, maxHeight: isFullscreen ? undefined : contentMaxHeight }}
              value={sourceDraft}
              readOnly={locked}
              onChange={e => setSourceDraft(e.target.value)}
              onBlur={() => commitSource(sourceDraft)}
            />
          )
        : (
            <div
              className="lumi-rt-body"
              style={{ minHeight: isFullscreen ? undefined : contentMinHeight, maxHeight: isFullscreen ? undefined : contentMaxHeight }}
            >
              <EditorContent editor={editor} />
            </div>
          )}

      {showCount && (
        <div className="lumi-rt-footer" data-slot="lumi-rt-footer">
          <span>{t('lumi.richText.characters', '{count} chars', { count: characters })}</span>
          <span>{t('lumi.richText.words', '{count} words', { count: words })}</span>
        </div>
      )}
    </div>
  )
}
