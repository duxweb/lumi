import type { BubbleMenuProps } from '@tiptap/react/menus'
import type { ReactElement } from 'react'
import type { RichTextProps } from '../../catalog/props.js'
import type { RichTextAiSelection } from './ai-panel.js'
import type { SlashCommandItem, SlashMenuMatch } from './slash-menu.js'
import type { RichTextCanvasWidth } from './toolbar.js'
import type { HostProps } from './types.js'
import {
  AiImageIcon as AiImageData,
  LeftToRightListBulletIcon as BulletListData,
  CodeSquareIcon as CodeBlockData,
  CodeIcon as CodeData,
  DeleteColumnIcon as DeleteColumnData,
  DeleteRowIcon as DeleteRowData,
  MinusSignIcon as DividerData,
  Heading01Icon as H1Data,
  Heading02Icon as H2Data,
  Heading03Icon as H3Data,
  ImageAdd01Icon as ImageAddData,
  InsertColumnLeftIcon as InsertColumnLeftData,
  InsertColumnRightIcon as InsertColumnRightData,
  InsertRowDownIcon as InsertRowDownData,
  InsertRowUpIcon as InsertRowUpData,
  LayoutTopIcon as LayoutTopData,
  TableCellsMergeIcon as MergeCellsData,
  LeftToRightListNumberIcon as OrderedListData,
  Menu01Icon as OutlineData,
  LeftToRightBlockQuoteIcon as QuoteData,
  TableCellsSplitIcon as SplitCellData,
  StrikethroughIcon as StrikeData,
  File02Icon as SummaryData,
  GridTableIcon as TableData,
  CheckListIcon as TaskListData,
  UnderlineIcon as UnderlineData,
  PencilEdit02Icon as WriteData,
} from '@hugeicons/core-free-icons'
import { EditorContent, useEditor } from '@tiptap/react'
import { BubbleMenu } from '@tiptap/react/menus'
import { Tooltip as TooltipPrimitive } from 'radix-ui'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { BoldIcon, createOutlineIcon, ItalicIcon, TrashIcon } from '../../icons.js'
import { FIELD_DISABLED_WITHIN, FIELD_SURFACE } from '../../internal/field-surface.js'
import { Button } from '../../internal/shadcn/button.js'
import { cn } from '../../internal/utils.js'
import { LumiCodeEditor } from '../code-editor.js'
import { useControllableValue } from '../control.js'
import { LumiAlert } from '../display.js'
import { useFieldPlaceholder } from '../field-placeholder.js'
import { LumiScrollArea } from '../scroll-area.js'
import { useUiText } from '../text.js'
import { createOpenAiRichTextHandlers } from './ai-client.js'
import { RichTextAiImageTab, RichTextAiPopoverBody, SparklesIcon } from './ai-panel.js'
import {
  cleanPastedHtml,
  createRichTextExtensions,
  formatHtmlSource,
  hasRichPasteStyles,
  preserveBasicPasteHtml,
  sanitizeRichTextHtml,
  sanitizeStyledHtml,
} from './extensions.js'
import { detectSlashQuery, filterSlashCommands, RichTextSlashMenu } from './slash-menu.js'
import { RichTextToolbar, RichTextTooltip, WidthFullIcon, WidthMobileIcon, WidthPageIcon } from './toolbar.js'

const HAS_DOM_RECTS = typeof Range !== 'undefined' && typeof Range.prototype.getClientRects === 'function'
const BUBBLE_STYLE = { zIndex: 30 } as const
const shouldShowTextMenu: NonNullable<BubbleMenuProps['shouldShow']> = ({ editor: ed, state }) =>
  ed.isFocused
  && !state.selection.empty
  && state.selection.toJSON().type !== 'cell'
  && !ed.isActive('image')
  && !ed.isActive('lumiVideo')
  && !ed.isActive('lumiAttachment')
  && !ed.isActive('lumiInlineMath')
  && !ed.isActive('lumiBlockMath')
  && !ed.isActive('lumiHtmlBlock')
const shouldShowTableMenu: NonNullable<BubbleMenuProps['shouldShow']> = ({ editor: ed, state }) =>
  ed.isFocused
  && ed.isActive('table')
  && (state.selection.empty || state.selection.toJSON().type === 'cell')
const UnderlineIcon = createOutlineIcon(UnderlineData, 'underline')
const StrikeIcon = createOutlineIcon(StrikeData, 'strike')
const CodeInlineIcon = createOutlineIcon(CodeData, 'code')
const InsertRowUpIcon = createOutlineIcon(InsertRowUpData, 'row-before')
const InsertRowDownIcon = createOutlineIcon(InsertRowDownData, 'row-after')
const DeleteRowIcon = createOutlineIcon(DeleteRowData, 'delete-row')
const InsertColumnLeftIcon = createOutlineIcon(InsertColumnLeftData, 'col-before')
const InsertColumnRightIcon = createOutlineIcon(InsertColumnRightData, 'col-after')
const DeleteColumnIcon = createOutlineIcon(DeleteColumnData, 'delete-col')
const MergeCellsIcon = createOutlineIcon(MergeCellsData, 'merge-cells')
const SplitCellIcon = createOutlineIcon(SplitCellData, 'split-cell')
const ToggleHeaderIcon = createOutlineIcon(LayoutTopData, 'toggle-header')
const SlashAiImageIcon = createOutlineIcon(AiImageData, 'slash-ai-image')
const SlashWriteIcon = createOutlineIcon(WriteData, 'slash-write')
const SlashSummaryIcon = createOutlineIcon(SummaryData, 'slash-summary')
const SlashOutlineIcon = createOutlineIcon(OutlineData, 'slash-outline')
const SlashH1Icon = createOutlineIcon(H1Data, 'slash-h1')
const SlashH2Icon = createOutlineIcon(H2Data, 'slash-h2')
const SlashH3Icon = createOutlineIcon(H3Data, 'slash-h3')
const SlashBulletIcon = createOutlineIcon(BulletListData, 'slash-bullet')
const SlashOrderedIcon = createOutlineIcon(OrderedListData, 'slash-ordered')
const SlashTaskIcon = createOutlineIcon(TaskListData, 'slash-task')
const SlashQuoteIcon = createOutlineIcon(QuoteData, 'slash-quote')
const SlashCodeBlockIcon = createOutlineIcon(CodeBlockData, 'slash-code-block')
const SlashDividerIcon = createOutlineIcon(DividerData, 'slash-divider')
const SlashImageIcon = createOutlineIcon(ImageAddData, 'slash-image')
const SlashTableIcon = createOutlineIcon(TableData, 'slash-table')

function normalizeHeight(value: number | string | undefined, rows: number): string {
  if (typeof value === 'number' && Number.isFinite(value))
    return `${value}px`
  if (typeof value === 'string' && value.trim())
    return value
  return `${Math.max(rows, 4) * 26}px`
}

function normalizeMaxHeight(value: number | string | undefined, contentMinHeight: string): string | undefined {
  if (value === 0)
    return undefined
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (!trimmed || trimmed.toLowerCase() === 'none')
      return undefined
    return trimmed
  }
  if (typeof value === 'number' && Number.isFinite(value) && value > 0)
    return `${value}px`
  return `max(560px, ${contentMinHeight})`
}

const MD_LINE_SPLIT_RE = /\r?\n/
const MD_FENCE_START_RE = /^\s*(`{3,}|~{3,})/
const MD_FENCE_CLOSE_RE = /^\s*(?:`{3,}|~{3,})\s*$/
const MD_NBSP_LINE_RE = /^[ \t]*(?:&nbsp;|\u00A0)[ \t]*$/
const MD_AMP_ENTITY_RE = /&amp;/g
const MD_LT_GT_ENTITY_RE = /&lt;&gt;/g
const MD_NBSP_ENTITY_RE = /&nbsp;/g

function formatMarkdownOutput(raw: string): string {
  const lines = raw.split(MD_LINE_SPLIT_RE)
  const out: string[] = []
  let fenceChar: '`' | '~' | null = null
  let fenceLen = 0
  let consecutiveBlanks = 0

  for (const line of lines) {
    const fenceMatch = MD_FENCE_START_RE.exec(line)
    if (fenceMatch) {
      const marker = fenceMatch[1]!
      const ch = marker[0] as '`' | '~'
      if (!fenceChar) {
        fenceChar = ch
        fenceLen = marker.length
      }
      else if (ch === fenceChar && marker.length >= fenceLen && MD_FENCE_CLOSE_RE.test(line)) {
        fenceChar = null
        fenceLen = 0
      }
      consecutiveBlanks = 0
      out.push(line)
      continue
    }

    if (fenceChar) {
      out.push(line)
      continue
    }

    if (MD_NBSP_LINE_RE.test(line) || line.trim() === '') {
      consecutiveBlanks += 1
      if (consecutiveBlanks <= 1)
        out.push('')
      continue
    }

    consecutiveBlanks = 0
    out.push(
      line
        .replace(MD_AMP_ENTITY_RE, '&')
        .replace(MD_LT_GT_ENTITY_RE, '<>')
        .replace(MD_NBSP_ENTITY_RE, ' '),
    )
  }

  while (out.length > 0 && out.at(-1) === '')
    out.pop()
  return out.join('\n')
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
    format = 'html',
    minHeight,
    maxHeight,
    sourceView,
    fullscreen: allowFullscreenProp,
    showCount: showCountProp,
    ai,
    aiCommands,
    onAiComplete,
    onAiImage,
    aiFetcher,
    id,
  } = props

  const [current, setCurrent] = useControllableValue(value, defaultValue ?? '', next => onChange?.(String(next)))
  const isMarkdown = format === 'markdown'
  const locked = Boolean(readonly || disabled)
  const allowSource = sourceView ?? preset !== 'minimal'
  const allowFullscreen = allowFullscreenProp ?? preset !== 'minimal'
  const showCount = showCountProp ?? preset !== 'minimal'

  const [sourceMode, setSourceMode] = useState(false)
  const [sourceDraft, setSourceDraft] = useState('')
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [canvasWidth, setCanvasWidth] = useState<RichTextCanvasWidth>('full')
  const [bodyEl, setBodyEl] = useState<HTMLDivElement | null>(null)
  const [pendingPaste, setPendingPaste] = useState<{ rawHtml: string, plainText: string } | null>(null)
  const [floatingAi, setFloatingAi] = useState<{
    open: boolean
    mode: 'text' | 'image'
    selection: RichTextAiSelection | null
    initialAction: string | null
    position: { top: number, left: number }
    fromBubble: boolean
    nonce: number
  }>({
    open: false,
    mode: 'text',
    selection: null,
    initialAction: null,
    position: { top: 24, left: 16 },
    fromBubble: false,
    nonce: 0,
  })
  const floatingAiOpenRef = useRef(false)
  floatingAiOpenRef.current = floatingAi.open
  const floatingAiRef = useRef<HTMLDivElement | null>(null)
  const textBubbleRef = useRef<HTMLDivElement | null>(null)
  const [imagePopoverRequest, setImagePopoverRequest] = useState<{ nonce: number, tab: 'upload' | 'ai' } | null>(null)
  const [slashMenu, setSlashMenu] = useState<{ match: SlashMenuMatch, position: { top: number, left: number }, activeIndex: number } | null>(null)
  const slashMenuOpenRef = useRef(false)
  slashMenuOpenRef.current = Boolean(slashMenu)
  const slashDismissedPosRef = useRef<number | null>(null)
  const slashKeyDownRef = useRef<((event: KeyboardEvent) => boolean) | null>(null)
  const syncSlashMenuRef = useRef<(instance: import('@tiptap/react').Editor | null, allowOpen: boolean) => void>(() => {})
  const lastEmittedRef = useRef<string>(current ?? '')
  const justPastedRef = useRef(false)
  const onUploadRef = useRef(onUpload)
  onUploadRef.current = onUpload
  const bodyRef = useRef<HTMLDivElement | null>(null)
  const menuHostRef = useRef<HTMLDivElement | null>(null)

  const hasUpload = Boolean(onUpload)
  const { aiCompleteHandler, aiImageHandler } = useMemo(() => {
    if (ai === false)
      return { aiCompleteHandler: undefined, aiImageHandler: undefined }
    const built = ai && typeof ai === 'object'
      ? createOpenAiRichTextHandlers(ai, {
          fetcher: aiFetcher,
          ...(hasUpload ? { onUpload: file => onUploadRef.current!(file, 'image') } : {}),
        })
      : {}
    return {
      aiCompleteHandler: onAiComplete ?? built.onAiComplete,
      aiImageHandler: onAiImage ?? built.onAiImage,
    }
  }, [ai, aiFetcher, onAiComplete, onAiImage, hasUpload])

  const attachBody = useCallback((node: HTMLDivElement | null) => {
    bodyRef.current = node
    setBodyEl(node)
  }, [])

  const getMenuHost = useCallback((): HTMLElement => {
    return menuHostRef.current ?? bodyRef.current ?? document.body
  }, [])

  const extensions = useMemo(() => createRichTextExtensions({ placeholder, format }), [placeholder, format])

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
    shouldRerenderOnTransaction: true,
    extensions,
    content: isMarkdown ? (current || '') : (current ? sanitizeRichTextHtml(current) : ''),
    contentType: isMarkdown ? 'markdown' : 'html',
    editable: !locked,
    editorProps: {
      attributes: {
        ...(ariaLabel ? { 'aria-label': ariaLabel } : {}),
        ...(invalid ? { 'aria-invalid': 'true' } : {}),
        ...(id ? { id } : {}),
        class: 'lumi-rt-prosemirror',
      },
      transformPastedHTML: cleanPastedHtml,
      handleKeyDown(_view, event) {
        return slashKeyDownRef.current ? slashKeyDownRef.current(event) : false
      },
      handlePaste(view, event) {
        if (!view.editable)
          return false
        const files = Array.from(event.clipboardData?.files ?? []).filter(f => f.type.startsWith('image/'))
        if (files.length > 0 && onUploadRef.current) {
          for (const file of files) {
            uploadDroppedImage(file, (src, alt) => {
              if (view.isDestroyed || !view.editable)
                return
              const node = view.state.schema.nodes.image?.create({ src, alt })
              if (node)
                view.dispatch(view.state.tr.replaceSelectionWith(node))
            })
          }
          return true
        }
        if (!isMarkdown) {
          const rawHtml = event.clipboardData?.getData('text/html') ?? ''
          if (rawHtml && hasRichPasteStyles(rawHtml)) {
            const plainText = event.clipboardData?.getData('text/plain') ?? ''
            justPastedRef.current = true
            setPendingPaste({
              rawHtml,
              plainText,
            })
          }
        }
        return false
      },
      handleDrop(view, event, _slice, moved) {
        if (moved || !view.editable || !onUploadRef.current)
          return false
        const files = Array.from(event.dataTransfer?.files ?? []).filter(f => f.type.startsWith('image/'))
        if (files.length === 0)
          return false
        event.preventDefault()
        const coords = view.posAtCoords({ left: event.clientX, top: event.clientY })
        for (const file of files) {
          uploadDroppedImage(file, (src, alt) => {
            if (view.isDestroyed || !view.editable)
              return
            const node = view.state.schema.nodes.image?.create({ src, alt })
            if (!node)
              return
            const pos = Math.min(coords?.pos ?? view.state.selection.from, view.state.doc.content.size)
            view.dispatch(view.state.tr.insert(pos, node))
          })
        }
        return true
      },
    },
    onCreate({ editor: instance }) {
      if (!instance.isEmpty)
        instance.commands.setTextSelection(1)
    },
    onUpdate({ editor: instance }) {
      const next = instance.isEmpty ? '' : (isMarkdown ? formatMarkdownOutput(instance.getMarkdown()) : instance.getHTML())
      lastEmittedRef.current = next
      setCurrent(next)
      if (justPastedRef.current)
        justPastedRef.current = false
      else
        setPendingPaste(null)
      syncSlashMenuRef.current(instance, true)
    },
    onSelectionUpdate({ editor: instance }) {
      syncSlashMenuRef.current(instance, false)
    },
    onBlur() {
      setSlashMenu(null)
    },
  }, [format])

  const openFloatingAi = useCallback((initialAction: string | null = null, fromBubble = false, mode: 'text' | 'image' = 'text') => {
    if (!editor || locked || sourceMode)
      return
    if (mode === 'text' && !aiCompleteHandler)
      return
    if (mode === 'image' && !aiImageHandler)
      return
    const { from, to, empty } = editor.state.selection
    const text = empty ? '' : editor.state.doc.textBetween(from, to, '\n')
    let position = { top: 24, left: 16 }
    if (HAS_DOM_RECTS) {
      try {
        const host = menuHostRef.current ?? bodyRef.current
        if (host) {
          const hostRect = host.getBoundingClientRect()
          const maxLeft = Math.max(8, hostRect.width - (mode === 'image' ? 332 : 268))
          if (fromBubble && mode === 'text' && textBubbleRef.current) {
            const bubbleRect = textBubbleRef.current.getBoundingClientRect()
            position = {
              top: Math.max(8, bubbleRect.top - hostRect.top),
              left: Math.max(8, Math.min(bubbleRect.left - hostRect.left, maxLeft)),
            }
          }
          else {
            const coords = editor.view.coordsAtPos(from)
            position = {
              top: Math.max(8, coords.bottom - hostRect.top + 8),
              left: Math.max(8, Math.min(coords.left - hostRect.left, maxLeft)),
            }
          }
        }
      }
      catch {
        // Fallback coordinates when ProseMirror position is transiently unmapped.
      }
    }
    setFloatingAi(prev => ({
      open: true,
      mode,
      selection: { from, to, text },
      initialAction,
      position,
      fromBubble,
      nonce: prev.nonce + 1,
    }))
  }, [editor, aiCompleteHandler, aiImageHandler, locked, sourceMode])

  const closeFloatingAi = useCallback((refocusEditor = false) => {
    setFloatingAi(prev => ({ ...prev, open: false }))
    if (refocusEditor)
      editor?.commands.focus(undefined, { scrollIntoView: false })
  }, [editor])

  useEffect(() => {
    if (!floatingAi.open)
      return
    const onPointerDown = (event: MouseEvent): void => {
      if (floatingAiRef.current && !floatingAiRef.current.contains(event.target as Node))
        closeFloatingAi(false)
    }
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape' && !event.defaultPrevented) {
        event.preventDefault()
        closeFloatingAi(true)
      }
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [floatingAi.open, closeFloatingAi])

  useEffect(() => {
    if (!slashMenu)
      return
    const slashFrom = slashMenu.match.from
    const onPointerDown = (event: MouseEvent): void => {
      const target = event.target as Element | null
      if (!target?.closest?.('[data-slot="lumi-rt-slash-menu"]')) {
        slashDismissedPosRef.current = slashFrom
        setSlashMenu(null)
      }
    }
    document.addEventListener('mousedown', onPointerDown)
    return () => document.removeEventListener('mousedown', onPointerDown)
  }, [slashMenu])

  const shouldShowTextMenuGuard = useCallback<NonNullable<BubbleMenuProps['shouldShow']>>(
    args => !floatingAiOpenRef.current && shouldShowTextMenu(args),
    [],
  )

  const requestImagePopover = useCallback((tab: 'upload' | 'ai') => {
    setImagePopoverRequest(prev => ({ nonce: (prev?.nonce ?? 0) + 1, tab }))
  }, [])

  const syncSlashMenu = useCallback((instance: typeof editor, allowOpen: boolean) => {
    if (!instance || locked || sourceMode) {
      setSlashMenu(null)
      return
    }
    const match = detectSlashQuery(instance)
    if (!match) {
      slashDismissedPosRef.current = null
      setSlashMenu(null)
      return
    }
    if (!allowOpen && !slashMenuOpenRef.current)
      return
    if (slashDismissedPosRef.current === match.from)
      return
    let position = { top: 36, left: 16 }
    if (HAS_DOM_RECTS) {
      try {
        const coords = instance.view.coordsAtPos(match.from)
        const host = menuHostRef.current ?? bodyRef.current
        if (host) {
          const hostRect = host.getBoundingClientRect()
          const maxLeft = Math.max(8, hostRect.width - 252)
          position = {
            top: Math.max(8, coords.bottom - hostRect.top + 6),
            left: Math.max(8, Math.min(coords.left - hostRect.left, maxLeft)),
          }
        }
      }
      catch {
        // Fallback coordinates when ProseMirror position is transiently unmapped.
      }
    }
    setSlashMenu(prev => ({
      match,
      position,
      activeIndex: prev && prev.match.query === match.query ? prev.activeIndex : 0,
    }))
  }, [locked, sourceMode])

  syncSlashMenuRef.current = syncSlashMenu

  const allSlashItems = useMemo<SlashCommandItem[]>(() => {
    if (!editor)
      return []
    const focus = (): ReturnType<typeof editor.chain> => editor.chain().focus(undefined, { scrollIntoView: HAS_DOM_RECTS })
    const items: SlashCommandItem[] = []
    if (aiCompleteHandler) {
      items.push(
        { id: 'ai', group: 'ai', label: t('lumi.richText.aiWrite', 'AI write'), keywords: ['ai', 'ask', 'assistant', '助手', '写作'], icon: <SparklesIcon className="size-3.5" />, isAi: true, run: () => openFloatingAi(null, false) },
        { id: 'ai-continue', group: 'ai', label: t('lumi.richText.aiContinue', 'Continue writing'), keywords: ['ai', 'continue', 'write', '续写', '继续'], icon: <SlashWriteIcon className="size-3.5" />, isAi: true, run: () => openFloatingAi('continue', false) },
        { id: 'ai-summarize', group: 'ai', label: t('lumi.richText.aiSummarize', 'Summarize'), keywords: ['ai', 'summary', 'summarize', '总结', '摘要'], icon: <SlashSummaryIcon className="size-3.5" />, isAi: true, run: () => openFloatingAi('summarize', false) },
        { id: 'ai-outline', group: 'ai', label: t('lumi.richText.aiOutline', 'Outline'), keywords: ['ai', 'outline', '大纲', '提纲'], icon: <SlashOutlineIcon className="size-3.5" />, isAi: true, run: () => openFloatingAi('outline', false) },
      )
    }
    if (aiImageHandler) {
      items.push({
        id: 'ai-image',
        group: 'ai',
        label: t('lumi.richText.aiImage', 'AI image'),
        keywords: ['ai', 'image', 'img', 'draw', '生图', '配图', '图片'],
        icon: <SlashAiImageIcon className="size-3.5" />,
        isAi: true,
        run: () => openFloatingAi(null, false, 'image'),
      })
    }
    const headingLabel = t('lumi.richText.heading', 'Heading')
    items.push(
      { id: 'h1', group: 'basic', label: `${headingLabel} 1`, keywords: ['h1', 'heading', 'title', '标题', '一级标题'], icon: <SlashH1Icon className="size-3.5" />, run: () => { focus().toggleHeading({ level: 1 }).run() } },
      { id: 'h2', group: 'basic', label: `${headingLabel} 2`, keywords: ['h2', 'heading', '标题', '二级标题'], icon: <SlashH2Icon className="size-3.5" />, run: () => { focus().toggleHeading({ level: 2 }).run() } },
      { id: 'h3', group: 'basic', label: `${headingLabel} 3`, keywords: ['h3', 'heading', '标题', '三级标题'], icon: <SlashH3Icon className="size-3.5" />, run: () => { focus().toggleHeading({ level: 3 }).run() } },
      { id: 'bullet', group: 'basic', label: t('lumi.richText.bullet', 'Bullet list'), keywords: ['ul', 'bullet', 'list', '列表', '无序'], icon: <SlashBulletIcon className="size-3.5" />, run: () => { focus().toggleBulletList().run() } },
      { id: 'ordered', group: 'basic', label: t('lumi.richText.ordered', 'Ordered list'), keywords: ['ol', 'ordered', 'number', '有序', '编号'], icon: <SlashOrderedIcon className="size-3.5" />, run: () => { focus().toggleOrderedList().run() } },
      { id: 'task', group: 'basic', label: t('lumi.richText.taskList', 'Task list'), keywords: ['todo', 'task', 'check', '待办', '任务'], icon: <SlashTaskIcon className="size-3.5" />, run: () => { focus().toggleTaskList().run() } },
      { id: 'quote', group: 'basic', label: t('lumi.richText.blockquote', 'Blockquote'), keywords: ['quote', 'blockquote', '引用'], icon: <SlashQuoteIcon className="size-3.5" />, run: () => { focus().toggleBlockquote().run() } },
      { id: 'code', group: 'basic', label: t('lumi.richText.codeBlock', 'Code block'), keywords: ['code', 'pre', '代码', '代码块'], icon: <SlashCodeBlockIcon className="size-3.5" />, run: () => { focus().toggleCodeBlock().run() } },
      { id: 'divider', group: 'basic', label: t('lumi.richText.horizontalRule', 'Divider'), keywords: ['hr', 'divider', 'line', '分割线'], icon: <SlashDividerIcon className="size-3.5" />, run: () => { focus().setHorizontalRule().run() } },
    )
    if (preset !== 'minimal') {
      items.push(
        { id: 'image', group: 'insert', label: t('lumi.richText.image', 'Insert image'), keywords: ['image', 'img', 'photo', '图片'], icon: <SlashImageIcon className="size-3.5" />, run: () => requestImagePopover('upload') },
        { id: 'table', group: 'insert', label: t('lumi.richText.table', 'Insert table'), keywords: ['table', 'grid', '表格'], icon: <SlashTableIcon className="size-3.5" />, run: () => { focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run() } },
      )
    }
    return items
  }, [editor, aiCompleteHandler, aiImageHandler, preset, t, openFloatingAi, requestImagePopover])

  const filteredSlashItems = useMemo(
    () => (slashMenu ? filterSlashCommands(allSlashItems, slashMenu.match.query) : []),
    [slashMenu, allSlashItems],
  )

  const runSlashItem = useCallback((item: SlashCommandItem) => {
    if (!editor || !slashMenu)
      return
    const { from, to } = slashMenu.match
    setSlashMenu(null)
    editor.chain().focus(undefined, { scrollIntoView: HAS_DOM_RECTS }).deleteRange({ from, to }).run()
    item.run()
  }, [editor, slashMenu])

  slashKeyDownRef.current = (event: KeyboardEvent) => {
    if (!slashMenu || filteredSlashItems.length === 0)
      return false
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setSlashMenu(prev => prev ? { ...prev, activeIndex: (prev.activeIndex + 1) % filteredSlashItems.length } : null)
      return true
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      setSlashMenu(prev => prev ? { ...prev, activeIndex: (prev.activeIndex - 1 + filteredSlashItems.length) % filteredSlashItems.length } : null)
      return true
    }
    if (event.key === 'Enter') {
      event.preventDefault()
      const chosen = filteredSlashItems[Math.min(slashMenu.activeIndex, filteredSlashItems.length - 1)]
      if (chosen)
        runSlashItem(chosen)
      return true
    }
    if (event.key === 'Escape') {
      event.preventDefault()
      slashDismissedPosRef.current = slashMenu.match.from
      setSlashMenu(null)
      return true
    }
    return false
  }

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
    const editorValue = editor.isEmpty ? '' : (isMarkdown ? formatMarkdownOutput(editor.getMarkdown()) : editor.getHTML())
    if (next !== editorValue) {
      lastEmittedRef.current = next
      const parsed = isMarkdown ? next : (next ? sanitizeRichTextHtml(next) : '')
      editor.commands.setContent(parsed, {
        emitUpdate: false,
        contentType: isMarkdown ? 'markdown' : 'html',
        ...(isMarkdown ? {} : { parseOptions: { preserveWhitespace: false } }),
      })
    }
  }, [editor, current, sourceMode, isMarkdown])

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
    if (isMarkdown) {
      lastEmittedRef.current = raw
      setCurrent(raw)
      editor?.commands.setContent(raw, { emitUpdate: false, contentType: 'markdown' })
      return
    }
    const clean = sanitizeRichTextHtml(raw)
    lastEmittedRef.current = clean
    setCurrent(clean)
    editor?.commands.setContent(clean, { emitUpdate: false, parseOptions: { preserveWhitespace: false } })
  }

  const handleToggleSource = (): void => {
    if (!editor)
      return
    if (!sourceMode) {
      setSourceDraft(editor.isEmpty ? '' : (isMarkdown ? formatMarkdownOutput(editor.getMarkdown()) : formatHtmlSource(editor.getHTML())))
      setSourceMode(true)
    }
    else {
      commitSource(sourceDraft)
      setSourceMode(false)
    }
  }

  const getTableVirtualElement = useCallback(() => {
    if (!editor || editor.isDestroyed)
      return null
    const { selection } = editor.state
    const dom = editor.view.domAtPos(selection.from).node
    const el = dom instanceof Element ? dom : dom.parentElement
    const table = el?.closest('table')
    if (!table)
      return null
    return {
      contextElement: table,
      getBoundingClientRect: () => table.getBoundingClientRect(),
      getClientRects: () => table.getClientRects(),
    }
  }, [editor])

  const textBubbleOptions = useMemo<NonNullable<BubbleMenuProps['options']>>(() => {
    const boundary = bodyEl ?? ('clippingAncestors' as const)
    return {
      strategy: 'absolute',
      placement: 'top',
      offset: 8,
      flip: { boundary, padding: 6, fallbackPlacements: ['bottom', 'top-start', 'bottom-start'] },
      shift: { boundary, padding: 6, crossAxis: true },
    }
  }, [bodyEl])

  const tableBubbleOptions = useMemo<NonNullable<BubbleMenuProps['options']>>(() => {
    const boundary = bodyEl ?? ('clippingAncestors' as const)
    return {
      strategy: 'absolute',
      placement: 'top',
      offset: 6,
      flip: { boundary, padding: 6, fallbackPlacements: ['bottom', 'top-start', 'bottom-start'] },
      shift: { boundary, padding: 6, crossAxis: true },
    }
  }, [bodyEl])

  const contentMinHeight = normalizeHeight(minHeight, rows)
  const contentMaxHeight = normalizeMaxHeight(maxHeight, contentMinHeight)
  const sourceMinHeight = typeof minHeight === 'number' && Number.isFinite(minHeight) ? minHeight : Math.max(rows, 4) * 26
  const sourceMaxHeight = maxHeight === 0 || (typeof maxHeight === 'string' && maxHeight.trim().toLowerCase() === 'none')
    ? undefined
    : (typeof maxHeight === 'number' && Number.isFinite(maxHeight) && maxHeight > 0 ? maxHeight : Math.max(560, sourceMinHeight))
  const characters = editor?.storage.characterCount?.characters?.() ?? 0
  const words = editor?.storage.characterCount?.words?.() ?? 0

  return (
    <div
      className={cn(
        FIELD_SURFACE,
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
          format={format}
          locked={locked}
          sourceMode={sourceMode}
          allowSource={allowSource}
          fullscreen={isFullscreen}
          allowFullscreen={allowFullscreen}
          onToggleSource={handleToggleSource}
          onToggleFullscreen={() => setIsFullscreen(prev => !prev)}
          onUpload={onUpload}
          onPickMedia={onPickMedia}
          onAiComplete={aiCompleteHandler}
          aiCommands={aiCommands}
          onAiImage={aiImageHandler}
          imagePopoverRequest={imagePopoverRequest}
        />
      )}

      {editor && pendingPaste && !locked && !sourceMode && !isMarkdown && (
        <div className="lumi-rt-paste-alert">
          <LumiAlert
            tone="info"
            closable
            onClose={() => setPendingPaste(null)}
            className="px-3 py-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>{t('lumi.richText.pasteDetected', 'Styled content pasted (cleaned)')}</span>
              <div className="flex flex-wrap items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  onMouseDown={e => e.preventDefault()}
                  onClick={() => {
                    const html = preserveBasicPasteHtml(pendingPaste.rawHtml)
                    setPendingPaste(null)
                    editor.chain().focus(undefined, { scrollIntoView: HAS_DOM_RECTS }).undo().insertContent(html, { parseOptions: { preserveWhitespace: false } }).run()
                  }}
                >
                  {t('lumi.richText.pasteKeepStyles', 'Basic styles')}
                </Button>
                <Button
                  type="button"
                  variant="default"
                  onMouseDown={e => e.preventDefault()}
                  onClick={() => {
                    const html = sanitizeStyledHtml(pendingPaste.rawHtml)
                    setPendingPaste(null)
                    editor.chain().focus(undefined, { scrollIntoView: HAS_DOM_RECTS }).undo().insertContent(html, { parseOptions: { preserveWhitespace: false } }).run()
                  }}
                >
                  {t('lumi.richText.pasteKeepLayout', 'Keep styles')}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onMouseDown={e => e.preventDefault()}
                  onClick={() => {
                    const text = pendingPaste.plainText
                    setPendingPaste(null)
                    editor.chain().focus(undefined, { scrollIntoView: HAS_DOM_RECTS }).undo().insertContent(text).run()
                  }}
                >
                  {t('lumi.richText.pastePlainText', 'Plain text')}
                </Button>
              </div>
            </div>
          </LumiAlert>
        </div>
      )}

      {editor && bodyEl && HAS_DOM_RECTS && !locked && !sourceMode && (
        <>
          <BubbleMenu
            editor={editor}
            pluginKey="lumiTextMenu"
            appendTo={getMenuHost}
            style={BUBBLE_STYLE}
            options={textBubbleOptions}
            shouldShow={shouldShowTextMenuGuard}
          >
            {!floatingAi.open && (
              <TooltipPrimitive.Provider delayDuration={250} skipDelayDuration={120}>
                <div ref={textBubbleRef} className="lumi-glass-panel lumi-rt-bubble" role="toolbar" aria-label={t('lumi.richText.formatting', '{name} formatting', { name: t('lumi.richText.name', 'Rich text') })}>
                  <RichTextTooltip label={t('lumi.richText.bold', 'Bold')}>
                    <button type="button" className={cn('lumi-rt-bubble-btn', editor.isActive('bold') && 'is-active')} aria-label={t('lumi.richText.bold', 'Bold')} aria-pressed={editor.isActive('bold')} onMouseDown={e => e.preventDefault()} onClick={() => editor.chain().focus(undefined, { scrollIntoView: HAS_DOM_RECTS }).toggleBold().run()}>
                      <BoldIcon className="size-3.5" />
                    </button>
                  </RichTextTooltip>
                  <RichTextTooltip label={t('lumi.richText.italic', 'Italic')}>
                    <button type="button" className={cn('lumi-rt-bubble-btn', editor.isActive('italic') && 'is-active')} aria-label={t('lumi.richText.italic', 'Italic')} aria-pressed={editor.isActive('italic')} onMouseDown={e => e.preventDefault()} onClick={() => editor.chain().focus(undefined, { scrollIntoView: HAS_DOM_RECTS }).toggleItalic().run()}>
                      <ItalicIcon className="size-3.5" />
                    </button>
                  </RichTextTooltip>
                  {!isMarkdown && (
                    <RichTextTooltip label={t('lumi.richText.underline', 'Underline')}>
                      <button type="button" className={cn('lumi-rt-bubble-btn', editor.isActive('underline') && 'is-active')} aria-label={t('lumi.richText.underline', 'Underline')} aria-pressed={editor.isActive('underline')} onMouseDown={e => e.preventDefault()} onClick={() => editor.chain().focus(undefined, { scrollIntoView: HAS_DOM_RECTS }).toggleUnderline().run()}>
                        <UnderlineIcon className="size-3.5" />
                      </button>
                    </RichTextTooltip>
                  )}
                  <RichTextTooltip label={t('lumi.richText.strike', 'Strikethrough')}>
                    <button type="button" className={cn('lumi-rt-bubble-btn', editor.isActive('strike') && 'is-active')} aria-label={t('lumi.richText.strike', 'Strikethrough')} aria-pressed={editor.isActive('strike')} onMouseDown={e => e.preventDefault()} onClick={() => editor.chain().focus(undefined, { scrollIntoView: HAS_DOM_RECTS }).toggleStrike().run()}>
                      <StrikeIcon className="size-3.5" />
                    </button>
                  </RichTextTooltip>
                  <RichTextTooltip label={t('lumi.richText.code', 'Inline code')}>
                    <button type="button" className={cn('lumi-rt-bubble-btn', editor.isActive('code') && 'is-active')} aria-label={t('lumi.richText.code', 'Inline code')} aria-pressed={editor.isActive('code')} onMouseDown={e => e.preventDefault()} onClick={() => editor.chain().focus(undefined, { scrollIntoView: HAS_DOM_RECTS }).toggleCode().run()}>
                      <CodeInlineIcon className="size-3.5" />
                    </button>
                  </RichTextTooltip>
                  {aiCompleteHandler && (
                    <>
                      <span className="lumi-rt-bubble-sep" aria-hidden="true" />
                      <RichTextTooltip label={t('lumi.richText.aiAssistant', 'AI assistant')}>
                        <button type="button" className="lumi-rt-bubble-btn lumi-rt-bubble-btn--ai" aria-label={t('lumi.richText.aiAssistant', 'AI assistant')} onMouseDown={e => e.preventDefault()} onClick={() => openFloatingAi(null, true)}>
                          <SparklesIcon className="size-3.5" />
                        </button>
                      </RichTextTooltip>
                    </>
                  )}
                </div>
              </TooltipPrimitive.Provider>
            )}
          </BubbleMenu>

          <BubbleMenu
            editor={editor}
            pluginKey="lumiTableMenu"
            appendTo={getMenuHost}
            style={BUBBLE_STYLE}
            options={tableBubbleOptions}
            shouldShow={shouldShowTableMenu}
            getReferencedVirtualElement={getTableVirtualElement}
          >
            <TooltipPrimitive.Provider delayDuration={250} skipDelayDuration={120}>
              <div className="lumi-glass-panel lumi-rt-bubble" role="toolbar" aria-label={t('lumi.richText.tableActions', 'Table actions')}>
                <RichTextTooltip label={t('lumi.richText.rowBefore', '+Row ↑')}>
                  <button type="button" className="lumi-rt-bubble-btn" aria-label={t('lumi.richText.rowBefore', '+Row ↑')} onMouseDown={e => e.preventDefault()} onClick={() => editor.chain().focus(undefined, { scrollIntoView: HAS_DOM_RECTS }).addRowBefore().run()}>
                    <InsertRowUpIcon className="size-3.5" />
                  </button>
                </RichTextTooltip>
                <RichTextTooltip label={t('lumi.richText.rowAfter', '+Row ↓')}>
                  <button type="button" className="lumi-rt-bubble-btn" aria-label={t('lumi.richText.rowAfter', '+Row ↓')} onMouseDown={e => e.preventDefault()} onClick={() => editor.chain().focus(undefined, { scrollIntoView: HAS_DOM_RECTS }).addRowAfter().run()}>
                    <InsertRowDownIcon className="size-3.5" />
                  </button>
                </RichTextTooltip>
                <RichTextTooltip label={t('lumi.richText.deleteRow', '-Row')}>
                  <button type="button" className="lumi-rt-bubble-btn" aria-label={t('lumi.richText.deleteRow', '-Row')} onMouseDown={e => e.preventDefault()} onClick={() => editor.chain().focus(undefined, { scrollIntoView: HAS_DOM_RECTS }).deleteRow().run()}>
                    <DeleteRowIcon className="size-3.5" />
                  </button>
                </RichTextTooltip>
                <span className="lumi-rt-bubble-sep" aria-hidden="true" />
                <RichTextTooltip label={t('lumi.richText.colBefore', '+Col ←')}>
                  <button type="button" className="lumi-rt-bubble-btn" aria-label={t('lumi.richText.colBefore', '+Col ←')} onMouseDown={e => e.preventDefault()} onClick={() => editor.chain().focus(undefined, { scrollIntoView: HAS_DOM_RECTS }).addColumnBefore().run()}>
                    <InsertColumnLeftIcon className="size-3.5" />
                  </button>
                </RichTextTooltip>
                <RichTextTooltip label={t('lumi.richText.colAfter', '+Col →')}>
                  <button type="button" className="lumi-rt-bubble-btn" aria-label={t('lumi.richText.colAfter', '+Col →')} onMouseDown={e => e.preventDefault()} onClick={() => editor.chain().focus(undefined, { scrollIntoView: HAS_DOM_RECTS }).addColumnAfter().run()}>
                    <InsertColumnRightIcon className="size-3.5" />
                  </button>
                </RichTextTooltip>
                <RichTextTooltip label={t('lumi.richText.deleteCol', '-Col')}>
                  <button type="button" className="lumi-rt-bubble-btn" aria-label={t('lumi.richText.deleteCol', '-Col')} onMouseDown={e => e.preventDefault()} onClick={() => editor.chain().focus(undefined, { scrollIntoView: HAS_DOM_RECTS }).deleteColumn().run()}>
                    <DeleteColumnIcon className="size-3.5" />
                  </button>
                </RichTextTooltip>
                <span className="lumi-rt-bubble-sep" aria-hidden="true" />
                {!isMarkdown && (
                  <>
                    <RichTextTooltip label={t('lumi.richText.mergeCells', 'Merge')}>
                      <button type="button" className="lumi-rt-bubble-btn" aria-label={t('lumi.richText.mergeCells', 'Merge')} disabled={!editor.can().mergeCells()} onMouseDown={e => e.preventDefault()} onClick={() => editor.chain().focus(undefined, { scrollIntoView: HAS_DOM_RECTS }).mergeCells().run()}>
                        <MergeCellsIcon className="size-3.5" />
                      </button>
                    </RichTextTooltip>
                    <RichTextTooltip label={t('lumi.richText.splitCell', 'Split')}>
                      <button type="button" className="lumi-rt-bubble-btn" aria-label={t('lumi.richText.splitCell', 'Split')} disabled={!editor.can().splitCell()} onMouseDown={e => e.preventDefault()} onClick={() => editor.chain().focus(undefined, { scrollIntoView: HAS_DOM_RECTS }).splitCell().run()}>
                        <SplitCellIcon className="size-3.5" />
                      </button>
                    </RichTextTooltip>
                  </>
                )}
                <RichTextTooltip label={t('lumi.richText.toggleHeader', 'Header')}>
                  <button type="button" className="lumi-rt-bubble-btn" aria-label={t('lumi.richText.toggleHeader', 'Header')} onMouseDown={e => e.preventDefault()} onClick={() => editor.chain().focus(undefined, { scrollIntoView: HAS_DOM_RECTS }).toggleHeaderRow().run()}>
                    <ToggleHeaderIcon className="size-3.5" />
                  </button>
                </RichTextTooltip>
                <span className="lumi-rt-bubble-sep" aria-hidden="true" />
                <RichTextTooltip label={t('lumi.richText.deleteTable', 'Delete table')}>
                  <button type="button" className="lumi-rt-bubble-btn lumi-rt-bubble-btn--danger" aria-label={t('lumi.richText.deleteTable', 'Delete table')} onMouseDown={e => e.preventDefault()} onClick={() => editor.chain().focus(undefined, { scrollIntoView: HAS_DOM_RECTS }).deleteTable().run()}>
                    <TrashIcon className="size-3.5" />
                  </button>
                </RichTextTooltip>
              </div>
            </TooltipPrimitive.Provider>
          </BubbleMenu>
        </>
      )}

      {sourceMode
        ? (
            <div
              className="lumi-rt-source-wrap"
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null))
                  commitSource(sourceDraft)
              }}
            >
              <LumiCodeEditor
                className="lumi-rt-source-editor"
                language={isMarkdown ? 'markdown' : 'html'}
                value={sourceDraft}
                readonly={locked}
                wrap
                showLineNumbers
                minHeight={isFullscreen ? undefined : sourceMinHeight}
                maxHeight={isFullscreen ? undefined : sourceMaxHeight}
                ariaLabel={isMarkdown ? t('lumi.richText.markdownSource', 'Markdown source') : t('lumi.richText.source', 'HTML source')}
                onChange={next => setSourceDraft(next)}
              />
            </div>
          )
        : (
            <LumiScrollArea
              orientation="both"
              className="lumi-rt-scroll"
              contentClassName="lumi-rt-body"
              maxHeight={isFullscreen ? undefined : contentMaxHeight}
              contentStyle={isFullscreen ? undefined : { minHeight: contentMinHeight }}
              viewportRef={attachBody}
              viewportProps={{
                'data-canvas-width': canvasWidth,
                'onMouseDown': (e) => {
                  if (!editor || locked)
                    return
                  if (e.target === e.currentTarget) {
                    e.preventDefault()
                    editor.commands.focus('end', { scrollIntoView: false })
                  }
                },
              }}
            >
              <EditorContent editor={editor} className="lumi-rt-editor-content" />
              <div ref={menuHostRef} className="lumi-rt-menu-host" data-slot="lumi-rt-menu-host">
                {editor && floatingAi.open && !locked && !sourceMode && (
                  (floatingAi.mode === 'image' && aiImageHandler)
                    ? (
                        <div
                          ref={floatingAiRef}
                          className="lumi-glass-panel lumi-rt-ai-floating lumi-rt-ai-floating--image"
                          style={{ top: floatingAi.position.top, left: floatingAi.position.left }}
                        >
                          <RichTextAiImageTab
                            key={floatingAi.nonce}
                            onAiImage={aiImageHandler}
                            onClose={() => closeFloatingAi(true)}
                            onInsert={(result) => {
                              editor.chain().focus(undefined, { scrollIntoView: HAS_DOM_RECTS }).setImage({ src: result.url, alt: result.name ?? '' }).run()
                              setFloatingAi(prev => ({ ...prev, open: false }))
                            }}
                          />
                        </div>
                      )
                    : (floatingAi.mode === 'text' && aiCompleteHandler)
                        ? (
                            <div
                              ref={floatingAiRef}
                              className="lumi-glass-panel lumi-rt-ai-floating"
                              style={{ top: floatingAi.position.top, left: floatingAi.position.left }}
                            >
                              <RichTextAiPopoverBody
                                key={floatingAi.nonce}
                                editor={editor}
                                format={format}
                                selection={floatingAi.selection}
                                initialAction={floatingAi.initialAction}
                                customCommands={aiCommands}
                                onAiComplete={aiCompleteHandler}
                                onBack={floatingAi.fromBubble
                                  ? () => {
                                      const sel = floatingAi.selection
                                      setFloatingAi(prev => ({ ...prev, open: false }))
                                      if (sel)
                                        editor.chain().focus(undefined, { scrollIntoView: false }).setTextSelection({ from: sel.from, to: sel.to }).run()
                                    }
                                  : undefined}
                                onClose={() => closeFloatingAi(true)}
                              />
                            </div>
                          )
                        : null
                )}
                {slashMenu && filteredSlashItems.length > 0 && !locked && !sourceMode && (
                  <RichTextSlashMenu
                    items={filteredSlashItems}
                    activeIndex={Math.min(slashMenu.activeIndex, filteredSlashItems.length - 1)}
                    position={slashMenu.position}
                    onHover={idx => setSlashMenu(prev => prev ? { ...prev, activeIndex: idx } : null)}
                    onSelect={runSlashItem}
                  />
                )}
              </div>
            </LumiScrollArea>
          )}

      {(showCount || preset !== 'minimal') && (
        <div className="lumi-rt-footer" data-slot="lumi-rt-footer">
          {preset !== 'minimal' && !sourceMode && (
            <TooltipPrimitive.Provider delayDuration={250} skipDelayDuration={120}>
              <div className="lumi-rt-footer-widths" role="group" aria-label={t('lumi.richText.canvasWidth', 'Canvas width')}>
                {([
                  ['full', t('lumi.richText.widthFull', 'Full width'), WidthFullIcon],
                  ['page', t('lumi.richText.widthPage', 'Article 680px'), WidthPageIcon],
                  ['mobile', t('lumi.richText.widthMobile', 'Mobile 375px'), WidthMobileIcon],
                ] as const).map(([val, label, Icon]) => (
                  <RichTextTooltip key={val} label={label}>
                    <button
                      type="button"
                      aria-label={label}
                      aria-pressed={canvasWidth === val}
                      className={cn('lumi-rt-footer-btn', canvasWidth === val && 'is-active')}
                      onMouseDown={e => e.preventDefault()}
                      onClick={() => setCanvasWidth(val)}
                    >
                      <Icon className="size-3.5" />
                    </button>
                  </RichTextTooltip>
                ))}
              </div>
            </TooltipPrimitive.Provider>
          )}
          {showCount && (
            <div className="lumi-rt-footer-counts">
              <span>{t('lumi.richText.characters', '{count} chars', { count: characters })}</span>
              <span>{t('lumi.richText.words', '{count} words', { count: words })}</span>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
