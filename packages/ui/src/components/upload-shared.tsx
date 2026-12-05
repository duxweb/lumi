import type { ReactElement, ReactNode } from 'react'
import type { ControlAppearance, Size, UploadProps } from '../catalog/types-public.js'
import type { UiText } from './text.js'
import { useEffect, useRef, useState } from 'react'
import { AlertCircleIcon, FileIcon, ImageIcon } from '../icons.js'
import { formatFileSize } from '../internal/file-size.js'
import { Button } from '../internal/shadcn/button.js'
import { LumiTooltip } from './interactive.js'
import { useUiText } from './text.js'

export interface HostProps {
  'className'?: string
  'children'?: ReactNode
  'id'?: string
  'name'?: string
  'appearance'?: ControlAppearance | 'plain'
  'size'?: Size
  'required'?: boolean
  'aria-describedby'?: string
  'data-testid'?: string
}

export const IMAGE_DATA_OR_BLOB = /^(?:blob:|data:image\/)/
export const IMAGE_FILE_EXTENSION = /\.(?:avif|gif|jpe?g|png|svg|webp)(?:[?#].*)?$/i
const ARCHIVE_EXTENSION = /\.(?:7z|gz|rar|tar|tgz|zip)$/i
const DOCUMENT_EXTENSION = /\.(?:csv|docx?|md|pdf|pptx?|rtf|txt|xlsx?)$/i
const MIME_SUFFIX = /^(?:.*[.+])?([^.+]+)$/
const URL_SUFFIX = /[?#]/
const EXTENSION = /\.([a-z0-9]{1,8})$/i

/**
 * The same test the file picker applies through `accept`. Dropped files skip
 * the picker, so they are checked here: `.ext`, `type/*` and exact MIME types.
 */
export function matchesAccept(file: { name: string, type?: string }, accept?: string): boolean {
  if (!accept || !accept.trim())
    return true
  const tokens = accept.split(',').map(token => token.trim().toLowerCase()).filter(Boolean)
  if (tokens.length === 0)
    return true
  const name = file.name.toLowerCase()
  const type = (file.type ?? '').toLowerCase()
  return tokens.some((token) => {
    if (token === '*' || token === '*/*')
      return true
    if (token.startsWith('.'))
      return name.endsWith(token)
    if (token.endsWith('/*'))
      return type.startsWith(token.slice(0, -1))
    return type === token
  })
}

export function acceptLabel(accept: string | undefined, t: UiText['t']): string | undefined {
  if (!accept)
    return undefined
  const labels = accept.split(',').map(token => token.trim().toLowerCase()).filter(Boolean).map((token) => {
    if (token === 'image/*')
      return t('lumi.upload.typeImages', 'Images')
    if (token === 'video/*')
      return t('lumi.upload.typeVideos', 'Videos')
    if (token === 'audio/*')
      return t('lumi.upload.typeAudio', 'Audio')
    if (token.startsWith('.'))
      return token.slice(1).toUpperCase()
    if (token === 'text/plain')
      return 'TXT'
    return (MIME_SUFFIX.exec(token.split('/')[1] ?? token)?.[1] ?? token).toUpperCase()
  })
  return [...new Set(labels)].join(', ')
}

type FileKind = 'image' | 'document' | 'archive' | 'video' | 'audio' | 'other'

function fileKind(name: string, type?: string): FileKind {
  if (type?.startsWith('image/') || IMAGE_FILE_EXTENSION.test(name) || IMAGE_DATA_OR_BLOB.test(name))
    return 'image'
  if (type?.startsWith('video/'))
    return 'video'
  if (type?.startsWith('audio/'))
    return 'audio'
  if (ARCHIVE_EXTENSION.test(name))
    return 'archive'
  if (DOCUMENT_EXTENSION.test(name) || type === 'application/pdf' || type?.startsWith('text/'))
    return 'document'
  return 'other'
}

export function fileName(url: string): string {
  const last = url.split(URL_SUFFIX)[0]!.split('/').pop() || url
  try {
    return decodeURIComponent(last)
  }
  catch {
    return last
  }
}

function isAbort(cause: unknown): boolean {
  return cause instanceof Error && cause.name === 'AbortError'
}

function reason(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause)
}

export { formatFileSize }

function objectUrl(file: File): string | undefined {
  return file.type.startsWith('image/') && typeof URL.createObjectURL === 'function' ? URL.createObjectURL(file) : undefined
}

export function revoke(url: string | undefined): void {
  if (url?.startsWith('blob:') && typeof URL.revokeObjectURL === 'function')
    URL.revokeObjectURL(url)
}

/** A file that is not in `value` yet: it is uploading, or it failed or was refused. */
export interface PendingFile {
  id: string
  file: File
  status: 'uploading' | 'error'
  progress?: number | undefined
  error?: string | undefined
  /** Refused before sending (type, size, count): trying again cannot help. */
  refused?: boolean | undefined
  preview?: string | undefined
  controller?: AbortController | undefined
}

interface FileMeta { name: string, size?: number, type?: string, preview?: string | undefined }

let pendingSeq = 0

interface UploadQueueOptions {
  accept?: string | undefined
  maxSize?: number | undefined
  /** The count a refusal for lack of room names. */
  limit?: number | undefined
  /** A new file replaces the last one, aborting whatever is still sending. */
  single?: boolean | undefined
  /** How many more files fit, given the ones already in flight. */
  room: (inFlight: number) => number
  /** The URLs in the value now; a finished file's preview is freed once its URL leaves. */
  kept: readonly string[]
  onUpload?: UploadProps['onUpload']
  onUploadFile?: UploadProps['onUploadFile']
  onCancel?: (() => void) | undefined
  /** URLs of finished files, in the order they finished. */
  onUploaded: (urls: string[]) => void
  /** Accepted files when there is no upload handler to send them. */
  onUnsent: (accepted: PendingFile[]) => void
}

interface UploadQueue {
  pending: PendingFile[]
  /** A batch `onUpload` is running; the field takes no new files until it ends. */
  batchBusy: boolean
  /** Name, size, type and local preview of the files uploaded here, by URL. */
  meta: Map<string, FileMeta>
  add: (files: File[]) => void
  cancel: (item: PendingFile) => void
  retry: (item: PendingFile) => void
  dismiss: (ids: string[]) => void
}

/**
 * The file side of Upload and ImageGrid: checks each file against `accept`,
 * size and room, then sends it with its own progress, cancel and retry. Only
 * finished URLs leave through `onUploaded`; failures stay here until dismissed.
 */
export function useUploadQueue(options: UploadQueueOptions): UploadQueue {
  const { t } = useUiText()
  const [pending, setPending] = useState<PendingFile[]>([])
  const [batchBusy, setBatchBusy] = useState(false)
  const pendingRef = useRef(pending)
  const meta = useRef(new Map<string, FileMeta>())
  const latest = useRef(options)
  pendingRef.current = pending
  latest.current = options

  const keptKey = options.kept.join('\n')
  useEffect(() => {
    const kept = new Set(keptKey.split('\n'))
    for (const [url, item] of meta.current) {
      if (!kept.has(url)) {
        revoke(item.preview)
        meta.current.delete(url)
      }
    }
  }, [keptKey])

  useEffect(() => () => {
    for (const item of pendingRef.current) {
      item.controller?.abort()
      revoke(item.preview)
    }
    for (const item of meta.current.values())
      revoke(item.preview)
  }, [])

  const patch = (key: string, next: Partial<PendingFile>): void =>
    setPending(current => current.map(item => item.id === key ? { ...item, ...next } : item))
  const dismiss = (keys: string[], keepPreview = false): void => {
    setPending(current => current.filter((item) => {
      if (!keys.includes(item.id))
        return true
      if (!keepPreview)
        revoke(item.preview)
      return false
    }))
  }
  const finish = (urls: string[], batch: PendingFile[]): void => {
    urls.forEach((url, index) => {
      const item = batch[index]
      if (item)
        meta.current.set(url, { name: item.file.name, size: item.file.size, type: item.file.type, preview: item.preview })
    })
    dismiss(batch.map(item => item.id), true)
    if (urls.length)
      latest.current.onUploaded(urls)
  }

  const sendOne = async (item: PendingFile): Promise<void> => {
    const upload = latest.current.onUploadFile
    if (!upload)
      return
    const controller = new AbortController()
    patch(item.id, { status: 'uploading', progress: 0, error: undefined, controller })
    try {
      const url = await upload(item.file, {
        signal: controller.signal,
        onProgress: percent => !controller.signal.aborted && patch(item.id, { progress: Math.round(percent) }),
      })
      if (!controller.signal.aborted)
        finish([url], [item])
    }
    catch (cause) {
      // Only our own cancel is silent: an abort from the transport is a failure the reader can retry.
      if (!controller.signal.aborted)
        patch(item.id, { status: 'error', error: reason(cause), controller: undefined })
    }
  }
  const sendBatch = async (batch: PendingFile[]): Promise<void> => {
    const upload = latest.current.onUpload
    if (!upload)
      return
    const keys = batch.map(item => item.id)
    setPending(current => current.map(item => keys.includes(item.id) ? { ...item, status: 'uploading', error: undefined } : item))
    setBatchBusy(true)
    try {
      finish(await upload(batch.map(item => item.file)), batch)
    }
    catch (cause) {
      if (isAbort(cause))
        dismiss(keys)
      else setPending(current => current.map(item => keys.includes(item.id) ? { ...item, status: 'error', error: reason(cause) } : item))
    }
    finally {
      setBatchBusy(false)
    }
  }
  const send = (batch: PendingFile[]): void => {
    if (!batch.length)
      return
    if (latest.current.onUploadFile)
      batch.forEach(item => void sendOne(item))
    else if (latest.current.onUpload)
      void sendBatch(batch)
  }

  const add = (selected: File[]): void => {
    const { accept, maxSize, limit, single, room, onUpload, onUploadFile } = latest.current
    if (!selected.length)
      return
    const inFlight = pendingRef.current.filter(item => item.status === 'uploading').length
    const space = single ? 1 : room(inFlight)
    const accepted: PendingFile[] = []
    const refused: PendingFile[] = []
    for (const file of single ? selected.slice(0, 1) : selected) {
      const base = { id: `upload-${++pendingSeq}`, file }
      const problem = !matchesAccept(file, accept)
        ? t('lumi.upload.typeNotAllowed', 'This file type is not accepted')
        : maxSize !== undefined && file.size > maxSize
          ? t('lumi.upload.tooLarge', 'Larger than {size}', { size: formatFileSize(maxSize) })
          : accepted.length >= space
            ? t('lumi.upload.tooMany', 'Only {count} files allowed', { count: limit ?? 1 })
            : undefined
      if (problem)
        refused.push({ ...base, status: 'error', error: problem, refused: true })
      else accepted.push({ ...base, status: 'uploading', progress: onUploadFile ? 0 : undefined, preview: objectUrl(file) })
    }
    if (!onUploadFile && !onUpload) {
      setPending(current => [...(single ? [] : current.filter(item => item.status === 'uploading')), ...refused])
      latest.current.onUnsent(accepted)
      return
    }
    // A new file replaces the one being sent; a refused one (too large, wrong
    // type) only shows its reason and leaves that upload running.
    const replaces = single && accepted.length > 0
    if (replaces) {
      for (const item of pendingRef.current) {
        item.controller?.abort()
        revoke(item.preview)
      }
    }
    setPending(current => [...(replaces ? [] : current), ...refused, ...accepted])
    send(accepted)
  }

  return {
    pending,
    batchBusy,
    meta: meta.current,
    add,
    cancel: (item) => {
      if (item.controller) {
        item.controller.abort()
        dismiss([item.id])
        return
      }
      latest.current.onCancel?.()
    },
    retry: (item) => {
      // Its slot may have gone to another file since it failed.
      const { single, room, limit } = latest.current
      if (!single && room(pendingRef.current.filter(entry => entry.status === 'uploading').length) < 1) {
        patch(item.id, { error: t('lumi.upload.tooMany', 'Only {count} files allowed', { count: limit ?? 1 }) })
        return
      }
      if (latest.current.onUploadFile)
        void sendOne(item)
      else if (latest.current.onUpload)
        void sendBatch([item])
    },
    dismiss: ids => dismiss(ids),
  }
}

export function ProgressBar({ value, label }: { value?: number | undefined, label: string }): ReactElement {
  return (
    <div
      data-slot="upload-progress-bar"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value}
      data-indeterminate={value === undefined || undefined}
    >
      <i style={value === undefined ? undefined : { width: `${Math.max(2, Math.min(100, value))}%` }} />
    </div>
  )
}

/** `PNG`, `PDF`: the extension, or the MIME subtype when the name has none. */
function fileTypeLabel(name: string, type?: string): string | undefined {
  const extension = EXTENSION.exec(name.split(URL_SUFFIX)[0]!)?.[1]
  if (extension)
    return extension.toUpperCase()
  const subtype = type?.split('/')[1]
  return subtype ? (MIME_SUFFIX.exec(subtype)?.[1] ?? subtype).toUpperCase() : undefined
}

export function FileMetaLine({ name, size, type }: { name: string, size?: number | undefined, type?: string | undefined }): ReactElement | null {
  const parts = [size === undefined ? undefined : formatFileSize(size), fileTypeLabel(name, type)].filter(Boolean)
  if (!parts.length)
    return null
  return <span data-slot="upload-file-meta">{parts.map(part => <span key={part}>{part}</span>)}</span>
}

export function RowAction({ label, tip, onClick, disabled, children }: { label: string, tip: string, onClick: () => void, disabled?: boolean, children: ReactNode }): ReactElement {
  return (
    <LumiTooltip content={tip}>
      <Button type="button" variant="ghost" size="icon-sm" disabled={disabled} aria-label={label} onClick={onClick}>{children}</Button>
    </LumiTooltip>
  )
}

export function FileThumb({ name, type, src, failed }: { name: string, type?: string | undefined, src?: string | undefined, failed?: boolean }): ReactElement {
  const [broken, setBroken] = useState<string>()
  const kind = failed ? 'error' : fileKind(name, type)
  if (!failed && src && broken !== src)
    return <img data-slot="upload-preview" src={src} alt="" onError={() => setBroken(src)} />
  const Icon = failed ? AlertCircleIcon : kind === 'image' ? ImageIcon : FileIcon
  return <span data-slot="upload-file-icon" data-kind={kind} aria-hidden><Icon /></span>
}

export function ImageTileMedia({ src }: { src: string }): ReactElement {
  const [broken, setBroken] = useState<string>()
  if (broken === src)
    return <span data-slot="upload-image-swatch" aria-hidden><ImageIcon /></span>
  return <img src={src} alt="" onError={() => setBroken(src)} />
}
