import type { DragEvent, ReactElement } from 'react'
import type { ImageGridProps, UploadProps } from '../catalog/types-public.js'
import type { HostProps, PendingFile } from './upload-shared.js'
import { useId, useRef, useState } from 'react'
import { AlertCircleIcon, CheckCircleIcon, CloudUploadIcon, EyeIcon, ImageIcon, RefreshIcon, TrashIcon, UploadIcon, XIcon } from '../icons.js'
import { Badge } from '../internal/shadcn/badge.js'
import { Button } from '../internal/shadcn/button.js'
import { Spinner } from '../internal/shadcn/spinner.js'
import { cn } from '../internal/utils.js'
import { lazyComponent } from '../react/lazy.js'
import { useControllableValue } from './control.js'
import { LumiLightbox } from './media.js'
import { useUiText } from './text.js'
import {
  acceptLabel,
  FileMetaLine,
  fileName,
  FileThumb,
  formatFileSize,
  IMAGE_DATA_OR_BLOB,
  IMAGE_FILE_EXTENSION,
  ImageTileMedia,
  matchesAccept,
  ProgressBar,
  revoke,
  RowAction,
  useUploadQueue,
} from './upload-shared.js'

export { formatFileSize, matchesAccept }

/**
 * File field over a bound list of URLs. Only URLs enter `value`; the files in
 * flight, and the ones that failed, live here until they finish or are dismissed.
 * `onUploadFile` gives each file its own progress, cancel and retry; a host
 * that only has `onUpload` sends a batch and reports one `progress`.
 */
export function LumiUpload(props: UploadProps & HostProps): ReactElement {
  const { t } = useUiText()
  const { value, defaultValue = [], onChange, onUpload, onUploadFile, onCancel, progress, error, accept, multiple, maxFiles, maxSize, hint, variant = 'dropzone', shape = 'square', disabled, readonly, invalid, loading, preview, ariaLabel, appearance = 'outline', size = 'md', className, id, name } = props
  const [files, setFiles] = useControllableValue(value, defaultValue, onChange)
  const [dragging, setDragging] = useState(false)
  const [viewing, setViewing] = useState<number>()
  const input = useRef<HTMLInputElement>(null)
  const latest = useRef(files)
  const dragDepth = useRef(0)
  const hintId = useId()
  latest.current = files

  const single = !multiple || variant === 'image'
  const commit = (urls: string[]): void => {
    if (!urls.length)
      return
    const next = single ? urls.slice(-1) : [...latest.current, ...urls]
    latest.current = next
    setFiles(next)
  }
  const queue = useUploadQueue({
    accept,
    maxSize,
    limit: maxFiles,
    single,
    room: inFlight => maxFiles === undefined ? Number.POSITIVE_INFINITY : Math.max(0, maxFiles - latest.current.length - inFlight),
    kept: files,
    onUpload,
    onUploadFile,
    onCancel,
    onUploaded: commit,
    // Without an upload service the field records the chosen names, as a plain file input would.
    onUnsent: (accepted) => {
      accepted.forEach(item => revoke(item.preview))
      commit(accepted.map(item => item.file.name))
    },
  })
  const { pending, batchBusy, meta, cancel, retry, dismiss } = queue

  const locked = disabled || readonly
  const unavailable = locked || loading || batchBusy
  const types = acceptLabel(accept, t)
  const sizeLabel = maxSize === undefined ? undefined : formatFileSize(maxSize)
  const generatedHint = types && sizeLabel
    ? t('lumi.upload.hintTypesSize', '{types} up to {size}', { types, size: sizeLabel })
    : sizeLabel
      ? t('lumi.upload.hintSize', 'Up to {size}', { size: sizeLabel })
      : types
  const countHint = !single && maxFiles !== undefined ? t('lumi.upload.hintFiles', 'Up to {count} files', { count: maxFiles }) : undefined
  const hintText = hint ?? ([generatedHint, countHint].filter(Boolean).join(' · ') || undefined)
  const describedBy = [hintText ? hintId : undefined, props['aria-describedby']].filter(Boolean).join(' ') || undefined

  const handleFiles = (list: FileList | File[] | null): void => {
    const selected = Array.from(list ?? [])
    if (input.current)
      input.current.value = ''
    if (!unavailable)
      queue.add(selected)
  }

  const open = (): void => {
    if (!unavailable)
      input.current?.click()
  }
  const removeAt = (index: number): void => {
    const next = latest.current.filter((_, itemIndex) => itemIndex !== index)
    latest.current = next
    setFiles(next)
  }

  const dropHandlers = {
    onDragEnter: (event: DragEvent) => {
      event.preventDefault()
      if (unavailable)
        return
      dragDepth.current += 1
      setDragging(true)
    },
    onDragOver: (event: DragEvent) => {
      event.preventDefault()
      event.dataTransfer.dropEffect = unavailable ? 'none' : 'copy'
    },
    onDragLeave: () => {
      dragDepth.current = Math.max(0, dragDepth.current - 1)
      if (!dragDepth.current)
        setDragging(false)
    },
    onDrop: (event: DragEvent) => {
      event.preventDefault()
      dragDepth.current = 0
      setDragging(false)
      handleFiles(event.dataTransfer.files)
    },
  }

  const fileInput = (
    <input
      ref={input}
      id={id ? `${id}-input` : undefined}
      className="sr-only"
      type="file"
      tabIndex={-1}
      accept={accept}
      multiple={!single}
      disabled={unavailable}
      aria-hidden
      onChange={event => handleFiles(event.target.files)}
    />
  )
  const hidden = name && <input type="hidden" name={name} value={JSON.stringify(files)} disabled={disabled} />
  const hostError = error && (
    <p role="alert" data-slot="upload-error">
      <AlertCircleIcon aria-hidden />
      {error}
    </p>
  )

  const pendingRow = (item: PendingFile): ReactElement => {
    const itemName = item.file.name
    const percent = item.progress ?? progress
    // Once every byte is sent the server may still be working, so 100% reads as processing.
    const sent = percent !== undefined && percent >= 100
    const uploading = item.status === 'uploading'
    return (
      <li key={item.id} data-slot="upload-file" data-status={item.status}>
        <FileThumb name={itemName} type={item.file.type} src={item.preview} failed={!uploading} />
        <div data-slot="upload-file-body">
          <span data-slot="upload-file-name" title={itemName}>{itemName}</span>
          {uploading
            ? <FileMetaLine name={itemName} size={item.file.size} type={item.file.type} />
            : <span data-slot="upload-file-error" role="alert">{item.error}</span>}
          {uploading && <ProgressBar value={sent ? undefined : percent} label={t('lumi.upload.uploadingName', 'Uploading {name}', { name: itemName })} />}
        </div>
        <div data-slot="upload-file-status">
          {uploading
            ? sent || percent === undefined
              ? (
                  <span data-slot="upload-file-processing">
                    <Spinner aria-hidden />
                    {sent && t('lumi.upload.processing', 'Processing…')}
                  </span>
                )
              : <span data-slot="upload-file-percent">{`${percent}%`}</span>
            : !item.refused && (
                <Button type="button" variant="ghost" size="sm" disabled={unavailable} aria-label={t('lumi.upload.retryName', 'Retry {name}', { name: itemName })} onClick={() => retry(item)}>
                  <RefreshIcon data-icon="inline-start" />
                  {t('lumi.upload.retry', 'Retry')}
                </Button>
              )}
        </div>
        <div data-slot="upload-file-actions">
          {uploading
            ? (item.controller || onCancel) && (
                <RowAction label={t('lumi.upload.cancelName', 'Cancel upload of {name}', { name: itemName })} tip={t('lumi.upload.cancel', 'Cancel upload')} onClick={() => cancel(item)}><XIcon /></RowAction>
              )
            : <RowAction label={t('lumi.upload.dismissName', 'Dismiss {name}', { name: itemName })} tip={t('lumi.upload.dismiss', 'Dismiss')} onClick={() => dismiss([item.id])}><XIcon /></RowAction>}
        </div>
      </li>
    )
  }
  const thumbOf = (url: string): string | undefined =>
    meta.get(url)?.preview ?? (preview && (IMAGE_DATA_OR_BLOB.test(url) || IMAGE_FILE_EXTENSION.test(url)) ? url : undefined)
  const gallery = files.flatMap((url) => {
    const src = thumbOf(url)
    return src ? [{ source: url, url: src, alt: meta.get(url)?.name ?? fileName(url) }] : []
  })
  const doneRow = (url: string, index: number): ReactElement => {
    const known = meta.get(url)
    const itemName = known?.name ?? fileName(url)
    const thumb = thumbOf(url)
    const galleryIndex = gallery.findIndex(item => item.source === url)
    return (
      <li key={`${url}-${index}`} data-slot="upload-file" data-status="done">
        <FileThumb name={itemName} type={known?.type} src={thumb} />
        <div data-slot="upload-file-body">
          <span data-slot="upload-file-name" title={url}>{itemName}</span>
          <FileMetaLine name={itemName} size={known?.size} type={known?.type} />
        </div>
        <div data-slot="upload-file-status">
          <Badge variant="secondary" data-tone="success" data-appearance="soft">
            <CheckCircleIcon aria-hidden />
            {t('lumi.upload.done', 'Uploaded')}
          </Badge>
        </div>
        <div data-slot="upload-file-actions">
          {galleryIndex >= 0 && (
            <RowAction label={t('lumi.image.preview', 'Preview {name}', { name: itemName })} tip={t('lumi.image.preview', 'Preview {name}', { name: '' }).trim()} onClick={() => setViewing(galleryIndex)}><EyeIcon /></RowAction>
          )}
          {!locked && (
            <RowAction label={t('lumi.common.removeItem', 'Remove {name}', { name: itemName })} tip={t('lumi.common.remove', 'Remove')} disabled={unavailable} onClick={() => removeAt(index)}><TrashIcon /></RowAction>
          )}
        </div>
      </li>
    )
  }

  if (variant === 'image') {
    const active = pending.find(item => item.status === 'uploading')
    const failed = pending.find(item => item.status === 'error')
    const current = files[0]
    const src = active?.preview ?? (current ? meta.get(current)?.preview ?? current : undefined)
    const percent = active ? active.progress ?? progress : undefined
    return (
      <div className={cn('min-w-0', className)} data-slot="upload" data-variant="image" data-invalid={invalid || undefined} data-disabled={unavailable || undefined} data-testid={props['data-testid']}>
        {hidden}
        {fileInput}
        <div data-slot="upload-image-row">
          <div
            data-slot="upload-image"
            data-shape={shape}
            data-size={size}
            data-state={active ? 'uploading' : current ? 'filled' : 'empty'}
            data-dragging={dragging || undefined}
            {...(locked ? {} : dropHandlers)}
          >
            {src && <ImageTileMedia src={src} />}
            {!current && !active && (
              <button type="button" id={id} data-slot="upload-image-empty" disabled={unavailable} aria-label={ariaLabel ?? t('lumi.upload.uploadImage', 'Upload image')} aria-describedby={describedBy} aria-invalid={invalid} onClick={open}>
                <ImageIcon aria-hidden />
                <span>{t('lumi.upload.upload', 'Upload')}</span>
              </button>
            )}
            {current && !active && !locked && (
              <div data-slot="upload-image-overlay">
                <button type="button" id={id} disabled={unavailable} aria-label={t('lumi.upload.replaceName', 'Replace {name}', { name: ariaLabel ?? fileName(current) })} aria-describedby={describedBy} onClick={open}><UploadIcon aria-hidden /></button>
                <button type="button" disabled={unavailable} aria-label={t('lumi.common.removeItem', 'Remove {name}', { name: ariaLabel ?? fileName(current) })} onClick={() => removeAt(0)}><TrashIcon aria-hidden /></button>
              </div>
            )}
            {active && (
              <div data-slot="upload-image-progress">
                <Spinner aria-hidden />
                <ProgressBar value={percent !== undefined && percent >= 100 ? undefined : percent} label={t('lumi.upload.uploadingName', 'Uploading {name}', { name: active.file.name })} />
                {(active.controller || onCancel) && (
                  <button type="button" aria-label={t('lumi.upload.cancelName', 'Cancel upload of {name}', { name: active.file.name })} onClick={() => cancel(active)}><XIcon aria-hidden /></button>
                )}
              </div>
            )}
          </div>
          <div data-slot="upload-image-copy">
            {hintText && <span id={hintId} data-slot="upload-hint">{hintText}</span>}
            {failed && (
              <span data-slot="upload-file-error" role="alert">
                {failed.error}
                {!failed.refused && <button type="button" data-slot="upload-link" onClick={() => retry(failed)}>{t('lumi.upload.retry', 'Retry')}</button>}
                <button type="button" data-slot="upload-link" onClick={() => dismiss([failed.id])}>{t('lumi.upload.dismiss', 'Dismiss')}</button>
              </span>
            )}
            {hostError}
          </div>
        </div>
      </div>
    )
  }

  const rows = [...files.map(doneRow), ...pending.map(pendingRow)]
  return (
    <div className={cn('flex min-w-0 flex-col gap-2', className)} data-slot="upload" data-variant={variant} data-invalid={invalid || undefined} data-disabled={unavailable || undefined} data-testid={props['data-testid']}>
      {hidden}
      {fileInput}
      {!readonly && (variant === 'button'
        ? (
            <div data-slot="upload-trigger">
              <Button id={id} type="button" variant="outline" size={size === 'sm' ? 'sm' : undefined} disabled={unavailable} aria-label={ariaLabel} aria-describedby={describedBy} aria-invalid={invalid} data-appearance={appearance} data-lumi-control-size={size} onClick={open}>
                {batchBusy || loading ? <Spinner data-icon="inline-start" /> : <UploadIcon data-icon="inline-start" />}
                {single ? t('lumi.common.chooseFile', 'Choose file') : t('lumi.common.chooseFiles', 'Choose files')}
              </Button>
              {hintText && <span id={hintId} data-slot="upload-hint">{hintText}</span>}
            </div>
          )
        : (
            <button
              type="button"
              id={id}
              data-slot="upload-dropzone"
              data-dragging={dragging || undefined}
              data-size={size}
              data-appearance={appearance}
              disabled={unavailable}
              aria-label={ariaLabel}
              aria-describedby={describedBy}
              aria-invalid={invalid}
              onClick={open}
              {...dropHandlers}
            >
              <span data-slot="upload-dropzone-icon" aria-hidden>
                {batchBusy || loading ? <Spinner /> : <CloudUploadIcon />}
              </span>
              <span data-slot="upload-dropzone-title">
                <span data-slot="upload-dropzone-action">{t('lumi.upload.clickToUpload', 'Click to upload')}</span>
                {' '}
                {t('lumi.upload.orDrag', 'or drag and drop')}
              </span>
              {hintText && <span id={hintId} data-slot="upload-hint">{hintText}</span>}
            </button>
          ))}
      {hostError}
      {rows.length > 0 && <ul data-slot="upload-files" aria-label={t('lumi.upload.files', 'Files')} aria-live="polite">{rows}</ul>}
      {readonly && !rows.length && <p data-slot="upload-empty">{t('lumi.upload.empty', 'No files')}</p>}
      {gallery.length > 0 && <LumiLightbox items={gallery.map(({ url, alt }) => ({ url, alt }))} open={viewing !== undefined} index={viewing ?? 0} loop onOpenChange={open => !open && setViewing(undefined)} onIndexChange={setViewing} />}
    </div>
  )
}

/**
 * Lazily loaded {@link LumiImageGrid} wrapper so pages that only use plain
 * uploads or forms do not pull the tile drag/grid runtime into the root entry.
 */
export const LumiImageGrid = lazyComponent<ImageGridProps & HostProps>(() => import('./heavy-ui.js').then(module => module.LumiImageGrid))
