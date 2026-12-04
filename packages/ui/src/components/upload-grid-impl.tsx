import type { DragEvent, KeyboardEvent, ReactElement, MouseEvent as ReactMouseEvent, ReactNode, PointerEvent as ReactPointerEvent } from 'react'
import type { ImageGridItem, ImageGridProps } from '../catalog/types-public.js'
import type { HostProps, PendingFile } from './upload-shared.js'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { AlertCircleIcon, ImageIcon, RefreshIcon, StarIcon, TrashIcon, UploadIcon, XIcon } from '../icons.js'
import { moveRow } from '../internal/array-move.js'
import { Spinner } from '../internal/shadcn/spinner.js'
import { cn } from '../internal/utils.js'
import { useControllableValue } from './control.js'
import { LumiTooltip } from './interactive.js'
import { LumiLightbox } from './media.js'
import { useUiText } from './text.js'
import { acceptLabel, formatFileSize, revoke, useUploadQueue } from './upload-shared.js'

const LONG_PRESS_MS = 350
const DRAG_START_PX = 4
const TOUCH_SLOP_PX = 8
const TILE_GLIDE: KeyframeAnimationOptions = { duration: 200, easing: 'cubic-bezier(0.2, 0, 0, 1)' }
const TRACK_SEPARATOR = /\s+/

interface Point { x: number, y: number }

/** A tile on the move: dragged by a pointer, or picked up from the keyboard. */
interface Sorting {
  key: string
  from: number
  to: number
  mode: 'pointer' | 'keyboard'
}

interface TileDrag {
  /** Where the tile was taken, from its top-left corner. */
  grab: Point
  size: { width: number, height: number }
  /** Centres of the image slots, in the tiles box. */
  slots: Point[]
  /** Top-left of the lifted tile now, in the tiles box. */
  at: Point
}

/** A press on a tile: a mouse drags once it moves, a finger after a long press. */
interface Press {
  key: string
  index: number
  pointerId: number
  start: Point
  touch: boolean
  timer?: ReturnType<typeof setTimeout> | undefined
  drag?: TileDrag | undefined
}

function ProgressRing({ value, label }: { value?: number | undefined, label: string }): ReactElement {
  const circumference = 2 * Math.PI * 15
  const shown = value === undefined ? 0.3 : Math.max(2, Math.min(100, value)) / 100
  return (
    <span data-slot="image-grid-ring" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value} data-indeterminate={value === undefined || undefined}>
      <svg viewBox="0 0 36 36" aria-hidden>
        <circle cx="18" cy="18" r="15" />
        <circle cx="18" cy="18" r="15" strokeDasharray={circumference} strokeDashoffset={circumference * (1 - shown)} />
      </svg>
      {value !== undefined && <span>{`${value}%`}</span>}
    </span>
  )
}

function TileAction({ action, label, tip, onClick, children }: { action: string, label: string, tip: string, onClick: () => void, children: ReactNode }): ReactElement {
  return (
    <LumiTooltip content={tip}>
      <button type="button" data-slot="image-grid-action" data-action={action} aria-label={label} onClick={onClick}>{children}</button>
    </LumiTooltip>
  )
}

interface ImageGridTileProps {
  src: string | undefined
  alt: string | undefined
  name: string
  cover: string | undefined
  order: number
  previewable: boolean
  sortable: boolean
  describedBy: string
  lifted: boolean
  drag: TileDrag | undefined
  tileRef: (node: HTMLElement | null) => void
  surfaceRef: (node: HTMLElement | null) => void
  onPreview: () => void
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void
  onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void
  onBlur: () => void
  onContextMenu: (event: ReactMouseEvent<HTMLElement>) => void
  onCover?: (() => void) | undefined
  onRemove?: (() => void) | undefined
}

function ImageGridTile(props: ImageGridTileProps): ReactElement {
  const { t } = useUiText()
  const { src, alt, name, cover, order, previewable, sortable, describedBy, lifted, drag, onCover, onRemove } = props
  const [broken, setBroken] = useState<string>()
  return (
    <figure
      ref={props.tileRef}
      data-slot="image-grid-tile"
      data-status="done"
      data-dragging={drag ? '' : undefined}
      data-lifted={lifted || undefined}
      style={drag ? { order, width: drag.size.width, height: drag.size.height, transform: `translate3d(${drag.at.x}px, ${drag.at.y}px, 0)` } : { order }}
    >
      {/* Enter previews and Space picks the tile up, so this is not a native button. */}
      <div
        ref={props.surfaceRef}
        role="button"
        tabIndex={previewable || sortable ? 0 : -1}
        data-slot="image-grid-preview"
        aria-label={t('lumi.image.preview', 'Preview {name}', { name })}
        aria-roledescription={sortable ? t('lumi.imageGrid.roleDescription', 'sortable image') : undefined}
        aria-describedby={sortable ? describedBy : undefined}
        aria-haspopup={previewable ? 'dialog' : undefined}
        aria-disabled={!previewable || undefined}
        onClick={props.onPreview}
        onKeyDown={props.onKeyDown}
        onPointerDown={props.onPointerDown}
        onBlur={props.onBlur}
        onContextMenu={props.onContextMenu}
      >
        {broken === src || !src
          ? <span data-slot="image-grid-swatch" role={alt ? 'img' : undefined} aria-label={alt || undefined}><ImageIcon aria-hidden /></span>
          : <img src={src} alt={alt ?? ''} draggable={false} onError={() => setBroken(src)} />}
      </div>
      {cover && <figcaption>{cover}</figcaption>}
      {(onCover || onRemove) && (
        <div data-slot="image-grid-actions">
          {onCover && (
            <TileAction action="cover" label={t('lumi.imageGrid.setCoverName', 'Set {name} as cover', { name })} tip={t('lumi.imageGrid.setCover', 'Set as cover')} onClick={onCover}>
              <StarIcon aria-hidden />
            </TileAction>
          )}
          {onRemove && (
            <TileAction action="remove" label={t('lumi.common.removeItem', 'Remove {name}', { name })} tip={t('lumi.common.remove', 'Remove')} onClick={onRemove}>
              <TrashIcon aria-hidden />
            </TileAction>
          )}
        </div>
      )}
    </figure>
  )
}

/**
 * An image uploader laid out as square tiles over a bound `{ url }[]` list;
 * the first tile is the cover. Files come from the upload tile or a drop and
 * go through the same queue as `LumiUpload`, so each shows its own progress,
 * cancel and retry. Tiles reorder by pointer drag (a long press on touch) or
 * from the keyboard, the way Kanban cards do.
 */
export function LumiImageGrid(props: ImageGridProps & HostProps): ReactElement {
  const { t } = useUiText()
  const { value, defaultValue = [], onChange, onUpload, onUploadFile, onFiles, onCancel, progress, loading, accept = 'image/*', multiple = true, max, maxSize, hint, coverLabel = t('lumi.imageGrid.cover', 'Cover'), addLabel = t('lumi.imageGrid.add', 'Upload image'), name, id, error, disabled, readonly, invalid, ariaLabel, className } = props
  const [images, setImages] = useControllableValue<ImageGridItem[]>(value, defaultValue, onChange)
  const [preview, setPreview] = useState<number>()
  const [sorting, setSorting] = useState<Sorting>()
  const [announcement, setAnnouncement] = useState('')
  const [dropping, setDropping] = useState(false)
  const latest = useRef(images)
  const sortingRef = useRef(sorting)
  const input = useRef<HTMLInputElement>(null)
  const tilesRef = useRef<HTMLDivElement>(null)
  const nodes = useRef(new Map<string, HTMLElement>())
  const surfaces = useRef(new Map<string, HTMLElement>())
  const refs = useRef(new Map<string, (node: HTMLElement | null) => void>())
  const positions = useRef(new Map<string, Point>())
  const press = useRef<Press>(undefined)
  const stopListening = useRef<() => void>(undefined)
  const swallowClick = useRef(false)
  const focusAfter = useRef<{ key: string, index: number }>(undefined)
  const dropDepth = useRef(0)
  const hintId = useId()
  const instructionsId = useId()
  latest.current = images
  sortingRef.current = sorting

  const write = (next: ImageGridItem[]): void => {
    latest.current = next
    setImages(next)
  }
  const queue = useUploadQueue({
    accept,
    maxSize,
    limit: max,
    room: inFlight => max === undefined ? Number.POSITIVE_INFINITY : Math.max(0, max - latest.current.length - inFlight),
    kept: images.map(image => image.url),
    onUpload,
    onUploadFile,
    onCancel,
    onUploaded: urls => write([...latest.current, ...urls.map(url => ({ url }))]),
    onUnsent: (accepted) => {
      if (onFiles) {
        accepted.forEach(item => revoke(item.preview))
        onFiles(accepted.map(item => item.file))
        return
      }
      // Without an upload handler the chosen images stay local previews, so a static page still shows them.
      for (const item of accepted)
        queue.meta.set(item.preview ?? item.file.name, { name: item.file.name, size: item.file.size, type: item.file.type, preview: item.preview })
      write([...latest.current, ...accepted.map(item => ({ url: item.preview ?? item.file.name }))])
    },
  })
  const { pending, meta } = queue

  const count = images.length
  const inFlight = pending.filter(item => item.status === 'uploading').length
  const locked = Boolean(disabled || readonly)
  const unavailable = locked || Boolean(loading) || queue.batchBusy
  const sortable = !locked && count > 1
  const canAdd = !readonly && (max === undefined || count + inFlight < max)
  const keys = images.map((item, index) => `${item.url}#${images.slice(0, index).filter(other => other.url === item.url).length}`)
  const indices = keys.map((_, index) => index)
  const order = sorting ? moveRow(indices, sorting.from, sorting.to) : indices
  const drag = sorting?.mode === 'pointer' ? press.current?.drag : undefined

  const nameOf = (index: number): string => {
    const item = images[index]
    return item?.alt || (item && meta.get(item.url)?.name) || t('lumi.imageGrid.image', 'image {index}', { index: index + 1 })
  }
  const positionText = (index: number): string => t('lumi.imageGrid.position', 'Position {position} of {total}.', { position: index + 1, total: count })
  const refFor = (map: Map<string, HTMLElement>, kind: string, key: string): ((node: HTMLElement | null) => void) => {
    const id = `${kind}:${key}`
    let ref = refs.current.get(id)
    if (!ref) {
      ref = (node) => {
        if (node)
          map.set(key, node)
        else map.delete(key)
      }
      refs.current.set(id, ref)
    }
    return ref
  }
  const sortTo = (next: Sorting | undefined): void => {
    sortingRef.current = next
    setSorting(next)
  }
  const move = (from: number, to: number): void => {
    if (from !== to)
      write(moveRow(latest.current, from, to))
  }
  /** Ends a move: a drop keeps the new place, anything else puts the tile back. */
  const finishSort = (drop: boolean): void => {
    const active = sortingRef.current
    if (!active)
      return
    sortTo(undefined)
    const itemName = nameOf(active.from)
    if (active.mode === 'keyboard')
      focusAfter.current = { key: active.key, index: drop ? active.to : active.from }
    if (drop && active.to !== active.from) {
      move(active.from, active.to)
      setAnnouncement(t('lumi.imageGrid.moved', 'Moved {name} to position {position} of {total}.', { name: itemName, position: active.to + 1, total: count }))
      return
    }
    const stays = t('lumi.imageGrid.stays', '{name} stays at position {position} of {total}.', { name: itemName, position: active.from + 1, total: count })
    setAnnouncement(drop ? stays : `${t('lumi.imageGrid.cancelled', 'Move cancelled.')} ${stays}`)
  }
  const openPreview = (index: number): void => {
    if (!disabled)
      setPreview(index)
  }
  const remove = (index: number): void => {
    const neighbour = keys[index + 1] ?? keys[index - 1]
    if (neighbour)
      focusAfter.current = { key: neighbour, index: keys[index + 1] ? index : index - 1 }
    write(latest.current.filter((_, itemIndex) => itemIndex !== index))
  }
  const makeCover = (index: number): void => {
    focusAfter.current = { key: keys[index]!, index: 0 }
    move(index, 0)
    setAnnouncement(t('lumi.imageGrid.madeCover', '{name} is now the cover.', { name: nameOf(index) }))
  }

  const columns = (): number => {
    const template = tilesRef.current ? getComputedStyle(tilesRef.current).gridTemplateColumns : ''
    return template && template !== 'none' ? template.trim().split(TRACK_SEPARATOR).length : 1
  }
  const onTileKeyDown = (event: KeyboardEvent<HTMLElement>, index: number): void => {
    const active = sortingRef.current
    if (active?.mode !== 'keyboard' || active.from !== index) {
      if (event.key === 'Enter' || (event.key === ' ' && !sortable)) {
        event.preventDefault()
        openPreview(index)
      }
      else if (event.key === ' ' && !active) {
        event.preventDefault()
        sortTo({ key: keys[index]!, from: index, to: index, mode: 'keyboard' })
        setAnnouncement(`${t('lumi.imageGrid.picked', 'Picked up {name}.', { name: nameOf(index) })} ${positionText(index)}`)
      }
      return
    }
    const across = tilesRef.current && getComputedStyle(tilesRef.current).direction === 'rtl' ? -1 : 1
    const steps: Record<string, number> = { ArrowLeft: -across, ArrowRight: across, ArrowUp: -columns(), ArrowDown: columns() }
    if (Object.hasOwn(steps, event.key) || event.key === 'Home' || event.key === 'End') {
      event.preventDefault()
      const to = event.key === 'Home' ? 0 : event.key === 'End' ? count - 1 : active.to + steps[event.key]!
      if (to < 0 || to >= count || to === active.to)
        return
      sortTo({ ...active, to })
      setAnnouncement(positionText(to))
    }
    else if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault()
      finishSort(true)
    }
    else if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      finishSort(false)
    }
  }
  const onTileBlur = (): void => {
    if (sortingRef.current?.mode !== 'keyboard')
      return
    // A reorder can move the focused node for a moment; only a real departure cancels.
    setTimeout(() => {
      const active = sortingRef.current
      if (active?.mode === 'keyboard' && document.activeElement !== surfaces.current.get(active.key))
        finishSort(false)
    }, 0)
  }

  const release = (): void => {
    if (press.current?.timer)
      clearTimeout(press.current.timer)
    press.current = undefined
    stopListening.current?.()
    stopListening.current = undefined
  }
  // Window listeners outlive a render, so they call through to the latest handlers.
  const track = useRef({ begin: (_press: Press): void => {}, move: (_event: PointerEvent): void => {}, end: (_cancelled: boolean): void => {} })
  track.current = {
    begin: (current) => {
      const box = tilesRef.current
      const node = nodes.current.get(current.key)
      if (!box || !node || press.current !== current)
        return
      const rect = box.getBoundingClientRect()
      const origin = { x: node.offsetLeft, y: node.offsetTop }
      current.drag = {
        grab: { x: current.start.x - rect.left - origin.x, y: current.start.y - rect.top - origin.y },
        size: { width: node.offsetWidth, height: node.offsetHeight },
        slots: keys.map((key) => {
          const slot = nodes.current.get(key)
          return slot ? { x: slot.offsetLeft + slot.offsetWidth / 2, y: slot.offsetTop + slot.offsetHeight / 2 } : origin
        }),
        at: origin,
      }
      sortTo({ key: current.key, from: current.index, to: current.index, mode: 'pointer' })
      setAnnouncement(`${t('lumi.imageGrid.picked', 'Picked up {name}.', { name: nameOf(current.index) })} ${positionText(current.index)}`)
    },
    move: (event) => {
      const current = press.current
      if (!current || event.pointerId !== current.pointerId)
        return
      if (!current.drag) {
        const distance = Math.hypot(event.clientX - current.start.x, event.clientY - current.start.y)
        // A finger that moves before the long press ends is scrolling the page.
        if (current.touch) {
          if (distance > TOUCH_SLOP_PX)
            release()
          return
        }
        if (distance < DRAG_START_PX)
          return
        track.current.begin(current)
      }
      const box = tilesRef.current
      const lifted = current.drag
      if (!box || !lifted)
        return
      const rect = box.getBoundingClientRect()
      lifted.at = { x: event.clientX - rect.left - lifted.grab.x, y: event.clientY - rect.top - lifted.grab.y }
      const node = nodes.current.get(current.key)
      if (node)
        node.style.transform = `translate3d(${lifted.at.x}px, ${lifted.at.y}px, 0)`
      const centre = { x: lifted.at.x + lifted.size.width / 2, y: lifted.at.y + lifted.size.height / 2 }
      const distances = lifted.slots.map(slot => Math.hypot(slot.x - centre.x, slot.y - centre.y))
      const to = distances.indexOf(Math.min(...distances))
      const active = sortingRef.current
      if (active && to >= 0 && active.to !== to)
        sortTo({ ...active, to })
    },
    end: (cancelled) => {
      const current = press.current
      release()
      if (!current?.drag)
        return
      // The tile glides from where it was let go into its slot.
      positions.current.set(current.key, current.drag.at)
      swallowClick.current = true
      setTimeout(() => {
        swallowClick.current = false
      }, 0)
      finishSort(!cancelled)
    },
  }
  const onTilePointerDown = (event: ReactPointerEvent<HTMLElement>, index: number): void => {
    if (!sortable || sortingRef.current || press.current || !event.isPrimary || event.button !== 0)
      return
    const current: Press = { key: keys[index]!, index, pointerId: event.pointerId, start: { x: event.clientX, y: event.clientY }, touch: event.pointerType === 'touch' }
    press.current = current
    if (current.touch)
      current.timer = setTimeout(() => track.current.begin(current), LONG_PRESS_MS)
    const onMove = (next: PointerEvent): void => track.current.move(next)
    const onUp = (next: PointerEvent): void => {
      if (next.pointerId === current.pointerId)
        track.current.end(false)
    }
    const onCancel = (next: PointerEvent): void => {
      if (next.pointerId === current.pointerId)
        track.current.end(true)
    }
    const onEscape = (next: globalThis.KeyboardEvent): void => {
      if (next.key !== 'Escape' || !current.drag)
        return
      next.preventDefault()
      next.stopPropagation()
      track.current.end(true)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onCancel)
    window.addEventListener('keydown', onEscape, true)
    stopListening.current = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onCancel)
      window.removeEventListener('keydown', onEscape, true)
    }
  }

  useEffect(() => {
    const box = tilesRef.current
    // Registered up front and not passive: Safari only lets a touchmove listener
    // that existed before the touch began keep a dragging finger from scrolling.
    const hold = (event: TouchEvent): void => {
      if (press.current?.drag)
        event.preventDefault()
    }
    box?.addEventListener('touchmove', hold, { passive: false })
    return () => {
      box?.removeEventListener('touchmove', hold)
      stopListening.current?.()
    }
  }, [])

  // Tiles that change place glide from where they were (FLIP); the lifted one follows the pointer instead.
  const layout = [order.map(index => keys[index]).join('|'), sorting?.mode, pending.map(item => item.id).join('|'), canAdd].join('/')
  useLayoutEffect(() => {
    const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
    const lifted = sortingRef.current?.mode === 'pointer' ? sortingRef.current.key : undefined
    const next = new Map<string, Point>()
    for (const [key, node] of nodes.current) {
      const now = { x: node.offsetLeft, y: node.offsetTop }
      next.set(key, now)
      const before = positions.current.get(key)
      if (key === lifted || still || !before || typeof node.animate !== 'function')
        continue
      const dx = before.x - now.x
      const dy = before.y - now.y
      if (Math.abs(dx) >= 1 || Math.abs(dy) >= 1)
        node.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], TILE_GLIDE)
    }
    positions.current = next
  }, [layout])
  // Committing an order moves DOM nodes, which drops focus; give it back to the tile that moved.
  useLayoutEffect(() => {
    const target = focusAfter.current
    if (!target)
      return
    const node = surfaces.current.get(target.key)
    if (node && document.activeElement !== node)
      node.focus()
    if (!node || keys[target.index] === target.key)
      focusAfter.current = undefined
  })

  const handleFiles = (list: FileList | File[] | null): void => {
    const selected = Array.from(list ?? [])
    if (input.current)
      input.current.value = ''
    if (!unavailable && selected.length)
      queue.add(multiple ? selected : selected.slice(0, 1))
  }
  const open = (): void => {
    if (!unavailable)
      input.current?.click()
  }
  const carriesFiles = (event: DragEvent): boolean => Array.from(event.dataTransfer?.types ?? []).includes('Files')
  const dropHandlers = {
    onDragEnter: (event: DragEvent) => {
      if (!carriesFiles(event))
        return
      event.preventDefault()
      dropDepth.current += 1
      if (!unavailable)
        setDropping(true)
    },
    onDragOver: (event: DragEvent) => {
      if (!carriesFiles(event))
        return
      event.preventDefault()
      event.dataTransfer.dropEffect = unavailable ? 'none' : 'copy'
    },
    onDragLeave: (event: DragEvent) => {
      if (!carriesFiles(event))
        return
      dropDepth.current = Math.max(0, dropDepth.current - 1)
      if (!dropDepth.current)
        setDropping(false)
    },
    onDrop: (event: DragEvent) => {
      if (!carriesFiles(event))
        return
      event.preventDefault()
      dropDepth.current = 0
      setDropping(false)
      handleFiles(event.dataTransfer.files)
    },
  }

  const types = acceptLabel(accept, t)
  const sizeLabel = maxSize === undefined ? undefined : formatFileSize(maxSize)
  const generatedHint = sizeLabel
    ? types ? t('lumi.upload.hintTypesSize', '{types} up to {size}', { types, size: sizeLabel }) : t('lumi.upload.hintSize', 'Up to {size}', { size: sizeLabel })
    : accept === 'image/*' ? undefined : types
  const hintText = hint ?? generatedHint
  const gallery = images.map(item => ({ url: meta.get(item.url)?.preview ?? item.url, alt: item.alt }))

  const pendingTile = (item: PendingFile, position: number): ReactElement => {
    const fileLabel = item.file.name
    const uploading = item.status === 'uploading'
    const percent = item.progress ?? progress
    // Once every byte is sent the server may still be working, so 100% reads as processing.
    const sent = percent !== undefined && percent >= 100
    return (
      <div key={item.id} ref={refFor(nodes.current, 'node', item.id)} data-slot="image-grid-tile" data-status={item.status} title={fileLabel} style={{ order: position }}>
        {uploading && item.preview && <img src={item.preview} alt="" draggable={false} />}
        {uploading
          ? (
              <div data-slot="image-grid-progress">
                <ProgressRing value={sent ? undefined : percent} label={t('lumi.upload.uploadingName', 'Uploading {name}', { name: fileLabel })} />
                {sent && <span data-slot="image-grid-progress-label">{t('lumi.upload.processing', 'Processing…')}</span>}
              </div>
            )
          : (
              <div data-slot="image-grid-failed">
                <AlertCircleIcon aria-hidden />
                <span role="alert" data-slot="image-grid-failed-text" title={item.error}>{item.error}</span>
                {!item.refused && (
                  <button type="button" data-slot="image-grid-retry" disabled={unavailable} aria-label={t('lumi.upload.retryName', 'Retry {name}', { name: fileLabel })} onClick={() => queue.retry(item)}>
                    <RefreshIcon aria-hidden />
                    {t('lumi.upload.retry', 'Retry')}
                  </button>
                )}
              </div>
            )}
        {(!uploading || item.controller || onCancel) && (
          <div data-slot="image-grid-actions">
            {uploading
              ? (
                  <TileAction action="cancel" label={t('lumi.upload.cancelName', 'Cancel upload of {name}', { name: fileLabel })} tip={t('lumi.upload.cancel', 'Cancel upload')} onClick={() => queue.cancel(item)}>
                    <XIcon aria-hidden />
                  </TileAction>
                )
              : (
                  <TileAction action="dismiss" label={t('lumi.upload.dismissName', 'Dismiss {name}', { name: fileLabel })} tip={t('lumi.upload.dismiss', 'Dismiss')} onClick={() => queue.dismiss([item.id])}>
                    <XIcon aria-hidden />
                  </TileAction>
                )}
          </div>
        )}
      </div>
    )
  }

  return (
    <div
      id={id}
      className={cn('min-w-0', className)}
      role="group"
      aria-label={ariaLabel ?? props['aria-label']}
      aria-describedby={props['aria-describedby']}
      data-slot="image-grid"
      data-invalid={invalid || undefined}
      data-disabled={disabled || undefined}
      data-sorting={sorting?.mode}
      data-dropping={dropping || undefined}
      data-testid={props['data-testid']}
      {...(locked ? {} : dropHandlers)}
    >
      {name && <input type="hidden" name={name} value={JSON.stringify(images)} disabled={disabled} />}
      {!readonly && <input ref={input} className="sr-only" type="file" tabIndex={-1} accept={accept} multiple={multiple} disabled={unavailable} aria-hidden onChange={event => handleFiles(event.target.files)} />}
      {sortable && <p id={instructionsId} className="sr-only">{t('lumi.imageGrid.instructions', 'Press Enter to preview. Press Space to pick up an image, the arrow keys to move it, then Space to drop or Escape to cancel.')}</p>}
      <div ref={tilesRef} data-slot="image-grid-tiles">
        {images.map((item, index) => {
          const key = keys[index]!
          const position = order.indexOf(index)
          return (
            <ImageGridTile
              // Tiles hold their load state, so a move or a removal must not remount the rest.
              key={key}
              src={meta.get(item.url)?.preview ?? item.thumbnail ?? item.url}
              alt={item.alt}
              name={nameOf(index)}
              cover={position === 0 ? coverLabel : undefined}
              order={position}
              previewable={!disabled}
              sortable={sortable}
              describedBy={instructionsId}
              lifted={sorting?.mode === 'keyboard' && sorting.from === index}
              drag={sorting?.mode === 'pointer' && sorting.from === index ? drag : undefined}
              tileRef={refFor(nodes.current, 'node', key)}
              surfaceRef={refFor(surfaces.current, 'surface', key)}
              onPreview={() => !swallowClick.current && openPreview(index)}
              onKeyDown={event => onTileKeyDown(event, index)}
              onPointerDown={event => onTilePointerDown(event, index)}
              onBlur={onTileBlur}
              onContextMenu={(event) => {
                if (press.current)
                  event.preventDefault()
              }}
              onCover={!locked && index > 0 ? () => makeCover(index) : undefined}
              onRemove={locked ? undefined : () => remove(index)}
            />
          )
        })}
        {drag && sorting && <div ref={refFor(nodes.current, 'node', 'placeholder')} data-slot="image-grid-placeholder" aria-hidden style={{ order: sorting.to }} />}
        {pending.map((item, index) => pendingTile(item, count + index))}
        {canAdd && (
          <button
            ref={refFor(nodes.current, 'node', 'add')}
            type="button"
            data-slot="image-grid-add"
            disabled={unavailable}
            aria-describedby={hintText ? hintId : undefined}
            aria-invalid={invalid || undefined}
            style={{ order: count + pending.length }}
            onClick={open}
          >
            <span data-slot="image-grid-add-icon" aria-hidden>{loading || queue.batchBusy ? <Spinner /> : <UploadIcon />}</span>
            {addLabel}
          </button>
        )}
      </div>
      {(hintText || max !== undefined) && (
        <div data-slot="image-grid-meta">
          <span id={hintId} data-slot="upload-hint">{hintText}</span>
          {max !== undefined && (
            <span data-slot="image-grid-count">
              <span aria-hidden>{`${count}/${max}`}</span>
              <span className="sr-only">{t('lumi.imageGrid.count', '{count} of {max} images', { count, max })}</span>
            </span>
          )}
        </div>
      )}
      {error && <p role="alert" data-slot="image-grid-error">{error}</p>}
      {!locked && <p role="status" aria-live="assertive" className="sr-only" data-slot="image-grid-announcer">{announcement}</p>}
      <LumiLightbox items={gallery} open={preview !== undefined} index={preview ?? 0} loop onOpenChange={open => !open && setPreview(undefined)} onIndexChange={setPreview} />
    </div>
  )
}
