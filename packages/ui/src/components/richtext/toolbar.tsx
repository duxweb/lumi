import type { Editor } from '@tiptap/react'
import type { ReactElement } from 'react'
import type {
  RichTextAiCommand,
  RichTextAiCompleteHandler,
  RichTextAiImageHandler,
  RichTextMediaKind,
  RichTextUploadResult,
} from '../../catalog/props.js'
import type { RichTextAiSelection } from './ai-panel.js'
import {
  TextAlignCenterIcon as AlignCenterData,
  TextAlignJustifyCenterIcon as AlignJustifyData,
  TextAlignLeftIcon as AlignLeftData,
  TextAlignRightIcon as AlignRightData,
  Attachment01Icon as AttachData,
  ArrowLeft01Icon as BackData,
  CodeSquareIcon as CodeBlockData,
  CodeIcon as CodeData,
  ColorsIcon as ColorData,
  ComputerIcon as ComputerData,
  Eraser01Icon as EraserData,
  FullScreenIcon as FullScreenData,
  HighlighterIcon as HighlightData,
  FileImportIcon as ImportWordData,
  SigmaIcon as MathData,
  SmartPhone01Icon as MobileData,
  LeftToRightListNumberIcon as OrderedListData,
  Add01Icon as PlusData,
  LeftToRightBlockQuoteIcon as QuoteData,
  ArrowTurnForwardIcon as RedoData,
  StrikethroughIcon as StrikeData,
  SubscriptIcon as SubscriptData,
  SuperscriptIcon as SuperscriptData,
  GridTableIcon as TableData,
  Tablet01Icon as TabletData,
  CheckListIcon as TaskListData,
  UnderlineIcon as UnderlineData,
  Video01Icon as VideoData,
} from '@hugeicons/core-free-icons'
import { Tooltip as TooltipPrimitive } from 'radix-ui'
import { useEffect, useRef, useState } from 'react'
import {
  BoldIcon,
  createOutlineIcon,
  ImageIcon,
  ItalicIcon,
  LinkIcon,
  ListIcon,
  UndoIcon,
} from '../../icons.js'
import { TOOLTIP_LAYER } from '../../internal/layers.js'
import { Button } from '../../internal/shadcn/button.js'
import { Input } from '../../internal/shadcn/input.js'
import { Popover, PopoverContent, PopoverTrigger } from '../../internal/shadcn/popover.js'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../internal/shadcn/select.js'
import { Tabs, TabsList, TabsTrigger } from '../../internal/shadcn/tabs.js'
import { Textarea } from '../../internal/shadcn/textarea.js'
import { cn } from '../../internal/utils.js'
import { useUiText } from '../text.js'
import { TOOLTIP_CLASS } from '../tooltip-hint.js'
import { RichTextAiImageTab, RichTextAiPopoverBody, SparklesIcon } from './ai-panel.js'
import { importDocxFile } from './docx.js'
import { useRenderedMath } from './math.js'

const RedoIcon = createOutlineIcon(RedoData, 'redo')
const EraserIcon = createOutlineIcon(EraserData, 'eraser')
const UnderlineIcon = createOutlineIcon(UnderlineData, 'underline')
const StrikeIcon = createOutlineIcon(StrikeData, 'strike')
const CodeInlineIcon = createOutlineIcon(CodeData, 'code')
const CodeBlockIcon = createOutlineIcon(CodeBlockData, 'code-block')
const QuoteIcon = createOutlineIcon(QuoteData, 'quote')
const OrderedListIcon = createOutlineIcon(OrderedListData, 'ordered-list')
const TaskListIcon = createOutlineIcon(TaskListData, 'task-list')
const AlignLeftIcon = createOutlineIcon(AlignLeftData, 'align-left')
const AlignCenterIcon = createOutlineIcon(AlignCenterData, 'align-center')
const AlignRightIcon = createOutlineIcon(AlignRightData, 'align-right')
const AlignJustifyIcon = createOutlineIcon(AlignJustifyData, 'align-justify')
const ColorIcon = createOutlineIcon(ColorData, 'color')
const PlusIcon = createOutlineIcon(PlusData, 'insert-more')
const BackIcon = createOutlineIcon(BackData, 'back')
export const WidthFullIcon = createOutlineIcon(ComputerData, 'width-full')
export const WidthPageIcon = createOutlineIcon(TabletData, 'width-page')
export const WidthMobileIcon = createOutlineIcon(MobileData, 'width-mobile')
const HighlightIcon = createOutlineIcon(HighlightData, 'highlight')
const SubscriptIcon = createOutlineIcon(SubscriptData, 'subscript')
const SuperscriptIcon = createOutlineIcon(SuperscriptData, 'superscript')
const TableIcon = createOutlineIcon(TableData, 'table')
const VideoIcon = createOutlineIcon(VideoData, 'video')
const AttachIcon = createOutlineIcon(AttachData, 'attachment')
const MathIcon = createOutlineIcon(MathData, 'math')
const ImportWordIcon = createOutlineIcon(ImportWordData, 'import-word')
const FullScreenIcon = createOutlineIcon(FullScreenData, 'fullscreen')

const MATH_TEMPLATES = ['x^2', '\\frac{a}{b}', '\\sqrt{x}', '\\sum_{i=1}^{n}', '\\int_0^1'] as const

const TEXT_COLORS = [
  '#111827',
  '#4b5563',
  '#9ca3af',
  '#dc2626',
  '#ea580c',
  '#d97706',
  '#16a34a',
  '#0284c7',
  '#4f46e5',
  '#9333ea',
]

const HIGHLIGHT_COLORS = [
  '#fef08a',
  '#fed7aa',
  '#fecaca',
  '#bbf7d0',
  '#bae6fd',
  '#ddd6fe',
  '#f3f4f6',
]

const FONT_SIZES = ['12px', '14px', '16px', '18px', '20px', '24px', '30px', '36px']
const LINE_HEIGHTS = ['1.0', '1.25', '1.5', '1.75', '2.0', '2.5']
const DEFAULT_SELECT_VALUE = '__default__'
const HAS_DOM_RECTS = typeof Range !== 'undefined' && typeof Range.prototype.getClientRects === 'function'

export type RichTextCanvasWidth = 'full' | 'page' | 'mobile'

export interface RichTextToolbarProps {
  editor: Editor
  preset: 'minimal' | 'standard' | 'full'
  format?: 'html' | 'markdown'
  locked: boolean
  sourceMode: boolean
  allowSource: boolean
  fullscreen: boolean
  allowFullscreen: boolean
  onToggleSource: () => void
  onToggleFullscreen: () => void
  onUpload?: ((file: File, kind: RichTextMediaKind) => Promise<RichTextUploadResult>) | undefined
  onPickMedia?: ((kind: RichTextMediaKind) => Promise<RichTextUploadResult | null>) | undefined
  onAiComplete?: RichTextAiCompleteHandler | undefined
  aiCommands?: readonly RichTextAiCommand[] | undefined
  onAiImage?: RichTextAiImageHandler | undefined
  imagePopoverRequest?: { nonce: number, tab: 'upload' | 'ai' } | null
}

export function RichTextTooltip({ label, children }: { label: string, children: ReactElement }): ReactElement {
  return (
    <TooltipPrimitive.Root>
      <TooltipPrimitive.Trigger asChild>
        {children}
      </TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content
          data-slot="tooltip"
          side="top"
          sideOffset={6}
          style={TOOLTIP_LAYER}
          className={TOOLTIP_CLASS}
        >
          {label}
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  )
}

function ToolbarSelect({
  label,
  value,
  disabled,
  options,
  onValueChange,
}: {
  label: string
  value: string
  disabled?: boolean
  options: readonly { value: string, label: string }[]
  onValueChange: (next: string) => void
}): ReactElement {
  return (
    <Select value={value} disabled={disabled} onValueChange={onValueChange}>
      <RichTextTooltip label={label}>
        <SelectTrigger
          size="sm"
          aria-label={label}
          data-value={value}
          className="lumi-rt-select-trigger"
          onMouseDown={e => e.preventDefault()}
        >
          <SelectValue />
        </SelectTrigger>
      </RichTextTooltip>
      <SelectContent position="popper" align="start" className="min-w-24">
        {options.map(option => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

function ToolButton({
  active,
  disabled,
  label,
  onClick,
  children,
}: {
  active?: boolean
  disabled?: boolean
  label: string
  onClick: () => void
  children: ReactElement | string
}): ReactElement {
  return (
    <RichTextTooltip label={label}>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        disabled={disabled}
        aria-label={label}
        aria-pressed={active}
        className={cn('lumi-rt-tool', active && 'is-active')}
        onMouseDown={e => e.preventDefault()}
        onClick={onClick}
      >
        {children}
      </Button>
    </RichTextTooltip>
  )
}

const SAFE_IMAGE_URL_RE = /^(?:https?:|\/|data:image\/)/i
const SAFE_MEDIA_URL_RE = /^(?:https?:|\/)/i
const SAFE_LINK_HREF_RE = /^(?:https?:|mailto:|tel:|\/|#)/i

function sanitizeMediaUrl(kind: RichTextMediaKind, raw: string): string | null {
  const trimmed = raw.trim()
  if (!trimmed)
    return null
  const pattern = kind === 'image' ? SAFE_IMAGE_URL_RE : SAFE_MEDIA_URL_RE
  return pattern.test(trimmed) ? trimmed : null
}

export function RichTextToolbar({
  editor,
  preset,
  format = 'html',
  locked,
  sourceMode,
  allowSource,
  fullscreen,
  allowFullscreen,
  onToggleSource,
  onToggleFullscreen,
  onUpload,
  onPickMedia,
  onAiComplete,
  aiCommands,
  onAiImage,
  imagePopoverRequest,
}: RichTextToolbarProps): ReactElement {
  const { t } = useUiText()
  const [linkOpen, setLinkOpen] = useState(false)
  const [linkUrl, setLinkUrl] = useState('')
  const [aiOpen, setAiOpen] = useState(false)
  const [aiSelection, setAiSelection] = useState<RichTextAiSelection | null>(null)
  const [mediaKind, setMediaKind] = useState<RichTextMediaKind | null>(null)
  const [imageTab, setImageTab] = useState<'upload' | 'ai'>('upload')
  const [mediaUrl, setMediaUrl] = useState('')
  const [mediaName, setMediaName] = useState('')

  const handleAiOpenChange = (open: boolean): void => {
    if (open) {
      const { from, to, empty } = editor.state.selection
      const text = empty ? '' : editor.state.doc.textBetween(from, to, '\n')
      setAiSelection({ from, to, text })
    }
    setAiOpen(open)
  }

  const lastImageReqNonceRef = useRef(0)
  const imageUrlInputRef = useRef<HTMLInputElement | null>(null)
  const onAiImageRef = useRef(onAiImage)
  onAiImageRef.current = onAiImage

  useEffect(() => {
    if (!imagePopoverRequest || imagePopoverRequest.nonce === lastImageReqNonceRef.current)
      return
    lastImageReqNonceRef.current = imagePopoverRequest.nonce
    const nextTab = imagePopoverRequest.tab === 'ai' && onAiImageRef.current ? 'ai' : 'upload'
    setMediaKind('image')
    setMediaUrl('')
    setMediaName('')
    setImageTab(nextTab)
    if (nextTab === 'upload') {
      const raf = requestAnimationFrame(() => imageUrlInputRef.current?.focus())
      return () => cancelAnimationFrame(raf)
    }
  }, [imagePopoverRequest])
  const [uploading, setUploading] = useState(false)
  const [tableOpen, setTableOpen] = useState(false)
  const [alignOpen, setAlignOpen] = useState(false)
  const [insertMoreOpen, setInsertMoreOpen] = useState(false)
  const [insertPanel, setInsertPanel] = useState<'menu' | 'video' | 'file' | 'math'>('menu')
  const [tableHover, setTableHover] = useState<[number, number]>([3, 3])
  const [mathMode, setMathMode] = useState<'inline' | 'block'>('inline')
  const [mathLatex, setMathLatex] = useState('')
  const [importingWord, setImportingWord] = useState(false)
  const mathPreview = useRenderedMath(insertMoreOpen && insertPanel === 'math' ? mathLatex : '', mathMode === 'block')
  const fileInputRef = useRef<HTMLInputElement>(null)
  const docxInputRef = useRef<HTMLInputElement>(null)

  const disabled = locked || sourceMode
  const isFull = preset === 'full'
  const isMinimal = preset === 'minimal'
  const isMarkdown = format === 'markdown'
  const focus = (): ReturnType<Editor['chain']> => editor.chain().focus(undefined, { scrollIntoView: HAS_DOM_RECTS })

  const openLinkPopover = (open: boolean): void => {
    setLinkOpen(open)
    if (open)
      setLinkUrl(String(editor.getAttributes('link').href ?? ''))
  }

  const applyLink = (): void => {
    const trimmed = linkUrl.trim()
    if (!trimmed) {
      focus().extendMarkRange('link').unsetLink().run()
    }
    else {
      const safeHref = SAFE_LINK_HREF_RE.test(trimmed) ? trimmed : `https://${trimmed}`
      focus().extendMarkRange('link').setLink({ href: safeHref }).run()
    }
    setLinkOpen(false)
  }

  const insertMath = (): void => {
    const trimmed = mathLatex.trim()
    if (!trimmed)
      return
    focus().insertContent({
      type: mathMode === 'block' ? 'lumiBlockMath' : 'lumiInlineMath',
      attrs: { latex: trimmed },
    }).run()
    setMathLatex('')
    setInsertMoreOpen(false)
    setInsertPanel('menu')
  }

  const openMediaPopover = (kind: RichTextMediaKind | null): void => {
    setMediaKind(kind)
    setMediaUrl('')
    setMediaName('')
    if (kind === null) {
      setInsertMoreOpen(false)
      setInsertPanel('menu')
    }
  }

  const handleInsertMoreOpenChange = (open: boolean): void => {
    setInsertMoreOpen(open)
    if (!open) {
      setInsertPanel('menu')
      if (mediaKind === 'video' || mediaKind === 'file')
        setMediaKind(null)
    }
  }

  const insertMedia = (kind: RichTextMediaKind, item: RichTextUploadResult): void => {
    const url = sanitizeMediaUrl(kind, item.url)
    if (!url)
      return
    if (kind === 'image') {
      focus().setImage({ src: url, alt: item.name ?? '' }).run()
    }
    else if (kind === 'video') {
      focus().insertContent({ type: 'lumiVideo', attrs: { src: url } }).run()
    }
    else {
      focus().insertContent({
        type: 'lumiAttachment',
        attrs: { href: url, name: item.name || url.split('/').pop() || 'file', size: item.size ?? 0 },
      }).run()
    }
  }

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || !mediaKind || !onUpload)
      return
    setUploading(true)
    try {
      const uploaded = await onUpload(file, mediaKind)
      insertMedia(mediaKind, { url: uploaded.url, name: uploaded.name ?? file.name, size: uploaded.size ?? file.size })
      openMediaPopover(null)
    }
    catch {
      // Host upload provider surfaces errors via its own toast/feedback channel.
    }
    finally {
      setUploading(false)
    }
  }

  const handleDocxChange = async (event: React.ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file)
      return
    setImportingWord(true)
    try {
      const html = await importDocxFile(file, onUpload)
      if (html)
        focus().insertContent(html).run()
    }
    catch {
      // Ignore malformed/aborted docx imports without unhandled rejections.
    }
    finally {
      setImportingWord(false)
    }
  }

  const handlePickMedia = async (kind: RichTextMediaKind): Promise<void> => {
    if (!onPickMedia)
      return
    const picked = await onPickMedia(kind)
    if (picked) {
      insertMedia(kind, picked)
      openMediaPopover(null)
    }
  }

  const currentHeading = [1, 2, 3, 4, 5, 6].find(level => editor.isActive('heading', { level })) ?? 0
  const currentFontSize = String(editor.getAttributes('textStyle').fontSize ?? '')
  const currentLineHeight = String(editor.getAttributes('textStyle').lineHeight ?? '')
  const currentTextColor = String(editor.getAttributes('textStyle').color ?? '')
  const currentHighlight = String(editor.getAttributes('highlight').color ?? '')
  const currentAlign = editor.isActive({ textAlign: 'center' })
    ? 'center'
    : editor.isActive({ textAlign: 'right' })
      ? 'right'
      : editor.isActive({ textAlign: 'justify' })
        ? 'justify'
        : 'left'

  return (
    <div className="lumi-rt-chrome">
      <TooltipPrimitive.Provider delayDuration={250} skipDelayDuration={120}>
        <div className="lumi-rt-toolbar" role="toolbar" aria-label={t('lumi.richText.formatting', '{name} formatting', { name: t('lumi.richText.name', 'Rich text') })}>
          {!isMinimal && (
            <>
              <div className="lumi-rt-group">
                <ToolButton label={t('lumi.richText.undo', 'Undo')} disabled={disabled || !editor.can().undo()} onClick={() => focus().undo().run()}>
                  <UndoIcon />
                </ToolButton>
                <ToolButton label={t('lumi.richText.redo', 'Redo')} disabled={disabled || !editor.can().redo()} onClick={() => focus().redo().run()}>
                  <RedoIcon />
                </ToolButton>
                <ToolButton label={t('lumi.richText.clearFormat', 'Clear formatting')} disabled={disabled} onClick={() => focus().unsetAllMarks().clearNodes().run()}>
                  <EraserIcon />
                </ToolButton>
              </div>
              <span className="lumi-rt-sep" aria-hidden="true" />
              <div className="lumi-rt-group">
                <ToolbarSelect
                  label={t('lumi.richText.heading', 'Heading')}
                  disabled={disabled}
                  value={String(currentHeading)}
                  options={[
                    { value: '0', label: t('lumi.richText.paragraph', 'Paragraph') },
                    ...[1, 2, 3, 4, 5, 6].map(l => ({ value: String(l), label: `H${l}` })),
                  ]}
                  onValueChange={(next) => {
                    const level = Number(next)
                    if (level === 0)
                      focus().setParagraph().run()
                    else
                      focus().toggleHeading({ level: level as 1 | 2 | 3 | 4 | 5 | 6 }).run()
                  }}
                />
                {!isMarkdown && (
                  <>
                    <ToolbarSelect
                      label={t('lumi.richText.fontSize', 'Font size')}
                      disabled={disabled}
                      value={currentFontSize || DEFAULT_SELECT_VALUE}
                      options={[
                        { value: DEFAULT_SELECT_VALUE, label: t('lumi.richText.defaultSize', 'Size') },
                        ...(currentFontSize && !FONT_SIZES.includes(currentFontSize) ? [{ value: currentFontSize, label: currentFontSize }] : []),
                        ...FONT_SIZES.map(s => ({ value: s, label: s })),
                      ]}
                      onValueChange={(size) => {
                        if (size === DEFAULT_SELECT_VALUE)
                          focus().unsetFontSize().run()
                        else
                          focus().setFontSize(size).run()
                      }}
                    />
                    {isFull && (
                      <ToolbarSelect
                        label={t('lumi.richText.lineHeight', 'Line height')}
                        disabled={disabled}
                        value={currentLineHeight || DEFAULT_SELECT_VALUE}
                        options={[
                          { value: DEFAULT_SELECT_VALUE, label: t('lumi.richText.lineHeightShort', 'Leading') },
                          ...(currentLineHeight && !LINE_HEIGHTS.includes(currentLineHeight) ? [{ value: currentLineHeight, label: currentLineHeight }] : []),
                          ...LINE_HEIGHTS.map(lh => ({ value: lh, label: lh })),
                        ]}
                        onValueChange={(lh) => {
                          if (lh === DEFAULT_SELECT_VALUE)
                            focus().unsetLineHeight().run()
                          else
                            focus().setLineHeight(lh).run()
                        }}
                      />
                    )}
                  </>
                )}
              </div>
              <span className="lumi-rt-sep" aria-hidden="true" />
            </>
          )}

          <div className="lumi-rt-group">
            <ToolButton label={t('lumi.richText.bold', 'Bold')} active={editor.isActive('bold')} disabled={disabled} onClick={() => focus().toggleBold().run()}>
              <BoldIcon />
            </ToolButton>
            <ToolButton label={t('lumi.richText.italic', 'Italic')} active={editor.isActive('italic')} disabled={disabled} onClick={() => focus().toggleItalic().run()}>
              <ItalicIcon />
            </ToolButton>
            {!isMarkdown && (
              <ToolButton label={t('lumi.richText.underline', 'Underline')} active={editor.isActive('underline')} disabled={disabled} onClick={() => focus().toggleUnderline().run()}>
                <UnderlineIcon />
              </ToolButton>
            )}
            <ToolButton label={t('lumi.richText.strike', 'Strikethrough')} active={editor.isActive('strike')} disabled={disabled} onClick={() => focus().toggleStrike().run()}>
              <StrikeIcon />
            </ToolButton>
            {!isMinimal && (
              <ToolButton label={t('lumi.richText.code', 'Inline code')} active={editor.isActive('code')} disabled={disabled} onClick={() => focus().toggleCode().run()}>
                <CodeInlineIcon />
              </ToolButton>
            )}
            {isFull && !isMarkdown && (
              <>
                <ToolButton label={t('lumi.richText.subscript', 'Subscript')} active={editor.isActive('subscript')} disabled={disabled} onClick={() => focus().toggleSubscript().run()}>
                  <SubscriptIcon />
                </ToolButton>
                <ToolButton label={t('lumi.richText.superscript', 'Superscript')} active={editor.isActive('superscript')} disabled={disabled} onClick={() => focus().toggleSuperscript().run()}>
                  <SuperscriptIcon />
                </ToolButton>
              </>
            )}
            {!isMinimal && !isMarkdown && (
              <>
                <Popover>
                  <RichTextTooltip label={t('lumi.richText.textColor', 'Text color')}>
                    <PopoverTrigger asChild>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        disabled={disabled}
                        aria-label={t('lumi.richText.textColor', 'Text color')}
                        aria-pressed={Boolean(currentTextColor)}
                        className={cn('lumi-rt-tool', Boolean(currentTextColor) && 'is-active')}
                        style={currentTextColor ? { boxShadow: `inset 0 -2px 0 ${currentTextColor}` } : undefined}
                      >
                        <ColorIcon />
                      </Button>
                    </PopoverTrigger>
                  </RichTextTooltip>
                  <PopoverContent className="w-48 p-2" align="start">
                    <div className="lumi-rt-swatches">
                      {TEXT_COLORS.map(color => (
                        <button key={color} type="button" className="lumi-rt-swatch" style={{ backgroundColor: color }} aria-label={color} onClick={() => focus().setColor(color).run()} />
                      ))}
                    </div>
                    <Button type="button" variant="ghost" className="mt-1 w-full justify-center" onClick={() => focus().unsetColor().run()}>
                      {t('lumi.richText.resetColor', 'Reset color')}
                    </Button>
                  </PopoverContent>
                </Popover>

                <Popover>
                  <RichTextTooltip label={t('lumi.richText.highlight', 'Highlight')}>
                    <PopoverTrigger asChild>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        disabled={disabled}
                        aria-label={t('lumi.richText.highlight', 'Highlight')}
                        aria-pressed={editor.isActive('highlight')}
                        className={cn('lumi-rt-tool', editor.isActive('highlight') && 'is-active')}
                        style={currentHighlight ? { boxShadow: `inset 0 -2px 0 ${currentHighlight}` } : undefined}
                      >
                        <HighlightIcon />
                      </Button>
                    </PopoverTrigger>
                  </RichTextTooltip>
                  <PopoverContent className="w-44 p-2" align="start">
                    <div className="lumi-rt-swatches">
                      {HIGHLIGHT_COLORS.map(color => (
                        <button key={color} type="button" className="lumi-rt-swatch" style={{ backgroundColor: color }} aria-label={color} onClick={() => focus().toggleHighlight({ color }).run()} />
                      ))}
                    </div>
                    <Button type="button" variant="ghost" className="mt-1 w-full justify-center" onClick={() => focus().unsetHighlight().run()}>
                      {t('lumi.richText.resetHighlight', 'Clear highlight')}
                    </Button>
                  </PopoverContent>
                </Popover>
              </>
            )}
          </div>

          <span className="lumi-rt-sep" aria-hidden="true" />
          <div className="lumi-rt-group">
            {!isMinimal && !isMarkdown && (
              <Popover open={alignOpen} onOpenChange={setAlignOpen}>
                <RichTextTooltip label={t('lumi.richText.align', 'Alignment')}>
                  <PopoverTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      disabled={disabled}
                      aria-label={t('lumi.richText.align', 'Alignment')}
                      aria-pressed={currentAlign !== 'left'}
                      className={cn('lumi-rt-tool', (currentAlign !== 'left' || alignOpen) && 'is-active')}
                      onMouseDown={e => e.preventDefault()}
                    >
                      {currentAlign === 'center'
                        ? <AlignCenterIcon />
                        : currentAlign === 'right'
                          ? <AlignRightIcon />
                          : currentAlign === 'justify'
                            ? <AlignJustifyIcon />
                            : <AlignLeftIcon />}
                    </Button>
                  </PopoverTrigger>
                </RichTextTooltip>
                <PopoverContent className="w-36 p-1" align="start" onOpenAutoFocus={e => e.preventDefault()}>
                  {([
                    ['left', t('lumi.richText.alignLeft', 'Align left'), AlignLeftIcon],
                    ['center', t('lumi.richText.alignCenter', 'Align center'), AlignCenterIcon],
                    ['right', t('lumi.richText.alignRight', 'Align right'), AlignRightIcon],
                    ['justify', t('lumi.richText.alignJustify', 'Justify'), AlignJustifyIcon],
                  ] as const).map(([val, label, Icon]) => (
                    <button
                      key={val}
                      type="button"
                      className={cn('lumi-rt-menu-opt', currentAlign === val && 'is-active')}
                      onMouseDown={e => e.preventDefault()}
                      onClick={() => {
                        focus().setTextAlign(val).run()
                        setAlignOpen(false)
                      }}
                    >
                      <Icon className="size-3.5" />
                      <span>{label}</span>
                    </button>
                  ))}
                </PopoverContent>
              </Popover>
            )}
            <ToolButton label={t('lumi.richText.bullet', 'Bullet list')} active={editor.isActive('bulletList')} disabled={disabled} onClick={() => focus().toggleBulletList().run()}>
              <ListIcon />
            </ToolButton>
            <ToolButton label={t('lumi.richText.ordered', 'Ordered list')} active={editor.isActive('orderedList')} disabled={disabled} onClick={() => focus().toggleOrderedList().run()}>
              <OrderedListIcon />
            </ToolButton>
            {!isMinimal && (
              <>
                <ToolButton label={t('lumi.richText.taskList', 'Task list')} active={editor.isActive('taskList')} disabled={disabled} onClick={() => focus().toggleTaskList().run()}>
                  <TaskListIcon />
                </ToolButton>
                <ToolButton label={t('lumi.richText.blockquote', 'Blockquote')} active={editor.isActive('blockquote')} disabled={disabled} onClick={() => focus().toggleBlockquote().run()}>
                  <QuoteIcon />
                </ToolButton>
                <ToolButton label={t('lumi.richText.codeBlock', 'Code block')} active={editor.isActive('codeBlock')} disabled={disabled} onClick={() => focus().toggleCodeBlock().run()}>
                  <CodeBlockIcon />
                </ToolButton>
                <ToolButton label={t('lumi.richText.horizontalRule', 'Divider')} disabled={disabled} onClick={() => focus().setHorizontalRule().run()}>
                  <span className="text-xs leading-none">—</span>
                </ToolButton>
              </>
            )}
          </div>

          <span className="lumi-rt-sep" aria-hidden="true" />
          <div className="lumi-rt-group">
            <Popover open={linkOpen} onOpenChange={openLinkPopover}>
              <RichTextTooltip label={t('lumi.richText.link', 'Link')}>
                <PopoverTrigger asChild>
                  <Button type="button" variant="ghost" size="icon-sm" disabled={disabled} aria-label={t('lumi.richText.link', 'Link')} aria-pressed={editor.isActive('link')} className={cn('lumi-rt-tool', editor.isActive('link') && 'is-active')}>
                    <LinkIcon />
                  </Button>
                </PopoverTrigger>
              </RichTextTooltip>
              <PopoverContent className="w-72 p-3" align="start">
                <div className="flex flex-col gap-2">
                  <Input
                    type="url"
                    placeholder="https://example.com"
                    value={linkUrl}
                    onChange={e => setLinkUrl(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), applyLink())}
                  />
                  <div className="flex items-center justify-end gap-1.5">
                    {editor.isActive('link') && (
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => {
                          focus().unsetLink().run()
                          setLinkOpen(false)
                        }}
                      >
                        {t('lumi.richText.unlink', 'Unlink')}
                      </Button>
                    )}
                    <Button type="button" variant="default" onClick={applyLink}>
                      {t('lumi.common.confirm', 'Confirm')}
                    </Button>
                  </div>
                </div>
              </PopoverContent>
            </Popover>

            {!isMinimal && (
              <>
                <Popover
                  open={mediaKind === 'image'}
                  onOpenChange={(open) => {
                    if (open)
                      setImageTab('upload')
                    openMediaPopover(open ? 'image' : null)
                  }}
                >
                  <RichTextTooltip label={t('lumi.richText.image', 'Insert image')}>
                    <span className="inline-flex">
                      <PopoverTrigger asChild>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          disabled={disabled}
                          aria-label={t('lumi.richText.image', 'Insert image')}
                          className="lumi-rt-tool"
                          onMouseDown={e => e.preventDefault()}
                        >
                          <ImageIcon />
                        </Button>
                      </PopoverTrigger>
                    </span>
                  </RichTextTooltip>
                  <PopoverContent className={onAiImage ? 'w-[336px] p-3' : 'w-72 p-3'} align="start" onOpenAutoFocus={e => e.preventDefault()}>
                    {onAiImage && (
                      <Tabs value={imageTab} onValueChange={v => setImageTab(v as 'upload' | 'ai')} className="mb-2.5">
                        <TabsList className="w-full">
                          <TabsTrigger value="upload">
                            {t('lumi.richText.aiUploadTab', 'Upload / URL')}
                          </TabsTrigger>
                          <TabsTrigger value="ai">
                            <SparklesIcon className="size-3.5" />
                            <span>{t('lumi.richText.aiImageTab', 'AI generate')}</span>
                          </TabsTrigger>
                        </TabsList>
                      </Tabs>
                    )}
                    {imageTab === 'ai' && onAiImage
                      ? (
                          <RichTextAiImageTab
                            onAiImage={onAiImage}
                            onClose={() => openMediaPopover(null)}
                            onInsert={(result) => {
                              insertMedia('image', result)
                              openMediaPopover(null)
                            }}
                          />
                        )
                      : (
                          <div className="flex flex-col gap-2">
                            <Input
                              ref={imageUrlInputRef}
                              type="url"
                              placeholder={t('lumi.richText.imageUrlPlaceholder', 'https://... image URL')}
                              value={mediaUrl}
                              onChange={e => setMediaUrl(e.target.value)}
                              onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), insertMedia('image', { url: mediaUrl }), openMediaPopover(null))}
                            />
                            <div className="flex flex-wrap items-center justify-between gap-1.5">
                              <div className="flex items-center gap-1.5">
                                {onUpload && (
                                  <Button type="button" variant="outline" disabled={uploading} onClick={() => fileInputRef.current?.click()}>
                                    {uploading ? t('lumi.richText.uploading', 'Uploading...') : t('lumi.richText.upload', 'Upload')}
                                  </Button>
                                )}
                                {onPickMedia && (
                                  <Button type="button" variant="outline" onClick={() => void handlePickMedia('image')}>
                                    {t('lumi.richText.mediaLibrary', 'Library')}
                                  </Button>
                                )}
                              </div>
                              <Button
                                type="button"
                                variant="default"
                                disabled={!mediaUrl.trim()}
                                onClick={() => {
                                  insertMedia('image', { url: mediaUrl })
                                  openMediaPopover(null)
                                }}
                              >
                                {t('lumi.richText.insert', 'Insert')}
                              </Button>
                            </div>
                          </div>
                        )}
                  </PopoverContent>
                </Popover>

                <Popover open={tableOpen} onOpenChange={setTableOpen}>
                  <RichTextTooltip label={t('lumi.richText.table', 'Insert table')}>
                    <PopoverTrigger asChild>
                      <Button type="button" variant="ghost" size="icon-sm" disabled={disabled} aria-label={t('lumi.richText.table', 'Insert table')} aria-pressed={editor.isActive('table')} className={cn('lumi-rt-tool', editor.isActive('table') && 'is-active')}>
                        <TableIcon />
                      </Button>
                    </PopoverTrigger>
                  </RichTextTooltip>
                  <PopoverContent className="w-auto p-2.5" align="start">
                    <div className="mb-1.5 text-xs text-muted-foreground">
                      {t('lumi.richText.tableDimensions', '{rows} × {cols} table', { rows: tableHover[0], cols: tableHover[1] })}
                    </div>
                    <div className="lumi-rt-table-grid" onMouseLeave={() => setTableHover([3, 3])}>
                      {Array.from({ length: 6 }, (_, r) =>
                        Array.from({ length: 6 }, (_, c) => {
                          const active = r < tableHover[0] && c < tableHover[1]
                          return (
                            <button
                              key={`${r}-${c}`}
                              type="button"
                              aria-label={`${r + 1}x${c + 1}`}
                              className={cn('lumi-rt-table-cell-pick', active && 'is-active')}
                              onMouseEnter={() => setTableHover([r + 1, c + 1])}
                              onClick={() => {
                                focus().insertTable({ rows: r + 1, cols: c + 1, withHeaderRow: true }).run()
                                setTableOpen(false)
                              }}
                            />
                          )
                        }))}
                    </div>
                  </PopoverContent>
                </Popover>

                {isFull && (
                  <Popover open={insertMoreOpen} onOpenChange={handleInsertMoreOpenChange}>
                    <RichTextTooltip label={t('lumi.richText.insertMore', 'Insert more')}>
                      <PopoverTrigger asChild>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          disabled={disabled || importingWord}
                          aria-label={t('lumi.richText.insertMore', 'Insert more')}
                          aria-pressed={insertMoreOpen || editor.isActive('lumiInlineMath') || editor.isActive('lumiBlockMath')}
                          className={cn('lumi-rt-tool', (insertMoreOpen || editor.isActive('lumiInlineMath') || editor.isActive('lumiBlockMath')) && 'is-active')}
                          onMouseDown={e => e.preventDefault()}
                        >
                          <PlusIcon />
                        </Button>
                      </PopoverTrigger>
                    </RichTextTooltip>
                    <PopoverContent className={insertPanel === 'menu' ? 'w-44 p-1' : insertPanel === 'math' ? 'w-80 p-3' : 'w-72 p-3'} align="end" onOpenAutoFocus={e => e.preventDefault()}>
                      {insertPanel === 'menu' && (
                        <div className="flex flex-col gap-0.5">
                          {!isMarkdown && (
                            <>
                              <button
                                type="button"
                                className="lumi-rt-menu-opt"
                                onMouseDown={e => e.preventDefault()}
                                onClick={() => {
                                  setMediaKind('video')
                                  setMediaUrl('')
                                  setMediaName('')
                                  setInsertPanel('video')
                                }}
                              >
                                <VideoIcon className="size-3.5" />
                                <span>{t('lumi.richText.video', 'Insert video')}</span>
                              </button>
                              <button
                                type="button"
                                className="lumi-rt-menu-opt"
                                onMouseDown={e => e.preventDefault()}
                                onClick={() => {
                                  setMediaKind('file')
                                  setMediaUrl('')
                                  setMediaName('')
                                  setInsertPanel('file')
                                }}
                              >
                                <AttachIcon className="size-3.5" />
                                <span>{t('lumi.richText.attachment', 'Insert attachment')}</span>
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            className="lumi-rt-menu-opt"
                            onMouseDown={e => e.preventDefault()}
                            onClick={() => setInsertPanel('math')}
                          >
                            <MathIcon className="size-3.5" />
                            <span>{t('lumi.richText.math', 'Formula')}</span>
                          </button>
                          <button
                            type="button"
                            className="lumi-rt-menu-opt"
                            disabled={importingWord}
                            onMouseDown={e => e.preventDefault()}
                            onClick={() => {
                              setInsertMoreOpen(false)
                              docxInputRef.current?.click()
                            }}
                          >
                            <ImportWordIcon className="size-3.5" />
                            <span>{importingWord ? t('lumi.richText.importingWord', 'Importing Word...') : t('lumi.richText.importWord', 'Import Word (.docx)')}</span>
                          </button>
                        </div>
                      )}

                      {insertPanel === 'video' && (
                        <div className="flex flex-col gap-2">
                          <button type="button" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground" onClick={() => setInsertPanel('menu')}>
                            <BackIcon className="size-3.5" />
                            <span>{t('lumi.richText.video', 'Insert video')}</span>
                          </button>
                          <Input
                            type="url"
                            placeholder={t('lumi.richText.videoUrlPlaceholder', 'https://... video URL')}
                            value={mediaUrl}
                            onChange={e => setMediaUrl(e.target.value)}
                            onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), insertMedia('video', { url: mediaUrl }), openMediaPopover(null))}
                          />
                          <div className="flex items-center justify-between gap-1.5">
                            {onUpload
                              ? (
                                  <Button type="button" variant="outline" disabled={uploading} onClick={() => fileInputRef.current?.click()}>
                                    {uploading ? t('lumi.richText.uploading', 'Uploading...') : t('lumi.richText.upload', 'Upload')}
                                  </Button>
                                )
                              : <span />}
                            <Button
                              type="button"
                              variant="default"
                              disabled={!mediaUrl.trim()}
                              onClick={() => {
                                insertMedia('video', { url: mediaUrl })
                                openMediaPopover(null)
                              }}
                            >
                              {t('lumi.richText.insert', 'Insert')}
                            </Button>
                          </div>
                        </div>
                      )}

                      {insertPanel === 'file' && (
                        <div className="flex flex-col gap-2">
                          <button type="button" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground" onClick={() => setInsertPanel('menu')}>
                            <BackIcon className="size-3.5" />
                            <span>{t('lumi.richText.attachment', 'Insert attachment')}</span>
                          </button>
                          <Input
                            type="url"
                            placeholder={t('lumi.richText.fileUrlPlaceholder', 'https://... file URL')}
                            value={mediaUrl}
                            onChange={e => setMediaUrl(e.target.value)}
                            onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), insertMedia('file', { url: mediaUrl, name: mediaName.trim() || undefined }), openMediaPopover(null))}
                          />
                          <Input
                            type="text"
                            placeholder={t('lumi.richText.fileNamePlaceholder', 'File name (optional)')}
                            value={mediaName}
                            onChange={e => setMediaName(e.target.value)}
                            onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), insertMedia('file', { url: mediaUrl, name: mediaName.trim() || undefined }), openMediaPopover(null))}
                          />
                          <div className="flex items-center justify-between gap-1.5">
                            {onUpload
                              ? (
                                  <Button type="button" variant="outline" disabled={uploading} onClick={() => fileInputRef.current?.click()}>
                                    {uploading ? t('lumi.richText.uploading', 'Uploading...') : t('lumi.richText.upload', 'Upload')}
                                  </Button>
                                )
                              : <span />}
                            <Button
                              type="button"
                              variant="default"
                              disabled={!mediaUrl.trim()}
                              onClick={() => {
                                insertMedia('file', { url: mediaUrl, name: mediaName.trim() || undefined })
                                openMediaPopover(null)
                              }}
                            >
                              {t('lumi.richText.insert', 'Insert')}
                            </Button>
                          </div>
                        </div>
                      )}

                      {insertPanel === 'math' && (
                        <div className="flex flex-col gap-2">
                          <button type="button" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground" onClick={() => setInsertPanel('menu')}>
                            <BackIcon className="size-3.5" />
                            <span>{t('lumi.richText.math', 'Formula')}</span>
                          </button>
                          <div className="flex items-center gap-1">
                            <Button type="button" variant={mathMode === 'inline' ? 'secondary' : 'ghost'} onClick={() => setMathMode('inline')}>
                              {t('lumi.richText.mathInline', 'Inline')}
                            </Button>
                            <Button type="button" variant={mathMode === 'block' ? 'secondary' : 'ghost'} onClick={() => setMathMode('block')}>
                              {t('lumi.richText.mathBlock', 'Block')}
                            </Button>
                          </div>
                          <div className="flex flex-wrap items-center gap-1">
                            {MATH_TEMPLATES.map(tpl => (
                              <button
                                key={tpl}
                                type="button"
                                className="rounded border border-border px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground hover:bg-accent hover:text-foreground"
                                onClick={() => setMathLatex(prev => (prev ? `${prev} ${tpl}` : tpl))}
                              >
                                {tpl}
                              </button>
                            ))}
                          </div>
                          <Textarea
                            rows={mathMode === 'block' ? 3 : 2}
                            className="min-h-14 font-mono text-xs"
                            placeholder={t('lumi.richText.mathPlaceholder', 'LaTeX, e.g. E = mc^2')}
                            value={mathLatex}
                            onChange={e => setMathLatex(e.target.value)}
                            onKeyDown={(e) => {
                              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                                e.preventDefault()
                                insertMath()
                              }
                              else if (mathMode === 'inline' && e.key === 'Enter' && !e.shiftKey) {
                                e.preventDefault()
                                insertMath()
                              }
                            }}
                          />
                          {mathLatex.trim() && (
                            <div className="lumi-rt-math-preview">
                              {mathPreview
                                ? <span dangerouslySetInnerHTML={{ __html: mathPreview }} />
                                : <code className="text-xs">{mathLatex}</code>}
                            </div>
                          )}
                          <div className="flex justify-end">
                            <Button type="button" variant="default" disabled={!mathLatex.trim()} onClick={insertMath}>
                              {t('lumi.richText.insert', 'Insert')}
                            </Button>
                          </div>
                        </div>
                      )}
                    </PopoverContent>
                  </Popover>
                )}
              </>
            )}
          </div>

          {(Boolean(onAiComplete) || allowSource || allowFullscreen) && (
            <>
              <span className="lumi-rt-sep" aria-hidden="true" />
              <div className="lumi-rt-group">
                {onAiComplete && (
                  <Popover open={aiOpen} onOpenChange={handleAiOpenChange}>
                    <RichTextTooltip label={t('lumi.richText.aiAssistant', 'AI assistant')}>
                      <span className="inline-flex">
                        <PopoverTrigger asChild>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            disabled={disabled}
                            aria-label={t('lumi.richText.aiAssistant', 'AI assistant')}
                            aria-pressed={aiOpen}
                            className={cn('lumi-rt-tool', aiOpen && 'is-active')}
                            onMouseDown={e => e.preventDefault()}
                          >
                            <SparklesIcon className="text-primary" />
                          </Button>
                        </PopoverTrigger>
                      </span>
                    </RichTextTooltip>
                    <PopoverContent className="w-auto overflow-hidden p-0" align="end" onOpenAutoFocus={e => e.preventDefault()}>
                      <RichTextAiPopoverBody
                        editor={editor}
                        format={format}
                        selection={aiSelection}
                        customCommands={aiCommands}
                        onAiComplete={onAiComplete}
                        onClose={() => setAiOpen(false)}
                      />
                    </PopoverContent>
                  </Popover>
                )}
                {allowSource && (
                  <ToolButton label={isMarkdown ? t('lumi.richText.markdownSource', 'Markdown source') : t('lumi.richText.source', 'HTML source')} active={sourceMode} disabled={locked} onClick={onToggleSource}>
                    <span className="font-mono text-[11px] leading-none">{'<>'}</span>
                  </ToolButton>
                )}
                {allowFullscreen && (
                  <ToolButton label={fullscreen ? t('lumi.richText.exitFullscreen', 'Exit fullscreen') : t('lumi.richText.fullscreen', 'Fullscreen')} active={fullscreen} onClick={onToggleFullscreen}>
                    <FullScreenIcon />
                  </ToolButton>
                )}
              </div>
            </>
          )}

          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            accept={mediaKind === 'image' ? 'image/*' : mediaKind === 'video' ? 'video/*' : undefined}
            onChange={e => void handleFileChange(e)}
          />
          <input
            ref={docxInputRef}
            type="file"
            className="hidden"
            accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            onChange={e => void handleDocxChange(e)}
          />
        </div>
      </TooltipPrimitive.Provider>
    </div>
  )
}
