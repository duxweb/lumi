import type { Editor } from '@tiptap/react'
import type { ReactElement } from 'react'
import type { RichTextMediaKind, RichTextUploadResult } from '../../catalog/props.js'
import {
  ArrowTurnForwardIcon as RedoData,
  Attachment01Icon as AttachData,
  CheckListIcon as TaskListData,
  CodeIcon as CodeData,
  CodeSquareIcon as CodeBlockData,
  ColorsIcon as ColorData,
  Eraser01Icon as EraserData,
  FullScreenIcon as FullScreenData,
  HighlighterIcon as HighlightData,
  LeftToRightBlockQuoteIcon as QuoteData,
  LeftToRightListNumberIcon as OrderedListData,
  StrikethroughIcon as StrikeData,
  SubscriptIcon as SubscriptData,
  SuperscriptIcon as SuperscriptData,
  Table01Icon as TableData,
  TextAlignCenterIcon as AlignCenterData,
  TextAlignJustifyCenterIcon as AlignJustifyData,
  TextAlignLeftIcon as AlignLeftData,
  TextAlignRightIcon as AlignRightData,
  UnderlineIcon as UnderlineData,
  Video01Icon as VideoData,
} from '@hugeicons/core-free-icons'
import { useRef, useState } from 'react'
import {
  BoldIcon,
  createOutlineIcon,
  ImageIcon,
  ItalicIcon,
  LinkIcon,
  ListIcon,
  UndoIcon,
} from '../../icons.js'
import { Button } from '../../internal/shadcn/button.js'
import { Popover, PopoverContent, PopoverTrigger } from '../../internal/shadcn/popover.js'
import { cn } from '../../internal/utils.js'
import { useUiText } from '../text.js'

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
const HighlightIcon = createOutlineIcon(HighlightData, 'highlight')
const SubscriptIcon = createOutlineIcon(SubscriptData, 'subscript')
const SuperscriptIcon = createOutlineIcon(SuperscriptData, 'superscript')
const TableIcon = createOutlineIcon(TableData, 'table')
const VideoIcon = createOutlineIcon(VideoData, 'video')
const AttachIcon = createOutlineIcon(AttachData, 'attachment')
const FullScreenIcon = createOutlineIcon(FullScreenData, 'fullscreen')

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
const HAS_DOM_RECTS = typeof Range !== 'undefined' && typeof Range.prototype.getClientRects === 'function'

export interface RichTextToolbarProps {
  editor: Editor
  preset: 'minimal' | 'standard' | 'full'
  locked: boolean
  sourceMode: boolean
  allowSource: boolean
  fullscreen: boolean
  allowFullscreen: boolean
  onToggleSource: () => void
  onToggleFullscreen: () => void
  onUpload?: ((file: File, kind: RichTextMediaKind) => Promise<RichTextUploadResult>) | undefined
  onPickMedia?: ((kind: RichTextMediaKind) => Promise<RichTextUploadResult | null>) | undefined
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
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      disabled={disabled}
      aria-label={label}
      aria-pressed={active}
      title={label}
      className={cn('lumi-rt-tool', active && 'is-active')}
      onMouseDown={e => e.preventDefault()}
      onClick={onClick}
    >
      {children}
    </Button>
  )
}

export function RichTextToolbar({
  editor,
  preset,
  locked,
  sourceMode,
  allowSource,
  fullscreen,
  allowFullscreen,
  onToggleSource,
  onToggleFullscreen,
  onUpload,
  onPickMedia,
}: RichTextToolbarProps): ReactElement {
  const { t } = useUiText()
  const [linkOpen, setLinkOpen] = useState(false)
  const [linkUrl, setLinkUrl] = useState('')
  const [mediaKind, setMediaKind] = useState<RichTextMediaKind | null>(null)
  const [mediaUrl, setMediaUrl] = useState('')
  const [mediaName, setMediaName] = useState('')
  const [uploading, setUploading] = useState(false)
  const [tableOpen, setTableOpen] = useState(false)
  const [tableHover, setTableHover] = useState<[number, number]>([3, 3])
  const fileInputRef = useRef<HTMLInputElement>(null)

  const disabled = locked || sourceMode
  const isFull = preset === 'full'
  const isMinimal = preset === 'minimal'
  const focus = () => editor.chain().focus(undefined, { scrollIntoView: HAS_DOM_RECTS })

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
      const safeHref = /^(?:https?:|mailto:|tel:|\/|#)/i.test(trimmed) ? trimmed : `https://${trimmed}`
      focus().extendMarkRange('link').setLink({ href: safeHref }).run()
    }
    setLinkOpen(false)
  }

  const insertMedia = (kind: RichTextMediaKind, item: RichTextUploadResult): void => {
    const url = item.url.trim()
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
      setMediaKind(null)
      setMediaUrl('')
      setMediaName('')
    }
    finally {
      setUploading(false)
    }
  }

  const handlePickMedia = async (kind: RichTextMediaKind): Promise<void> => {
    if (!onPickMedia)
      return
    const picked = await onPickMedia(kind)
    if (picked) {
      insertMedia(kind, picked)
      setMediaKind(null)
    }
  }

  const currentHeading = [1, 2, 3, 4, 5, 6].find(level => editor.isActive('heading', { level })) ?? 0
  const currentFontSize = String(editor.getAttributes('textStyle').fontSize ?? '')
  const currentLineHeight = String(editor.getAttributes('textStyle').lineHeight ?? '')

  return (
    <div className="lumi-rt-chrome">
      <div className="lumi-rt-toolbar" role="toolbar" aria-label={t('lumi.richText.formatting', '{name} formatting', { name: t('lumi.richText.name', 'Rich text') })}>
        {!isMinimal && (
          <>
            <ToolButton label={t('lumi.richText.undo', 'Undo')} disabled={disabled || !editor.can().undo()} onClick={() => focus().undo().run()}>
              <UndoIcon />
            </ToolButton>
            <ToolButton label={t('lumi.richText.redo', 'Redo')} disabled={disabled || !editor.can().redo()} onClick={() => focus().redo().run()}>
              <RedoIcon />
            </ToolButton>
            <ToolButton label={t('lumi.richText.clearFormat', 'Clear formatting')} disabled={disabled} onClick={() => focus().unsetAllMarks().clearNodes().run()}>
              <EraserIcon />
            </ToolButton>
            <span className="lumi-rt-sep" aria-hidden="true" />
            <select
              className="lumi-rt-select"
              aria-label={t('lumi.richText.heading', 'Heading')}
              disabled={disabled}
              value={String(currentHeading)}
              onChange={(e) => {
                const level = Number(e.target.value)
                if (level === 0)
                  focus().setParagraph().run()
                else
                  focus().toggleHeading({ level: level as 1 | 2 | 3 | 4 | 5 | 6 }).run()
              }}
            >
              <option value="0">{t('lumi.richText.paragraph', 'Paragraph')}</option>
              {[1, 2, 3, 4, 5, 6].map(l => <option key={l} value={String(l)}>{`H${l}`}</option>)}
            </select>
            <select
              className="lumi-rt-select lumi-rt-select--narrow"
              aria-label={t('lumi.richText.fontSize', 'Font size')}
              disabled={disabled}
              value={currentFontSize}
              onChange={(e) => {
                const size = e.target.value
                if (!size)
                  focus().unsetFontSize().run()
                else
                  focus().setFontSize(size).run()
              }}
            >
              <option value="">{t('lumi.richText.defaultSize', 'Size')}</option>
              {FONT_SIZES.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
            {isFull && (
              <select
                className="lumi-rt-select lumi-rt-select--narrow"
                aria-label={t('lumi.richText.lineHeight', 'Line height')}
                disabled={disabled}
                value={currentLineHeight}
                onChange={(e) => {
                  const lh = e.target.value
                  if (!lh)
                    focus().unsetLineHeight().run()
                  else
                    focus().setLineHeight(lh).run()
                }}
              >
                <option value="">{t('lumi.richText.lineHeightShort', 'Leading')}</option>
                {LINE_HEIGHTS.map(lh => <option key={lh} value={lh}>{lh}</option>)}
              </select>
            )}
            <span className="lumi-rt-sep" aria-hidden="true" />
          </>
        )}

        <ToolButton label={t('lumi.richText.bold', 'Bold')} active={editor.isActive('bold')} disabled={disabled} onClick={() => focus().toggleBold().run()}>
          <BoldIcon />
        </ToolButton>
        <ToolButton label={t('lumi.richText.italic', 'Italic')} active={editor.isActive('italic')} disabled={disabled} onClick={() => focus().toggleItalic().run()}>
          <ItalicIcon />
        </ToolButton>
        <ToolButton label={t('lumi.richText.underline', 'Underline')} active={editor.isActive('underline')} disabled={disabled} onClick={() => focus().toggleUnderline().run()}>
          <UnderlineIcon />
        </ToolButton>
        <ToolButton label={t('lumi.richText.strike', 'Strikethrough')} active={editor.isActive('strike')} disabled={disabled} onClick={() => focus().toggleStrike().run()}>
          <StrikeIcon />
        </ToolButton>
        {!isMinimal && (
          <ToolButton label={t('lumi.richText.code', 'Inline code')} active={editor.isActive('code')} disabled={disabled} onClick={() => focus().toggleCode().run()}>
            <CodeInlineIcon />
          </ToolButton>
        )}
        {isFull && (
          <>
            <ToolButton label={t('lumi.richText.subscript', 'Subscript')} active={editor.isActive('subscript')} disabled={disabled} onClick={() => focus().toggleSubscript().run()}>
              <SubscriptIcon />
            </ToolButton>
            <ToolButton label={t('lumi.richText.superscript', 'Superscript')} active={editor.isActive('superscript')} disabled={disabled} onClick={() => focus().toggleSuperscript().run()}>
              <SuperscriptIcon />
            </ToolButton>
          </>
        )}

        {!isMinimal && (
          <>
            <Popover>
              <PopoverTrigger asChild>
                <Button type="button" variant="ghost" size="icon-sm" disabled={disabled} aria-label={t('lumi.richText.textColor', 'Text color')} title={t('lumi.richText.textColor', 'Text color')} className="lumi-rt-tool">
                  <ColorIcon />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-48 p-2" align="start">
                <div className="lumi-rt-swatches">
                  {TEXT_COLORS.map(color => (
                    <button key={color} type="button" className="lumi-rt-swatch" style={{ backgroundColor: color }} aria-label={color} onClick={() => focus().setColor(color).run()} />
                  ))}
                </div>
                <Button type="button" variant="ghost" size="sm" className="mt-1 w-full justify-center text-xs" onClick={() => focus().unsetColor().run()}>
                  {t('lumi.richText.resetColor', 'Reset color')}
                </Button>
              </PopoverContent>
            </Popover>

            <Popover>
              <PopoverTrigger asChild>
                <Button type="button" variant="ghost" size="icon-sm" disabled={disabled} aria-label={t('lumi.richText.highlight', 'Highlight')} title={t('lumi.richText.highlight', 'Highlight')} className={cn('lumi-rt-tool', editor.isActive('highlight') && 'is-active')}>
                  <HighlightIcon />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-44 p-2" align="start">
                <div className="lumi-rt-swatches">
                  {HIGHLIGHT_COLORS.map(color => (
                    <button key={color} type="button" className="lumi-rt-swatch" style={{ backgroundColor: color }} aria-label={color} onClick={() => focus().toggleHighlight({ color }).run()} />
                  ))}
                </div>
                <Button type="button" variant="ghost" size="sm" className="mt-1 w-full justify-center text-xs" onClick={() => focus().unsetHighlight().run()}>
                  {t('lumi.richText.resetHighlight', 'Clear highlight')}
                </Button>
              </PopoverContent>
            </Popover>

            <span className="lumi-rt-sep" aria-hidden="true" />
            <ToolButton label={t('lumi.richText.alignLeft', 'Align left')} active={editor.isActive({ textAlign: 'left' })} disabled={disabled} onClick={() => focus().setTextAlign('left').run()}>
              <AlignLeftIcon />
            </ToolButton>
            <ToolButton label={t('lumi.richText.alignCenter', 'Align center')} active={editor.isActive({ textAlign: 'center' })} disabled={disabled} onClick={() => focus().setTextAlign('center').run()}>
              <AlignCenterIcon />
            </ToolButton>
            <ToolButton label={t('lumi.richText.alignRight', 'Align right')} active={editor.isActive({ textAlign: 'right' })} disabled={disabled} onClick={() => focus().setTextAlign('right').run()}>
              <AlignRightIcon />
            </ToolButton>
            <ToolButton label={t('lumi.richText.alignJustify', 'Justify')} active={editor.isActive({ textAlign: 'justify' })} disabled={disabled} onClick={() => focus().setTextAlign('justify').run()}>
              <AlignJustifyIcon />
            </ToolButton>
          </>
        )}

        <span className="lumi-rt-sep" aria-hidden="true" />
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

        <span className="lumi-rt-sep" aria-hidden="true" />
        <Popover open={linkOpen} onOpenChange={openLinkPopover}>
          <PopoverTrigger asChild>
            <Button type="button" variant="ghost" size="icon-sm" disabled={disabled} aria-label={t('lumi.richText.link', 'Link')} title={t('lumi.richText.link', 'Link')} className={cn('lumi-rt-tool', editor.isActive('link') && 'is-active')}>
              <LinkIcon />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-72 p-3" align="start">
            <div className="flex flex-col gap-2">
              <input
                type="url"
                className="lumi-rt-popover-input"
                placeholder="https://example.com"
                value={linkUrl}
                onChange={e => setLinkUrl(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), applyLink())}
              />
              <div className="flex items-center justify-end gap-1.5">
                {editor.isActive('link') && (
                  <Button type="button" variant="ghost" size="sm" onClick={() => { focus().unsetLink().run(); setLinkOpen(false) }}>
                    {t('lumi.richText.unlink', 'Unlink')}
                  </Button>
                )}
                <Button type="button" variant="default" size="sm" onClick={applyLink}>
                  {t('lumi.common.confirm', 'Confirm')}
                </Button>
              </div>
            </div>
          </PopoverContent>
        </Popover>

        {!isMinimal && (
          <>
            <Popover open={mediaKind === 'image'} onOpenChange={open => setMediaKind(open ? 'image' : null)}>
              <PopoverTrigger asChild>
                <Button type="button" variant="ghost" size="icon-sm" disabled={disabled} aria-label={t('lumi.richText.image', 'Insert image')} title={t('lumi.richText.image', 'Insert image')} className="lumi-rt-tool">
                  <ImageIcon />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-72 p-3" align="start">
                <div className="flex flex-col gap-2">
                  <input
                    type="url"
                    className="lumi-rt-popover-input"
                    placeholder={t('lumi.richText.imageUrlPlaceholder', 'https://... image URL')}
                    value={mediaUrl}
                    onChange={e => setMediaUrl(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), insertMedia('image', { url: mediaUrl }), setMediaUrl(''), setMediaKind(null))}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5">
                      {onUpload && (
                        <Button type="button" variant="outline" size="sm" disabled={uploading} onClick={() => fileInputRef.current?.click()}>
                          {uploading ? t('lumi.richText.uploading', 'Uploading...') : t('lumi.richText.upload', 'Upload')}
                        </Button>
                      )}
                      {onPickMedia && (
                        <Button type="button" variant="outline" size="sm" onClick={() => void handlePickMedia('image')}>
                          {t('lumi.richText.mediaLibrary', 'Library')}
                        </Button>
                      )}
                    </div>
                    <Button type="button" variant="default" size="sm" disabled={!mediaUrl.trim()} onClick={() => { insertMedia('image', { url: mediaUrl }); setMediaUrl(''); setMediaKind(null) }}>
                      {t('lumi.richText.insert', 'Insert')}
                    </Button>
                  </div>
                </div>
              </PopoverContent>
            </Popover>

            {isFull && (
              <>
                <Popover open={mediaKind === 'video'} onOpenChange={open => setMediaKind(open ? 'video' : null)}>
                  <PopoverTrigger asChild>
                    <Button type="button" variant="ghost" size="icon-sm" disabled={disabled} aria-label={t('lumi.richText.video', 'Insert video')} title={t('lumi.richText.video', 'Insert video')} className="lumi-rt-tool">
                      <VideoIcon />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-72 p-3" align="start">
                    <div className="flex flex-col gap-2">
                      <input
                        type="url"
                        className="lumi-rt-popover-input"
                        placeholder={t('lumi.richText.videoUrlPlaceholder', 'https://... video URL')}
                        value={mediaUrl}
                        onChange={e => setMediaUrl(e.target.value)}
                      />
                      <div className="flex items-center justify-between gap-1.5">
                        {onUpload
                          ? (
                              <Button type="button" variant="outline" size="sm" disabled={uploading} onClick={() => fileInputRef.current?.click()}>
                                {uploading ? t('lumi.richText.uploading', 'Uploading...') : t('lumi.richText.upload', 'Upload')}
                              </Button>
                            )
                          : <span />}
                        <Button type="button" variant="default" size="sm" disabled={!mediaUrl.trim()} onClick={() => { insertMedia('video', { url: mediaUrl }); setMediaUrl(''); setMediaKind(null) }}>
                          {t('lumi.richText.insert', 'Insert')}
                        </Button>
                      </div>
                    </div>
                  </PopoverContent>
                </Popover>

                <Popover open={mediaKind === 'file'} onOpenChange={open => setMediaKind(open ? 'file' : null)}>
                  <PopoverTrigger asChild>
                    <Button type="button" variant="ghost" size="icon-sm" disabled={disabled} aria-label={t('lumi.richText.attachment', 'Insert attachment')} title={t('lumi.richText.attachment', 'Insert attachment')} className="lumi-rt-tool">
                      <AttachIcon />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-72 p-3" align="start">
                    <div className="flex flex-col gap-2">
                      <input
                        type="url"
                        className="lumi-rt-popover-input"
                        placeholder={t('lumi.richText.fileUrlPlaceholder', 'https://... file URL')}
                        value={mediaUrl}
                        onChange={e => setMediaUrl(e.target.value)}
                      />
                      <input
                        type="text"
                        className="lumi-rt-popover-input"
                        placeholder={t('lumi.richText.fileNamePlaceholder', 'File name (optional)')}
                        value={mediaName}
                        onChange={e => setMediaName(e.target.value)}
                      />
                      <div className="flex items-center justify-between gap-1.5">
                        {onUpload
                          ? (
                              <Button type="button" variant="outline" size="sm" disabled={uploading} onClick={() => fileInputRef.current?.click()}>
                                {uploading ? t('lumi.richText.uploading', 'Uploading...') : t('lumi.richText.upload', 'Upload')}
                              </Button>
                            )
                          : <span />}
                        <Button type="button" variant="default" size="sm" disabled={!mediaUrl.trim()} onClick={() => { insertMedia('file', { url: mediaUrl, name: mediaName.trim() || undefined }); setMediaUrl(''); setMediaName(''); setMediaKind(null) }}>
                          {t('lumi.richText.insert', 'Insert')}
                        </Button>
                      </div>
                    </div>
                  </PopoverContent>
                </Popover>
              </>
            )}

            <Popover open={tableOpen} onOpenChange={setTableOpen}>
              <PopoverTrigger asChild>
                <Button type="button" variant="ghost" size="icon-sm" disabled={disabled} aria-label={t('lumi.richText.table', 'Insert table')} title={t('lumi.richText.table', 'Insert table')} className={cn('lumi-rt-tool', editor.isActive('table') && 'is-active')}>
                  <TableIcon />
                </Button>
              </PopoverTrigger>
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
          </>
        )}

        <div className="lumi-rt-spacer" />

        {allowSource && (
          <ToolButton label={t('lumi.richText.source', 'HTML source')} active={sourceMode} disabled={locked} onClick={onToggleSource}>
            <span className="font-mono text-[11px] leading-none">{'<>'}</span>
          </ToolButton>
        )}
        {allowFullscreen && (
          <ToolButton label={fullscreen ? t('lumi.richText.exitFullscreen', 'Exit fullscreen') : t('lumi.richText.fullscreen', 'Fullscreen')} active={fullscreen} onClick={onToggleFullscreen}>
            <FullScreenIcon />
          </ToolButton>
        )}

        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          accept={mediaKind === 'image' ? 'image/*' : mediaKind === 'video' ? 'video/*' : undefined}
          onChange={e => void handleFileChange(e)}
        />
      </div>

      {!sourceMode && !locked && editor.isActive('table') && (
        <div className="lumi-rt-table-bar" role="toolbar" aria-label={t('lumi.richText.tableActions', 'Table actions')}>
          <button type="button" className="lumi-rt-table-btn" onMouseDown={e => e.preventDefault()} onClick={() => focus().addRowBefore().run()}>{t('lumi.richText.rowBefore', '+Row ↑')}</button>
          <button type="button" className="lumi-rt-table-btn" onMouseDown={e => e.preventDefault()} onClick={() => focus().addRowAfter().run()}>{t('lumi.richText.rowAfter', '+Row ↓')}</button>
          <button type="button" className="lumi-rt-table-btn" onMouseDown={e => e.preventDefault()} onClick={() => focus().deleteRow().run()}>{t('lumi.richText.deleteRow', '-Row')}</button>
          <span className="lumi-rt-sep" aria-hidden="true" />
          <button type="button" className="lumi-rt-table-btn" onMouseDown={e => e.preventDefault()} onClick={() => focus().addColumnBefore().run()}>{t('lumi.richText.colBefore', '+Col ←')}</button>
          <button type="button" className="lumi-rt-table-btn" onMouseDown={e => e.preventDefault()} onClick={() => focus().addColumnAfter().run()}>{t('lumi.richText.colAfter', '+Col →')}</button>
          <button type="button" className="lumi-rt-table-btn" onMouseDown={e => e.preventDefault()} onClick={() => focus().deleteColumn().run()}>{t('lumi.richText.deleteCol', '-Col')}</button>
          <span className="lumi-rt-sep" aria-hidden="true" />
          <button type="button" className="lumi-rt-table-btn" disabled={!editor.can().mergeCells()} onMouseDown={e => e.preventDefault()} onClick={() => focus().mergeCells().run()}>{t('lumi.richText.mergeCells', 'Merge')}</button>
          <button type="button" className="lumi-rt-table-btn" disabled={!editor.can().splitCell()} onMouseDown={e => e.preventDefault()} onClick={() => focus().splitCell().run()}>{t('lumi.richText.splitCell', 'Split')}</button>
          <button type="button" className="lumi-rt-table-btn" onMouseDown={e => e.preventDefault()} onClick={() => focus().toggleHeaderRow().run()}>{t('lumi.richText.toggleHeader', 'Header')}</button>
          <button type="button" className="lumi-rt-table-btn lumi-rt-table-btn--danger" onMouseDown={e => e.preventDefault()} onClick={() => focus().deleteTable().run()}>{t('lumi.richText.deleteTable', 'Delete table')}</button>
        </div>
      )}
    </div>
  )
}
