import type { Editor } from '@tiptap/react'
import type { ReactElement } from 'react'
import type {
  RichTextAiCommand,
  RichTextAiCompleteHandler,
  RichTextAiImageAspectRatio,
  RichTextAiImageHandler,
  RichTextAiImageResolution,
  RichTextUploadResult,
} from '../../catalog/props.js'
import {
  ArrowLeft01Icon as BackData,
  TextCheckIcon as FixData,
  Menu01Icon as OutlineData,
  MagicWand01Icon as PolishData,
  SentIcon as SendData,
  MinusSignIcon as ShorterData,
  SparklesIcon as SparklesData,
  StopIcon as StopData,
  File02Icon as SummaryData,
  TranslateIcon as TranslateData,
  PencilEdit02Icon as WriteData,
} from '@hugeicons/core-free-icons'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createOutlineIcon } from '../../icons.js'
import { Button } from '../../internal/shadcn/button.js'
import { Textarea } from '../../internal/shadcn/textarea.js'
import { cn } from '../../internal/utils.js'
import { useUiText } from '../text.js'
import { IMAGE_SIZES, RICH_TEXT_AI_ASPECT_RATIOS, RICH_TEXT_AI_RESOLUTIONS } from './ai-client.js'
import { sanitizeRichTextHtml } from './extensions.js'

export const SparklesIcon = createOutlineIcon(SparklesData, 'ai-sparkles')
const BackIcon = createOutlineIcon(BackData, 'ai-back')
const SendIcon = createOutlineIcon(SendData, 'ai-send')
const StopIcon = createOutlineIcon(StopData, 'ai-stop')
const PolishIcon = createOutlineIcon(PolishData, 'ai-polish')
const ShorterIcon = createOutlineIcon(ShorterData, 'ai-shorter')
const WriteIcon = createOutlineIcon(WriteData, 'ai-write')
const FixIcon = createOutlineIcon(FixData, 'ai-fix')
const TranslateIcon = createOutlineIcon(TranslateData, 'ai-translate')
const OutlineIcon = createOutlineIcon(OutlineData, 'ai-outline')
const SummaryIcon = createOutlineIcon(SummaryData, 'ai-summary')

function getAiActionIcon(actionId: string): ReactElement {
  switch (actionId) {
    case 'polish':
      return <PolishIcon className="size-4 text-muted-foreground" />
    case 'shorter':
      return <ShorterIcon className="size-4 text-muted-foreground" />
    case 'longer':
    case 'continue':
      return <WriteIcon className="size-4 text-muted-foreground" />
    case 'fix':
      return <FixIcon className="size-4 text-muted-foreground" />
    case 'translate':
      return <TranslateIcon className="size-4 text-muted-foreground" />
    case 'outline':
      return <OutlineIcon className="size-4 text-muted-foreground" />
    case 'summarize':
      return <SummaryIcon className="size-4 text-muted-foreground" />
    default:
      return <SparklesIcon className="size-4 text-primary" />
  }
}

export interface RichTextAiSelection {
  from: number
  to: number
  text: string
}

const AMP_RE = /&/g
const LT_RE = /</g
const GT_RE = />/g
const INLINE_CODE_RE = /`([^`]+)`/g
const INLINE_BOLD_RE = /\*\*([^*]+)\*\*/g
const INLINE_ITALIC_RE = /\*([^*]+)\*/g
const HTML_BLOCK_TAG_RE = /<(?:p|h[1-6]|ul|ol|li|table|blockquote|section|div|pre)\b/i
const LINE_BREAK_RE = /\r?\n/
const MD_HEADING_RE = /^(#{1,6})[ \t]+(\S.*)$/
const MD_UL_RE = /^[-*+][ \t]+(\S.*)$/
const MD_OL_RE = /^\d+\.[ \t]+(\S.*)$/
const MD_QUOTE_RE = /^>[ \t]+(\S.*)$/
const LEADING_NEWLINES_RE = /^(?:\r?\n)+/

function escapeHtml(text: string): string {
  return text
    .replace(AMP_RE, '&amp;')
    .replace(LT_RE, '&lt;')
    .replace(GT_RE, '&gt;')
}

function inlineMarkdownToHtml(line: string): string {
  return escapeHtml(line)
    .replace(INLINE_CODE_RE, '<code>$1</code>')
    .replace(INLINE_BOLD_RE, '<strong>$1</strong>')
    .replace(INLINE_ITALIC_RE, '<em>$1</em>')
}

/**
 * Converts simple AI-generated Markdown into clean HTML when the editor is in
 * HTML mode. If the output already contains HTML block tags, sanitizes as-is.
 */
function aiOutputToHtml(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed)
    return ''
  if (HTML_BLOCK_TAG_RE.test(trimmed))
    return sanitizeRichTextHtml(trimmed)

  const lines = trimmed.split(LINE_BREAK_RE)
  const html: string[] = []
  let listTag: 'ul' | 'ol' | null = null
  const closeList = (): void => {
    if (listTag) {
      html.push(`</${listTag}>`)
      listTag = null
    }
  }

  for (const line of lines) {
    const t = line.trim()
    if (!t) {
      closeList()
      continue
    }
    const heading = MD_HEADING_RE.exec(t)
    if (heading) {
      closeList()
      const level = heading[1]!.length
      html.push(`<h${level}>${inlineMarkdownToHtml(heading[2]!)}</h${level}>`)
      continue
    }
    const ul = MD_UL_RE.exec(t)
    if (ul) {
      if (listTag !== 'ul') {
        closeList()
        html.push('<ul>')
        listTag = 'ul'
      }
      html.push(`<li><p>${inlineMarkdownToHtml(ul[1]!)}</p></li>`)
      continue
    }
    const ol = MD_OL_RE.exec(t)
    if (ol) {
      if (listTag !== 'ol') {
        closeList()
        html.push('<ol>')
        listTag = 'ol'
      }
      html.push(`<li><p>${inlineMarkdownToHtml(ol[1]!)}</p></li>`)
      continue
    }
    const quote = MD_QUOTE_RE.exec(t)
    if (quote) {
      closeList()
      html.push(`<blockquote><p>${inlineMarkdownToHtml(quote[1]!)}</p></blockquote>`)
      continue
    }
    closeList()
    html.push(`<p>${inlineMarkdownToHtml(t)}</p>`)
  }
  closeList()
  return sanitizeRichTextHtml(html.join(''))
}

function getEditorContext(editor: Editor, selection: RichTextAiSelection | null): { before: string, after: string } {
  const docSize = editor.state.doc.content.size
  const from = selection ? Math.max(0, Math.min(selection.from, docSize)) : editor.state.selection.from
  const to = selection ? Math.max(0, Math.min(selection.to, docSize)) : editor.state.selection.to
  const before = editor.state.doc.textBetween(Math.max(0, from - 600), from, '\n').trim()
  const after = editor.state.doc.textBetween(to, Math.min(docSize, to + 360), '\n').trim()
  return { before, after }
}

export function RichTextAiPopoverBody({
  editor,
  format,
  selection,
  initialAction,
  customCommands,
  onAiComplete,
  onBack,
  onClose,
}: {
  editor: Editor
  format: 'html' | 'markdown'
  selection: RichTextAiSelection | null
  initialAction?: string | null
  customCommands?: readonly RichTextAiCommand[] | undefined
  onAiComplete: RichTextAiCompleteHandler
  onBack?: (() => void) | undefined
  onClose: () => void
}): ReactElement {
  const { t } = useUiText()
  const hasSelection = Boolean(selection && selection.text.trim())
  const [prompt, setPrompt] = useState('')
  const [output, setOutput] = useState('')
  const [streaming, setStreaming] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [lastRun, setLastRun] = useState<{ action: string, prompt?: string } | null>(null)
  const [activeIdx, setActiveIdx] = useState(0)
  const abortRef = useRef<AbortController | null>(null)
  const ranInitialRef = useRef(false)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const listRef = useRef<HTMLDivElement | null>(null)

  const presets = useMemo<RichTextAiCommand[]>(() => {
    const builtIn: RichTextAiCommand[] = hasSelection
      ? [
          { id: 'polish', label: t('lumi.richText.aiPolish', 'Polish') },
          { id: 'shorter', label: t('lumi.richText.aiShorter', 'Shorter') },
          { id: 'longer', label: t('lumi.richText.aiLonger', 'Expand') },
          { id: 'fix', label: t('lumi.richText.aiFix', 'Fix grammar') },
          { id: 'translate', label: t('lumi.richText.aiTranslate', 'Translate') },
        ]
      : [
          { id: 'continue', label: t('lumi.richText.aiContinue', 'Continue writing') },
          { id: 'outline', label: t('lumi.richText.aiOutline', 'Outline') },
          { id: 'summarize', label: t('lumi.richText.aiSummarize', 'Summarize') },
        ]
    const extra = (customCommands ?? []).filter((cmd) => {
      const scope = cmd.scope ?? 'both'
      return scope === 'both' || (hasSelection ? scope === 'selection' : scope === 'insert')
    })
    return [...builtIn, ...extra]
  }, [hasSelection, customCommands, t])

  const stop = useCallback(() => {
    abortRef.current?.abort()
    abortRef.current = null
    setStreaming(false)
  }, [])

  useEffect(() => () => {
    abortRef.current?.abort()
  }, [])

  const runAction = useCallback(async (action: string, customPrompt?: string) => {
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    setError(null)
    setOutput('')
    setStreaming(true)
    setLastRun({ action, prompt: customPrompt })

    const { before, after } = getEditorContext(editor, selection)
    try {
      const result = await onAiComplete({
        action,
        prompt: customPrompt,
        selection: selection?.text ?? '',
        contextBefore: before,
        contextAfter: after,
        format,
      }, controller.signal)

      if (controller.signal.aborted)
        return

      if (typeof result === 'string') {
        setOutput(result)
      }
      else {
        let acc = ''
        for await (const chunk of result) {
          if (controller.signal.aborted)
            break
          acc += chunk
          setOutput(acc)
        }
      }
    }
    catch (err) {
      if (controller.signal.aborted || (err instanceof Error && err.name === 'AbortError'))
        return
      setError(err instanceof Error ? err.message : String(err))
    }
    finally {
      if (abortRef.current === controller) {
        abortRef.current = null
        setStreaming(false)
      }
    }
  }, [editor, format, onAiComplete, selection])

  useEffect(() => {
    if (initialAction && !ranInitialRef.current) {
      ranInitialRef.current = true
      void runAction(initialAction)
    }
  }, [initialAction, runAction])

  useEffect(() => {
    if (initialAction)
      return
    const raf = requestAnimationFrame(() => inputRef.current?.focus())
    return () => cancelAnimationFrame(raf)
  }, [initialAction])

  useEffect(() => {
    const list = listRef.current
    if (!list || activeIdx < 0)
      return
    if (activeIdx === 0) {
      list.scrollTop = 0
      return
    }
    const activeEl = list.querySelector<HTMLElement>('[aria-selected="true"]')
    if (!activeEl)
      return
    const listRect = list.getBoundingClientRect()
    const itemRect = activeEl.getBoundingClientRect()
    const pad = 4
    if (itemRect.top < listRect.top + pad)
      list.scrollTop -= (listRect.top + pad) - itemRect.top
    else if (itemRect.bottom > listRect.bottom - pad)
      list.scrollTop += itemRect.bottom - (listRect.bottom - pad)
  }, [activeIdx, presets.length])

  const applyOutput = (mode: 'replace' | 'insert'): void => {
    const trimmed = output.trim()
    if (!trimmed)
      return
    const content = format === 'markdown' ? trimmed : aiOutputToHtml(trimmed)
    const parseOptions = format === 'markdown' ? { contentType: 'markdown' as const } : { parseOptions: { preserveWhitespace: false as const } }
    if (mode === 'replace' && selection && selection.to > selection.from) {
      editor.chain().focus().insertContentAt({ from: selection.from, to: selection.to }, content, parseOptions).run()
    }
    else {
      const insertPos = selection ? selection.to : editor.state.selection.to
      editor.chain().focus().insertContentAt(insertPos, content, parseOptions).run()
    }
    onClose()
  }

  const isExpanded = Boolean(output || streaming)
  const displayOutput = streaming ? output.replace(LEADING_NEWLINES_RE, '') : output.trim()

  return (
    <div
      className={cn('lumi-rt-ai-card', isExpanded && 'is-expanded')}
      data-slot="lumi-rt-ai-popover"
      role="region"
      aria-label={t('lumi.richText.aiAssistant', 'AI assistant')}
    >
      <div className="lumi-rt-ai-bar">
        {onBack
          ? (
              <button
                type="button"
                className="lumi-rt-ai-icon-btn"
                aria-label={t('lumi.common.close', 'Close')}
                onMouseDown={e => e.preventDefault()}
                onClick={() => {
                  stop()
                  onBack()
                }}
              >
                <BackIcon className="size-3.5" />
              </button>
            )
          : <SparklesIcon className="size-4 shrink-0 text-primary" />}
        <input
          ref={inputRef}
          type="text"
          className="lumi-rt-ai-input"
          placeholder={t('lumi.richText.aiPromptPlaceholder', 'Tell AI what to write or edit...')}
          value={prompt}
          disabled={streaming}
          onChange={(e) => {
            const next = e.target.value
            setPrompt(next)
            setActiveIdx(next.trim() ? -1 : 0)
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing)
              return
            if (!isExpanded && presets.length > 0 && e.key === 'ArrowDown') {
              e.preventDefault()
              setActiveIdx(prev => (prev < 0 ? 0 : (prev + 1) % presets.length))
              return
            }
            if (!isExpanded && presets.length > 0 && e.key === 'ArrowUp') {
              e.preventDefault()
              setActiveIdx(prev => (prev <= 0 ? presets.length - 1 : prev - 1))
              return
            }
            if (e.key === 'Enter' && !streaming) {
              if (prompt.trim()) {
                e.preventDefault()
                void runAction('custom', prompt.trim())
              }
              else if (!isExpanded && activeIdx >= 0 && presets[activeIdx]) {
                e.preventDefault()
                const chosen = presets[activeIdx]!
                void runAction(chosen.id, chosen.prompt)
              }
            }
            else if (e.key === 'Escape') {
              e.preventDefault()
              stop()
              onClose()
            }
          }}
        />
        {streaming
          ? (
              <button
                type="button"
                className="lumi-rt-ai-send is-stop"
                aria-label={t('lumi.richText.aiStop', 'Stop')}
                onClick={stop}
              >
                <StopIcon className="size-3" />
              </button>
            )
          : (
              <button
                type="button"
                className={cn('lumi-rt-ai-send', Boolean(prompt.trim()) && 'is-ready')}
                aria-label={t('lumi.richText.aiGenerate', 'Generate')}
                disabled={!prompt.trim()}
                onClick={() => void runAction('custom', prompt.trim())}
              >
                <SendIcon className="size-3" />
              </button>
            )}
      </div>

      {error && (
        <div className="lumi-rt-ai-error" role="alert">
          <span className="min-w-0 flex-1">{error}</span>
          {lastRun && !streaming && (
            <Button type="button" variant="ghost" onMouseDown={e => e.preventDefault()} onClick={() => void runAction(lastRun.action, lastRun.prompt)}>
              {t('lumi.richText.aiRetry', 'Retry')}
            </Button>
          )}
        </div>
      )}

      {!isExpanded && (
        <div ref={listRef} className="lumi-rt-ai-list" role="menu">
          {presets.map((cmd, idx) => (
            <button
              key={cmd.id}
              type="button"
              role="menuitem"
              aria-selected={idx === activeIdx}
              className={cn('lumi-rt-menu-opt', idx === activeIdx && 'is-active')}
              onMouseEnter={() => setActiveIdx(idx)}
              onMouseDown={e => e.preventDefault()}
              onClick={() => void runAction(cmd.id, cmd.prompt)}
            >
              {getAiActionIcon(cmd.id)}
              <span>{cmd.label}</span>
            </button>
          ))}
        </div>
      )}

      {isExpanded && (
        <div className="lumi-rt-ai-preview" data-slot="lumi-rt-ai-preview">
          <div className="lumi-rt-ai-preview__text">
            {displayOutput || t('lumi.richText.aiGenerating', 'Generating...')}
            {streaming && <span className="lumi-rt-ai-cursor" aria-hidden="true" />}
          </div>
          <div className="lumi-rt-ai-footer">
            {streaming
              ? (
                  <>
                    <span className="lumi-rt-ai-status">{t('lumi.richText.aiGenerating', 'Generating...')}</span>
                    <Button type="button" variant="ghost" onClick={stop}>
                      {t('lumi.richText.aiStop', 'Stop')}
                    </Button>
                  </>
                )
              : (
                  <>
                    <Button
                      type="button"
                      variant="ghost"
                      onMouseDown={e => e.preventDefault()}
                      onClick={() => {
                        setOutput('')
                        onClose()
                      }}
                    >
                      {t('lumi.richText.aiDiscard', 'Discard')}
                    </Button>
                    <Button
                      type="button"
                      variant={hasSelection ? 'outline' : 'default'}
                      onMouseDown={e => e.preventDefault()}
                      onClick={() => applyOutput('insert')}
                    >
                      {t('lumi.richText.aiInsertBelow', 'Insert below')}
                    </Button>
                    {hasSelection && (
                      <Button type="button" variant="default" onMouseDown={e => e.preventDefault()} onClick={() => applyOutput('replace')}>
                        {t('lumi.richText.aiReplace', 'Replace selection')}
                      </Button>
                    )}
                  </>
                )}
          </div>
        </div>
      )}
    </div>
  )
}

const RATIO_BOX_SIZE: Record<RichTextAiImageAspectRatio, { width: number, height: number }> = {
  '1:1': { width: 14, height: 14 },
  '16:9': { width: 18, height: 10 },
  '4:3': { width: 16, height: 12 },
  '3:4': { width: 12, height: 16 },
  '9:16': { width: 10, height: 18 },
}

function ResolutionGridGraphic({ resolution }: { resolution: RichTextAiImageResolution }): ReactElement {
  if (resolution === '1k') {
    return (
      <svg viewBox="0 0 14 14" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
        <rect x="2" y="2" width="10" height="10" rx="2" />
      </svg>
    )
  }
  if (resolution === '2k') {
    return (
      <svg viewBox="0 0 14 14" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true">
        <rect x="1.5" y="1.5" width="11" height="11" rx="2" />
        <path d="M7 1.5v11M1.5 7h11" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 14 14" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden="true">
      <rect x="1.5" y="1.5" width="11" height="11" rx="2" />
      <path d="M5.17 1.5v11M8.83 1.5v11M1.5 5.17h11M1.5 8.83h11" />
    </svg>
  )
}

export function RichTextAiImageTab({
  onAiImage,
  onInsert,
  onClose,
}: {
  onAiImage: RichTextAiImageHandler
  onInsert: (result: RichTextUploadResult) => void
  onClose?: (() => void) | undefined
}): ReactElement {
  const { t } = useUiText()
  const [prompt, setPrompt] = useState('')
  const [aspectRatio, setAspectRatio] = useState<RichTextAiImageAspectRatio>('16:9')
  const [resolution, setResolution] = useState<RichTextAiImageResolution>('1k')
  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [preview, setPreview] = useState<RichTextUploadResult | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)

  useEffect(() => {
    const raf = requestAnimationFrame(() => textareaRef.current?.focus())
    return () => {
      cancelAnimationFrame(raf)
      abortRef.current?.abort()
    }
  }, [])

  const generate = async (): Promise<void> => {
    const trimmed = prompt.trim()
    if (!trimmed)
      return
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    setGenerating(true)
    setError(null)
    try {
      const result = await onAiImage({ prompt: trimmed, aspectRatio, resolution }, controller.signal)
      if (!controller.signal.aborted)
        setPreview(result)
    }
    catch (err) {
      if (!controller.signal.aborted && !(err instanceof Error && err.name === 'AbortError'))
        setError(err instanceof Error ? err.message : String(err))
    }
    finally {
      if (abortRef.current === controller) {
        abortRef.current = null
        setGenerating(false)
      }
    }
  }

  return (
    <div className="flex flex-col gap-2" data-slot="lumi-rt-ai-image">
      <Textarea
        ref={textareaRef}
        rows={2}
        className="min-h-16 text-sm"
        placeholder={t('lumi.richText.aiImagePrompt', 'Describe the image to generate...')}
        value={prompt}
        disabled={generating}
        onChange={e => setPrompt(e.target.value)}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && prompt.trim() && !generating) {
            e.preventDefault()
            void generate()
          }
          else if (e.key === 'Escape' && onClose) {
            e.preventDefault()
            abortRef.current?.abort()
            onClose()
          }
        }}
      />
      <div className="flex flex-col gap-2">
        <div>
          <div className="lumi-rt-ai-field-label">{t('lumi.richText.aiAspectRatio', 'Ratio')}</div>
          <div className="lumi-rt-ai-ratio-grid" role="group" aria-label={t('lumi.richText.aiAspectRatio', 'Ratio')}>
            {RICH_TEXT_AI_ASPECT_RATIOS.map((ratio) => {
              const box = RATIO_BOX_SIZE[ratio]
              return (
                <button
                  key={ratio}
                  type="button"
                  disabled={generating}
                  aria-pressed={aspectRatio === ratio}
                  className={cn('lumi-rt-ai-choice', aspectRatio === ratio && 'is-active')}
                  onClick={() => setAspectRatio(ratio)}
                >
                  <span className="lumi-rt-ai-ratio-stage" aria-hidden="true">
                    <span className="lumi-rt-ai-ratio-box" style={{ width: box.width, height: box.height }} />
                  </span>
                  <span className="lumi-rt-ai-choice__title">{ratio}</span>
                </button>
              )
            })}
          </div>
        </div>
        <div>
          <div className="lumi-rt-ai-field-label">{t('lumi.richText.aiResolution', 'Size')}</div>
          <div className="lumi-rt-ai-res-grid" role="group" aria-label={t('lumi.richText.aiResolution', 'Size')}>
            {RICH_TEXT_AI_RESOLUTIONS.map(res => (
              <button
                key={res}
                type="button"
                disabled={generating}
                aria-pressed={resolution === res}
                className={cn('lumi-rt-ai-choice', resolution === res && 'is-active')}
                onClick={() => setResolution(res)}
              >
                <span className="lumi-rt-ai-choice__title">
                  <ResolutionGridGraphic resolution={res} />
                  <span>{res.toUpperCase()}</span>
                </span>
                <span className="lumi-rt-ai-choice__sub">{IMAGE_SIZES[aspectRatio][res].replace('x', '×')}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && (
        <div className="lumi-rt-ai-error" role="alert">
          {error}
        </div>
      )}

      {preview && (
        <div className="lumi-rt-ai-image-preview">
          <img src={preview.url} alt={preview.name ?? prompt} referrerPolicy="no-referrer" />
        </div>
      )}

      <div className="flex items-center justify-end gap-1.5">
        {onClose && (
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              abortRef.current?.abort()
              onClose()
            }}
          >
            {t('lumi.common.cancel', 'Cancel')}
          </Button>
        )}
        {generating
          ? (
              <Button type="button" variant="outline" onClick={() => abortRef.current?.abort()}>
                {t('lumi.richText.aiStop', 'Stop')}
              </Button>
            )
          : preview
            ? (
                <>
                  <Button type="button" variant="outline" onClick={() => void generate()}>
                    {t('lumi.richText.aiRetry', 'Retry')}
                  </Button>
                  <Button type="button" variant="default" onClick={() => onInsert(preview)}>
                    {t('lumi.richText.insert', 'Insert')}
                  </Button>
                </>
              )
            : (
                <Button type="button" variant="default" disabled={!prompt.trim()} onClick={() => void generate()}>
                  <SparklesIcon className="size-3.5" />
                  <span>{t('lumi.richText.aiGenerate', 'Generate')}</span>
                </Button>
              )}
      </div>
    </div>
  )
}
