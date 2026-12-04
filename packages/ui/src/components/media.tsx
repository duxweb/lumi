import type { CSSProperties, KeyboardEvent, PointerEvent, ReactElement } from 'react'
import type { ImageProps, LightboxItem, LightboxProps } from '../catalog/types-public.js'
import { Dialog as DialogPrimitive } from 'radix-ui'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { AlertCircleIcon, ChevronLeftIcon, ChevronRightIcon, DownloadIcon, ImageOffIcon, UndoIcon, XIcon, ZoomInIcon, ZoomOutIcon } from '../icons.js'
import { Spinner } from '../internal/shadcn/spinner.js'
import { cn } from '../internal/utils.js'
import { useControllableValue } from './control.js'
import { useRestoreFocus } from './restore-focus.js'
import { useUiText } from './text.js'

interface HostProps {
  'className'?: string
  'data-testid'?: string
  'aria-label'?: string
}

type LoadStatus = 'loading' | 'loaded' | 'error'

/** Tracks one image's load, including one already decoded from cache before the listener ran. */
function useImageStatus(src: string): [LoadStatus, (node: HTMLImageElement | null) => void, { onLoad: () => void, onError: () => void }] {
  const [state, setState] = useState<{ src: string, status: LoadStatus }>({ src, status: src ? 'loading' : 'error' })
  const status = state.src === src ? state.status : (src ? 'loading' : 'error')
  const ref = useCallback((node: HTMLImageElement | null) => {
    if (node?.complete && node.currentSrc)
      setState({ src, status: node.naturalWidth > 0 ? 'loaded' : 'error' })
  }, [src])
  return [status, ref, { onLoad: () => setState({ src, status: 'loaded' }), onError: () => setState({ src, status: 'error' }) }]
}

const RADIUS = { none: 'rounded-none', sm: 'rounded-item', md: 'rounded-control', lg: 'rounded-panel', full: 'rounded-full' } as const

/** `aspect-ratio` values for the catalog's ratio names; `auto` keeps the image's own. */
export function aspectRatioStyle(ratio: string | null | undefined, fallback = '4/3'): CSSProperties | undefined {
  const value = ratio ?? fallback
  return value === 'auto' ? undefined : { aspectRatio: value.replace('/', ' / ') }
}

export function LumiImage(props: ImageProps & HostProps): ReactElement {
  const { t } = useUiText()
  const { src, alt, aspectRatio, fit, radius, width, caption, preview, className, 'data-testid': testId } = props
  const [status, imageRef, handlers] = useImageStatus(src)
  const [open, setOpen] = useState(false)
  const name = caption || alt || ''
  const ratio = aspectRatioStyle(aspectRatio)
  const frameClass = cn('relative block w-full overflow-hidden bg-muted', RADIUS[radius ?? 'md'])
  const content = (
    <>
      {status === 'loading' && <span aria-hidden data-slot="image-skeleton" className="absolute inset-0 animate-pulse bg-muted motion-reduce:animate-none" />}
      {status === 'error'
        ? (
            <span data-slot="image-fallback" role={alt ? 'img' : undefined} aria-label={alt || undefined} className={cn('flex flex-col items-center justify-center gap-1.5 p-3 text-center text-muted-foreground', ratio ? 'absolute inset-0' : 'min-h-32')}>
              <ImageOffIcon aria-hidden className="size-6 opacity-70" />
              <span className="text-[length:var(--lumi-fs-caption)]">{t('lumi.image.failed', 'Image unavailable')}</span>
            </span>
          )
        : (
            <img
              ref={imageRef}
              src={src}
              alt={alt ?? ''}
              loading="lazy"
              decoding="async"
              {...handlers}
              className={cn('block size-full transition-opacity duration-200 motion-reduce:transition-none', ratio ? 'absolute inset-0' : 'h-auto', fit === 'contain' ? 'object-contain' : 'object-cover', status === 'loaded' ? 'opacity-100' : 'opacity-0')}
            />
          )}
    </>
  )
  return (
    <figure data-slot="image" data-status={status} data-testid={testId} className={cn('m-0 flex w-full min-w-0 flex-col gap-2', className)} style={width ? { maxWidth: `${width}px` } : undefined}>
      {preview && status !== 'error'
        ? (
            <button
              type="button"
              data-slot="image-preview-trigger"
              aria-label={t('lumi.image.preview', 'Preview {name}', { name: name || t('lumi.image.image', 'image') })}
              aria-haspopup="dialog"
              className={cn(frameClass, 'group/image cursor-zoom-in outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid')}
              style={ratio}
              onClick={() => setOpen(true)}
            >
              {content}
              <span aria-hidden data-slot="image-preview-hint" className="absolute end-2 bottom-2 grid size-control-sm place-items-center rounded-full text-popover-foreground opacity-0 shadow-sm transition-opacity group-hover/image:opacity-100 group-focus-visible/image:opacity-100">
                <ZoomInIcon className="size-4" />
              </span>
            </button>
          )
        : <span data-slot="image-frame" className={frameClass} style={ratio}>{content}</span>}
      {caption && <figcaption className="text-[length:var(--lumi-fs-meta)] text-muted-foreground">{caption}</figcaption>}
      {preview && <LumiLightbox items={[{ url: src, alt, caption }]} open={open} onOpenChange={setOpen} />}
    </figure>
  )
}

/* -------------------------------------------------------------------------- */
/* Lightbox                                                                    */
/* -------------------------------------------------------------------------- */

const NO_LIGHTBOX_ITEMS: readonly LightboxItem[] = []
const MIN_ZOOM = 1
const MAX_ZOOM = 4
const ZOOM_STEP = 1.5
const SWIPE_DISTANCE = 48

type MediaKind = 'image' | 'video' | 'audio'
interface View { scale: number, x: number, y: number }
const RESET: View = { scale: 1, x: 0, y: 0 }

/** An item without a `type` is an image, as every item was before media types. */
function mediaKind(item: LightboxItem | undefined): MediaKind {
  return item?.type ?? 'image'
}

function clampZoom(scale: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, scale))
}

/** Saves a URL through a temporary link; same-origin and blob URLs keep the browser's own file name. */
function downloadUrl(url: string): void {
  const link = document.createElement('a')
  link.href = url
  link.download = ''
  link.rel = 'noopener'
  document.body.append(link)
  link.click()
  link.remove()
}

type MediaErrorHandler = ((item: LightboxItem) => void) | undefined

/**
 * Tells the host once when the browser fails a stage's item. Stages are keyed
 * by item, so a new item gets a fresh report; the latest handler is read so a
 * host re-render with a new callback neither re-fires nor misses it. An empty
 * `url` starts as an error without a native failure and is not reported.
 */
function useMediaErrorReport(status: LoadStatus, item: LightboxItem, onMediaError: MediaErrorHandler): void {
  const handler = useRef(onMediaError)
  const reported = useRef(false)
  useLayoutEffect(() => {
    handler.current = onMediaError
  })
  useEffect(() => {
    if (status !== 'error' || !item.url || reported.current)
      return
    reported.current = true
    handler.current?.(item)
  }, [status, item])
}

const CONTROL_CLASS = 'grid size-control-lg shrink-0 place-items-center rounded-full font-normal outline-none transition-colors disabled:pointer-events-none disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-[1.125rem]'

/** The centred message for an item or a host fetch that failed, with a download when one is offered. */
function LightboxNotice({ icon, message, onDownload }: { icon: ReactElement, message: string, onDownload?: (() => void) | undefined }): ReactElement {
  const { t } = useUiText()
  return (
    <div role="alert" data-slot="lightbox-notice" className="flex max-w-sm flex-col items-center gap-3 px-4 text-center text-[color:var(--lumi-lightbox-muted)]">
      {icon}
      <p className="m-0 text-[length:var(--lumi-fs-label)]">{message}</p>
      {onDownload && (
        <button type="button" data-slot="lightbox-notice-download" data-glass="" className="inline-flex h-control-md items-center gap-2 rounded-full px-4 font-normal text-[length:var(--lumi-fs-label)] outline-none focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-4" onClick={onDownload}>
          <DownloadIcon aria-hidden />
          {t('lumi.lightbox.download', 'Download')}
        </button>
      )}
    </div>
  )
}

function ImageStage({ item, view, onView, onSwipe, onDownload, onMediaError }: { item: LightboxItem, view: View, onView: (next: View | ((view: View) => View)) => void, onSwipe: (direction: 1 | -1) => void, onDownload?: (() => void) | undefined, onMediaError?: MediaErrorHandler }): ReactElement {
  const { t } = useUiText()
  const [status, imageRef, handlers] = useImageStatus(item.url)
  useMediaErrorReport(status, item, onMediaError)
  const stageRef = useRef<HTMLDivElement>(null)
  const drag = useRef<{ id: number, x: number, y: number, view: View } | null>(null)

  // React's wheel listener is passive, and zooming must not scroll the page behind.
  useEffect(() => {
    const stage = stageRef.current
    if (!stage)
      return
    const onWheel = (event: WheelEvent): void => {
      event.preventDefault()
      onView((current) => {
        const scale = clampZoom(current.scale * Math.exp(-event.deltaY * 0.0015))
        return scale === 1 ? RESET : { ...current, scale }
      })
    }
    stage.addEventListener('wheel', onWheel, { passive: false })
    return () => stage.removeEventListener('wheel', onWheel)
  }, [onView])

  const onPointerDown = (event: PointerEvent<HTMLDivElement>): void => {
    if (event.button !== 0)
      return
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, view }
  }
  const onPointerMove = (event: PointerEvent<HTMLDivElement>): void => {
    const start = drag.current
    if (!start || start.id !== event.pointerId || start.view.scale === 1)
      return
    onView({ ...start.view, x: start.view.x + (event.clientX - start.x), y: start.view.y + (event.clientY - start.y) })
  }
  const onPointerUp = (event: PointerEvent<HTMLDivElement>): void => {
    const start = drag.current
    drag.current = null
    if (!start || start.view.scale !== 1)
      return
    const dx = event.clientX - start.x
    if (Math.abs(dx) > SWIPE_DISTANCE && Math.abs(dx) > Math.abs(event.clientY - start.y))
      onSwipe(dx < 0 ? 1 : -1)
  }

  return (
    <div
      ref={stageRef}
      data-slot="lightbox-stage"
      data-kind="image"
      data-status={status}
      data-zoomed={view.scale > 1 || undefined}
      className="relative flex min-h-0 flex-1 touch-none items-center justify-center overflow-hidden select-none"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => { drag.current = null }}
      onDoubleClick={() => status === 'loaded' && onView(current => current.scale > 1 ? RESET : { scale: 2, x: 0, y: 0 })}
    >
      {status === 'loading' && <Spinner aria-label={t('lumi.common.loading', 'Loading...')} className="absolute size-6 text-[color:var(--lumi-lightbox-fg)]" />}
      {status === 'error'
        ? <LightboxNotice icon={<ImageOffIcon aria-hidden className="size-10" />} message={item.alt ? `${item.alt} · ${t('lumi.image.failed', 'Image unavailable')}` : t('lumi.image.failed', 'Image unavailable')} onDownload={onDownload} />
        : (
            <img
              ref={imageRef}
              src={item.url}
              alt={item.alt ?? ''}
              draggable={false}
              {...handlers}
              data-slot="lightbox-image"
              className={cn('max-h-full max-w-full object-contain', status === 'loaded' ? 'opacity-100' : 'opacity-0', view.scale > 1 ? 'cursor-grab active:cursor-grabbing' : 'cursor-zoom-in')}
              style={{ transform: `translate3d(${view.x}px, ${view.y}px, 0) scale(${view.scale})` }}
            />
          )}
    </div>
  )
}

/**
 * A video or audio item with the native controls. The parent keys it by item,
 * so moving on unmounts it; the cleanup pauses first so no sound lingers
 * through the exit animation.
 */
function PlayerStage({ item, kind, onDownload, onMediaError }: { item: LightboxItem, kind: 'video' | 'audio', onDownload?: (() => void) | undefined, onMediaError?: MediaErrorHandler }): ReactElement {
  const { t } = useUiText()
  const [status, setStatus] = useState<LoadStatus>(item.url ? 'loading' : 'error')
  useMediaErrorReport(status, item, onMediaError)
  const mediaRef = useRef<HTMLVideoElement & HTMLAudioElement>(null)

  useEffect(() => {
    const media = mediaRef.current
    return () => {
      media?.pause()
    }
  }, [])

  const handlers = {
    onLoadedMetadata: () => setStatus('loaded'),
    onError: () => setStatus('error'),
  }
  const label = item.alt || item.caption || undefined
  return (
    <div data-slot="lightbox-stage" data-kind={kind} data-status={status} className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden">
      {status === 'loading' && <Spinner aria-label={t('lumi.common.loading', 'Loading...')} className="pointer-events-none absolute size-6 text-[color:var(--lumi-lightbox-fg)]" />}
      {status === 'error'
        ? <LightboxNotice icon={<AlertCircleIcon aria-hidden className="size-10" />} message={t('lumi.lightbox.unplayable', 'This file cannot be played here. Download it to open it on your device.')} onDownload={onDownload} />
        : kind === 'video'
          ? (
              <video
                ref={mediaRef}
                src={item.url}
                aria-label={label}
                controls
                playsInline
                preload="metadata"
                {...handlers}
                data-slot="lightbox-video"
                className={cn('max-h-full max-w-full bg-black object-contain', status === 'loaded' ? 'opacity-100' : 'opacity-0')}
              />
            )
          : (
              <div data-slot="lightbox-audio" className={cn('flex w-full max-w-lg flex-col items-stretch gap-3 rounded-panel p-4', status === 'loaded' ? 'opacity-100' : 'opacity-60')} data-glass="">
                {label && <p className="m-0 truncate text-[length:var(--lumi-fs-label)]">{label}</p>}
                <audio ref={mediaRef} src={item.url} aria-label={label} controls preload="metadata" {...handlers} className="w-full" />
              </div>
            )}
    </div>
  )
}

/** Shown in place of an item while the host fetches it or after it could not. */
function HostStatusStage({ status, error, onDownload }: { status: 'loading' | 'error', error?: string | null | undefined, onDownload?: (() => void) | undefined }): ReactElement {
  const { t } = useUiText()
  return (
    <div data-slot="lightbox-stage" data-kind="status" data-status={status} className="relative flex min-h-0 flex-1 items-center justify-center">
      {status === 'loading'
        ? (
            <div role="status" className="flex flex-col items-center gap-3 text-[color:var(--lumi-lightbox-muted)]">
              <Spinner aria-hidden className="size-6 text-[color:var(--lumi-lightbox-fg)]" />
              <span className="text-[length:var(--lumi-fs-label)]">{t('lumi.common.loading', 'Loading...')}</span>
            </div>
          )
        : <LightboxNotice icon={<AlertCircleIcon aria-hidden className="size-10" />} message={error || t('lumi.lightbox.failed', 'Media unavailable')} onDownload={onDownload} />}
    </div>
  )
}

/**
 * A full-screen viewer over images, videos and audio: images zoom by buttons,
 * wheel, keys or a double click and pan when zoomed; video and audio play with
 * the native controls. Swipe or arrow to step; Escape closes.
 */
export function LumiLightbox(props: LightboxProps & HostProps): ReactElement {
  const { t } = useUiText()
  const { items: inputItems, open, index, loop, download, status, error, onOpenChange, onIndexChange, onDownload, onMediaError, className, 'data-testid': testId, 'aria-label': ariaLabel } = props
  const [isOpen, setOpen] = useControllableValue(open ?? undefined, false, onOpenChange)
  const [rawIndex, setIndex] = useControllableValue(index ?? undefined, 0, onIndexChange)
  const [view, setView] = useState<View>(RESET)
  const closeRef = useRef<HTMLButtonElement>(null)
  const focus = useRestoreFocus(isOpen)
  const items = inputItems ?? NO_LIGHTBOX_ITEMS
  const count = items.length
  const current = count ? Math.min(Math.max(rawIndex, 0), count - 1) : 0
  const hostStatus = status ?? undefined
  const item = hostStatus ? undefined : items[current]
  const kind = mediaKind(item)
  const zoomable = Boolean(item) && kind === 'image'
  const canPrev = count > 1 && (loop || current > 0)
  const canNext = count > 1 && (loop || current < count - 1)
  const downloadItem = items[current]
  const save = downloadItem && (onDownload || download)
    ? () => onDownload ? onDownload(downloadItem) : downloadUrl(downloadItem.url)
    : undefined

  useLayoutEffect(() => setView(RESET), [current, isOpen])

  const step = useCallback((direction: 1 | -1) => {
    if (count < 2)
      return
    const next = current + direction
    if (next < 0 || next >= count) {
      if (loop)
        setIndex((next + count) % count)
      return
    }
    setIndex(next)
  }, [count, current, loop, setIndex])
  const zoom = (factor: number): void => setView((value) => {
    const scale = clampZoom(value.scale * factor)
    return scale === 1 ? RESET : { ...value, scale }
  })

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    // Native players use the arrows to seek and the volume.
    if (event.target instanceof HTMLMediaElement || event.defaultPrevented)
      return
    const keys: Record<string, (() => void) | undefined> = {
      ArrowLeft: () => step(-1),
      ArrowRight: () => step(1),
      ...(zoomable && {
        '+': () => zoom(ZOOM_STEP),
        '=': () => zoom(ZOOM_STEP),
        '-': () => zoom(1 / ZOOM_STEP),
        '0': () => setView(RESET),
      }),
    }
    const action = keys[event.key]
    if (!action)
      return
    event.preventDefault()
    action()
  }

  const allImages = items.every(entry => mediaKind(entry) === 'image')
  const label = ariaLabel ?? (allImages ? t('lumi.lightbox.label', 'Image viewer') : t('lumi.lightbox.mediaLabel', 'Media viewer'))

  return (
    <DialogPrimitive.Root open={isOpen && (Boolean(item) || Boolean(hostStatus))} onOpenChange={setOpen}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay data-slot="lightbox-scrim" className="fixed inset-0 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0" />
        <DialogPrimitive.Content
          data-slot="lightbox"
          data-testid={testId}
          data-kind={hostStatus ? 'status' : kind}
          aria-describedby={undefined}
          onKeyDown={onKeyDown}
          onCloseAutoFocus={focus.restore}
          onOpenAutoFocus={(event) => {
            focus.capture()
            event.preventDefault()
            closeRef.current?.focus()
          }}
          className={cn('fixed inset-0 flex flex-col font-normal outline-none data-open:animate-in data-open:fade-in-0 data-open:zoom-in-[0.98] data-closed:animate-out data-closed:fade-out-0', className)}
        >
          <DialogPrimitive.Title className="sr-only">{label}</DialogPrimitive.Title>
          <div data-slot="lightbox-header" className="flex h-12 shrink-0 items-center px-4 pt-[env(safe-area-inset-top)] box-content">
            <span aria-live="polite" data-slot="lightbox-counter" className="min-w-0 flex-1 truncate text-[length:var(--lumi-fs-label)] tabular-nums">
              {count > 1 && !hostStatus ? t('lumi.lightbox.counter', '{index} / {count}', { index: current + 1, count }) : ''}
            </span>
          </div>
          <div data-slot="lightbox-body" className="relative flex min-h-0 flex-1 px-[max(0.75rem,env(safe-area-inset-left))] sm:px-16">
            {hostStatus
              ? <HostStatusStage status={hostStatus} error={error} onDownload={hostStatus === 'error' ? save : undefined} />
              : item && (kind === 'image'
                ? <ImageStage key={`${current}:${item.url}`} item={item} view={view} onView={setView} onSwipe={step} onDownload={save} onMediaError={onMediaError} />
                : <PlayerStage key={`${current}:${item.url}`} item={item} kind={kind} onDownload={save} onMediaError={onMediaError} />)}
            {count > 1 && !hostStatus && (
              <>
                <button type="button" data-slot="lightbox-control" data-glass="" className={cn(CONTROL_CLASS, 'absolute start-[max(0.75rem,env(safe-area-inset-left))] top-1/2 -translate-y-1/2')} aria-label={t('lumi.lightbox.previous', 'Previous image')} disabled={!canPrev} onClick={() => step(-1)}><ChevronLeftIcon aria-hidden className="rtl:-scale-x-100" /></button>
                <button type="button" data-slot="lightbox-control" data-glass="" className={cn(CONTROL_CLASS, 'absolute end-[max(0.75rem,env(safe-area-inset-right))] top-1/2 -translate-y-1/2')} aria-label={t('lumi.lightbox.next', 'Next image')} disabled={!canNext} onClick={() => step(1)}><ChevronRightIcon aria-hidden className="rtl:-scale-x-100" /></button>
              </>
            )}
          </div>
          <div data-slot="lightbox-footer" className="flex shrink-0 flex-col items-center gap-2 px-[max(0.75rem,env(safe-area-inset-left))] pt-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <div data-slot="lightbox-caption" className="flex min-h-6 max-w-prose items-center text-center text-[length:var(--lumi-fs-body)]">
              {item?.caption && <p className="m-0 line-clamp-2">{item.caption}</p>}
            </div>
            <div role="toolbar" aria-label={label} data-slot="lightbox-toolbar" data-glass="" className="flex max-w-full items-center gap-0.5 rounded-full p-1 sm:gap-1">
              <button type="button" data-slot="lightbox-control" className={CONTROL_CLASS} aria-label={t('lumi.lightbox.zoomOut', 'Zoom out')} disabled={!zoomable || view.scale <= MIN_ZOOM} onClick={() => zoom(1 / ZOOM_STEP)}><ZoomOutIcon aria-hidden /></button>
              <span data-slot="lightbox-zoom" aria-hidden className={cn('w-12 shrink-0 text-center text-[length:var(--lumi-fs-label)] tabular-nums', !zoomable && 'opacity-40')}>{`${Math.round(view.scale * 100)}%`}</span>
              <button type="button" data-slot="lightbox-control" className={CONTROL_CLASS} aria-label={t('lumi.lightbox.zoomIn', 'Zoom in')} disabled={!zoomable || view.scale >= MAX_ZOOM} onClick={() => zoom(ZOOM_STEP)}><ZoomInIcon aria-hidden /></button>
              <button type="button" data-slot="lightbox-control" data-action="reset" className={CONTROL_CLASS} aria-label={t('lumi.lightbox.reset', 'Reset zoom')} disabled={!zoomable || view === RESET} onClick={() => setView(RESET)}><UndoIcon aria-hidden /></button>
              {(onDownload || download) && (
                <button type="button" data-slot="lightbox-control" data-action="download" className={CONTROL_CLASS} aria-label={t('lumi.lightbox.download', 'Download')} disabled={!save} onClick={save}><DownloadIcon aria-hidden /></button>
              )}
              <span aria-hidden data-slot="lightbox-divider" className="mx-0.5 h-5 w-px shrink-0 bg-current opacity-20" />
              <DialogPrimitive.Close ref={closeRef} data-slot="lightbox-control" data-action="close" className={CONTROL_CLASS} aria-label={t('lumi.lightbox.close', 'Close viewer')}><XIcon aria-hidden /></DialogPrimitive.Close>
            </div>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
