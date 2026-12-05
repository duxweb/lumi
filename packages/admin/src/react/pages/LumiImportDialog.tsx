import type { ReactElement, ReactNode } from 'react'
import { useToast } from '@duxweb/lumi'
import {
  LumiBadge,
  LumiButton,
  LumiDialog,
  LumiEmpty,
  LumiIcon,
  LumiTooltip,
  useUiText,
} from '@duxweb/lumi-ui'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

export type LumiImportQueueStatus = 'queued' | 'running' | 'done' | 'failed'

export interface LumiImportQueueItem<TPayload = unknown> {
  id: string
  label: string
  meta?: string
  icon?: string
  file?: File
  payload?: TPayload
  status: LumiImportQueueStatus
  progress: number
  error?: string
  result?: unknown
}

export interface LumiImportNewItem<TPayload = unknown> {
  id?: string
  label: string
  meta?: string
  icon?: string
  payload?: TPayload
}

export interface LumiImportSidebarContext {
  mode: string
  disabled: boolean
  items: readonly LumiImportQueueItem[]
  addItems: (items: readonly LumiImportNewItem[]) => number
  clearItems: () => void
}

export interface LumiImportProcessContext {
  mode: string
  item: LumiImportQueueItem
  file?: File
  payload?: unknown
  signal: AbortSignal
  onProgress: (percent: number) => void
}

export interface LumiImportMode {
  key: string
  label: string
  icon?: string
  /** 'file' shows a drag-and-drop/file-picker queue; 'items' shows a non-upload task queue. */
  kind?: 'file' | 'items'
  accept?: string
  acceptHint?: string
  maxFileSize?: number
  maxFiles?: number
  dropTitle?: string
  compactDropLabel?: string
  emptyTitle?: string
  emptyDescription?: string
  confirmLabel?: string
  renderSidebar?: (ctx: LumiImportSidebarContext) => ReactNode
  onProcessItem: (ctx: LumiImportProcessContext) => Promise<unknown>
}

export interface LumiImportDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title?: string
  /** Registered import modes. When >= 2 modes are provided, a clean tab bar switches between them. */
  modes?: readonly LumiImportMode[]
  defaultMode?: string
  mode?: string
  onModeChange?: (mode: string) => void
  /** Concurrent worker count (1..4). Defaults to 2. */
  concurrency?: number
  autoCloseOnSuccess?: boolean
  onComplete?: (summary: { mode: string, done: LumiImportQueueItem[], failed: LumiImportQueueItem[] }) => void

  // Single-mode shorthand props (used when `modes` is omitted).
  kind?: 'file' | 'items'
  accept?: string
  acceptHint?: string
  maxFileSize?: number
  maxFiles?: number
  dropTitle?: string
  compactDropLabel?: string
  emptyTitle?: string
  emptyDescription?: string
  confirmLabel?: string
  renderSidebar?: (ctx: LumiImportSidebarContext) => ReactNode
  onProcessItem?: (ctx: LumiImportProcessContext) => Promise<unknown>
}

function formatBytes(n: number): string {
  const v = Number(n) || 0
  if (v >= 1024 * 1024)
    return `${(v / (1024 * 1024)).toFixed(1)} MB`
  if (v >= 1024)
    return `${(v / 1024).toFixed(1)} KB`
  return `${v} B`
}

function matchesAccept(file: File, accept?: string): boolean {
  if (!accept || !accept.trim())
    return true
  const tokens = accept.split(',').map(s => s.trim().toLowerCase()).filter(Boolean)
  if (tokens.length === 0)
    return true
  const name = file.name.toLowerCase()
  const mime = (file.type || '').toLowerCase()
  return tokens.some((token) => {
    if (token === '*' || token === '*/*')
      return true
    if (token.startsWith('.'))
      return name.endsWith(token)
    if (token.endsWith('/*'))
      return mime.startsWith(token.slice(0, -1))
    return mime === token
  })
}

let seqCounter = 0
function nextId(prefix: string): string {
  seqCounter += 1
  return `${prefix}-${Date.now()}-${seqCounter}`
}

/**
 * Reusable two-pane Batch Import / Queue Processing Modal.
 * Left sidebar hosts per-mode parameter forms; right panel manages drag-and-drop
 * file uploads or non-file batch task queues with concurrency, progress, cancel,
 * and per-item / batch retry.
 */
export function LumiImportDialog({
  open,
  onOpenChange,
  title,
  modes,
  defaultMode,
  mode: controlledMode,
  onModeChange,
  concurrency = 2,
  autoCloseOnSuccess = false,
  onComplete,
  kind = 'file',
  accept,
  acceptHint,
  maxFileSize,
  maxFiles = 50,
  dropTitle,
  compactDropLabel,
  emptyTitle,
  emptyDescription,
  confirmLabel,
  renderSidebar,
  onProcessItem,
}: LumiImportDialogProps): ReactElement {
  const { t } = useUiText()
  const toast = useToast()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const resolvedModes = useMemo<readonly LumiImportMode[]>(() => {
    if (modes && modes.length > 0)
      return modes
    return [{
      key: 'default',
      label: t('lumi.import.title', 'Batch import'),
      kind,
      accept,
      acceptHint,
      maxFileSize,
      maxFiles,
      dropTitle,
      compactDropLabel,
      emptyTitle,
      emptyDescription,
      confirmLabel,
      renderSidebar,
      onProcessItem: onProcessItem ?? (async () => {}),
    }]
  }, [modes, kind, accept, acceptHint, maxFileSize, maxFiles, dropTitle, compactDropLabel, emptyTitle, emptyDescription, confirmLabel, renderSidebar, onProcessItem, t])

  const [internalMode, setInternalMode] = useState<string>(() => defaultMode || resolvedModes[0]?.key || 'default')
  const activeModeKey = controlledMode ?? internalMode
  const activeMode = useMemo(
    () => resolvedModes.find(m => m.key === activeModeKey) ?? resolvedModes[0]!,
    [resolvedModes, activeModeKey],
  )
  const activeKind = activeMode.kind ?? 'file'

  const [queues, setQueues] = useState<Record<string, LumiImportQueueItem[]>>({})
  const [running, setRunning] = useState(false)
  const [dragging, setDragging] = useState(false)

  const runningRef = useRef(false)
  const stoppedRef = useRef(false)
  const controllersRef = useRef<Map<string, AbortController>>(new Map())
  const prevOpenRef = useRef(open)

  // Reset queues cleanly when re-opening the modal while idle.
  useEffect(() => {
    if (open && !prevOpenRef.current && !runningRef.current) {
      setQueues({})
      setDragging(false)
      if (!controlledMode && defaultMode)
        setInternalMode(defaultMode)
    }
    prevOpenRef.current = open
  }, [open, controlledMode, defaultMode])

  const items = queues[activeMode.key] ?? []

  const setModeItems = useCallback((modeKey: string, updater: (prev: LumiImportQueueItem[]) => LumiImportQueueItem[]) => {
    setQueues(prev => ({
      ...prev,
      [modeKey]: updater(prev[modeKey] ?? []),
    }))
  }, [])

  const addItems = useCallback((incoming: readonly LumiImportNewItem[]): number => {
    if (!incoming || incoming.length === 0)
      return 0
    const limit = activeMode.maxFiles ?? maxFiles ?? 50
    let added = 0
    setModeItems(activeMode.key, (prev) => {
      const seen = new Set(prev.map(i => i.id))
      const next = [...prev]
      for (const raw of incoming) {
        if (next.length >= limit)
          break
        const id = raw.id || nextId('item')
        if (seen.has(id))
          continue
        seen.add(id)
        next.push({
          id,
          label: raw.label,
          meta: raw.meta,
          icon: raw.icon,
          payload: raw.payload,
          status: 'queued',
          progress: 0,
        })
        added += 1
      }
      return next
    })
    return added
  }, [activeMode.key, activeMode.maxFiles, maxFiles, setModeItems])

  const addFiles = useCallback((fileList: FileList | File[] | null) => {
    const incoming = Array.from(fileList ?? [])
    if (incoming.length === 0)
      return
    const limit = activeMode.maxFiles ?? maxFiles ?? 50
    const sizeLimit = activeMode.maxFileSize ?? maxFileSize
    const acceptRule = activeMode.accept ?? accept
    let rejectedType = 0
    let rejectedSize = 0
    let rejectedLimit = 0

    setModeItems(activeMode.key, (prev) => {
      const seen = new Set(prev.map(i => i.id))
      const next = [...prev]
      for (const file of incoming) {
        if (!matchesAccept(file, acceptRule)) {
          rejectedType += 1
          continue
        }
        if (sizeLimit && file.size > sizeLimit) {
          rejectedSize += 1
          continue
        }
        const id = `${file.name}:${file.size}:${file.lastModified}`
        if (seen.has(id))
          continue
        if (next.length >= limit) {
          rejectedLimit += 1
          continue
        }
        seen.add(id)
        next.push({
          id,
          label: file.name,
          meta: formatBytes(file.size),
          icon: 'file-02',
          file,
          status: 'queued',
          progress: 0,
        })
      }
      return next
    })

    if (rejectedType > 0)
      toast.open({ tone: 'warning', message: t('lumi.import.invalidType', 'Skipped {count} unsupported file(s)', { count: rejectedType }) })
    if (rejectedSize > 0 && sizeLimit)
      toast.open({ tone: 'warning', message: t('lumi.import.fileTooLarge', 'Skipped {count} file(s) exceeding {limit}', { count: rejectedSize, limit: formatBytes(sizeLimit) }) })
    if (rejectedLimit > 0)
      toast.open({ tone: 'warning', message: t('lumi.import.maxFilesReached', 'Maximum {limit} items per batch', { limit }) })
  }, [activeMode.key, activeMode.maxFiles, activeMode.maxFileSize, activeMode.accept, maxFiles, maxFileSize, accept, setModeItems, toast, t])

  const clearItems = useCallback(() => {
    if (runningRef.current)
      return
    setModeItems(activeMode.key, () => [])
  }, [activeMode.key, setModeItems])

  const clearDone = useCallback(() => {
    setModeItems(activeMode.key, prev => prev.filter(i => i.status !== 'done'))
  }, [activeMode.key, setModeItems])

  const removeItem = useCallback((id: string) => {
    setModeItems(activeMode.key, prev => prev.filter(i => i.id !== id))
  }, [activeMode.key, setModeItems])

  const cancelItem = useCallback((id: string) => {
    controllersRef.current.get(id)?.abort()
  }, [])

  const stopQueue = useCallback(() => {
    stoppedRef.current = true
    for (const ctrl of controllersRef.current.values())
      ctrl.abort()
  }, [])

  const runItems = useCallback(async (targetIds: readonly string[]) => {
    if (runningRef.current || targetIds.length === 0)
      return
    const modeKey = activeMode.key
    const snapshot = (queues[modeKey] ?? []).filter(i => targetIds.includes(i.id))
    if (snapshot.length === 0)
      return

    runningRef.current = true
    stoppedRef.current = false
    setRunning(true)

    const targetSet = new Set(targetIds)
    setModeItems(modeKey, prev => prev.map(i => (
      targetSet.has(i.id) ? { ...i, status: 'queued', progress: 0, error: undefined } : i
    )))

    const pending = [...snapshot]
    const workerCount = Math.max(1, Math.min(4, Number(concurrency) || 2))
    const doneList: LumiImportQueueItem[] = []
    const failedList: LumiImportQueueItem[] = []

    const worker = async (): Promise<void> => {
      while (!stoppedRef.current) {
        const current = pending.shift()
        if (!current)
          return
        const controller = new AbortController()
        controllersRef.current.set(current.id, controller)

        setModeItems(modeKey, prev => prev.map(i => (
          i.id === current.id ? { ...i, status: 'running', progress: 0, error: undefined } : i
        )))

        try {
          const result = await activeMode.onProcessItem({
            mode: modeKey,
            item: current,
            file: current.file,
            payload: current.payload,
            signal: controller.signal,
            onProgress: (percent) => {
              const clamped = Math.max(0, Math.min(100, Math.round(percent)))
              setModeItems(modeKey, prev => prev.map(i => (
                i.id === current.id && i.status === 'running' ? { ...i, progress: clamped } : i
              )))
            },
          })
          const finished: LumiImportQueueItem = { ...current, status: 'done', progress: 100, result, error: undefined }
          doneList.push(finished)
          setModeItems(modeKey, prev => prev.map(i => (i.id === current.id ? finished : i)))
        }
        catch (err) {
          const aborted = controller.signal.aborted
          const message = aborted
            ? t('lumi.import.canceled', 'Canceled')
            : (err instanceof Error ? err.message : String(err || t('lumi.import.failed', 'Failed')))
          const failed: LumiImportQueueItem = {
            ...current,
            status: aborted && stoppedRef.current ? 'queued' : 'failed',
            progress: 0,
            error: aborted && stoppedRef.current ? undefined : message,
          }
          if (failed.status === 'failed')
            failedList.push(failed)
          setModeItems(modeKey, prev => prev.map(i => (i.id === current.id ? failed : i)))
        }
        finally {
          controllersRef.current.delete(current.id)
        }
      }
    }

    await Promise.all(Array.from({ length: Math.min(workerCount, pending.length) }, () => worker()))

    runningRef.current = false
    setRunning(false)

    if (doneList.length > 0 || failedList.length > 0) {
      onComplete?.({ mode: modeKey, done: doneList, failed: failedList })
    }
    if (autoCloseOnSuccess && !stoppedRef.current && failedList.length === 0 && doneList.length > 0) {
      onOpenChange(false)
    }
  }, [activeMode, queues, concurrency, setModeItems, onComplete, autoCloseOnSuccess, onOpenChange, t])

  const queuedItems = items.filter(i => i.status === 'queued')
  const doneItems = items.filter(i => i.status === 'done')
  const failedItems = items.filter(i => i.status === 'failed')

  const handleStart = (): void => {
    void runItems(queuedItems.map(i => i.id))
  }

  const handleRetryFailed = (): void => {
    void runItems(failedItems.map(i => i.id))
  }

  const handleRetryOne = (id: string): void => {
    void runItems([id])
  }

  const switchMode = (nextKey: string): void => {
    if (running || nextKey === activeMode.key)
      return
    if (controlledMode === undefined)
      setInternalMode(nextKey)
    onModeChange?.(nextKey)
  }

  const hasSidebar = Boolean(activeMode.renderSidebar)

  const footerStart = (
    <div className="lumi-import-dialog__summary">
      {items.length === 0
        ? <span>{t('lumi.import.noItems', 'No items queued')}</span>
        : (
            <>
              <span>{t('lumi.import.totalCount', '{count} total', { count: items.length })}</span>
              {doneItems.length > 0 && <span className="text-success">{t('lumi.import.doneCount', '{count} done', { count: doneItems.length })}</span>}
              {failedItems.length > 0 && <span className="text-error">{t('lumi.import.failedCount', '{count} failed', { count: failedItems.length })}</span>}
            </>
          )}
    </div>
  )

  const allCompleted = items.length > 0 && queuedItems.length === 0 && failedItems.length === 0 && !running

  const footerEnd = (
    <div className="flex items-center gap-2">
      {!running && failedItems.length > 0 && (
        <LumiButton
          icon="refresh"
          appearance="outline"
          label={t('lumi.import.retryFailed', 'Retry failed')}
          onClick={handleRetryFailed}
        />
      )}
      {running
        ? (
            <LumiButton
              appearance="outline"
              label={t('lumi.import.stop', 'Stop')}
              onClick={stopQueue}
            />
          )
        : (
            <LumiButton
              appearance="outline"
              label={t('lumi.common.cancel', 'Cancel')}
              onClick={() => onOpenChange(false)}
            />
          )}
      {allCompleted
        ? (
            <LumiButton
              appearance="solid"
              label={t('lumi.import.finish', 'Done')}
              onClick={() => onOpenChange(false)}
            />
          )
        : (
            <LumiButton
              icon={activeKind === 'file' ? 'upload' : 'play'}
              appearance="solid"
              loading={running}
              disabled={running || queuedItems.length === 0}
              label={running
                ? t('lumi.import.processing', 'Processing…')
                : (activeMode.confirmLabel ?? t('lumi.import.start', 'Start import'))}
              onClick={handleStart}
            />
          )}
    </div>
  )

  return (
    <LumiDialog
      open={open}
      onOpenChange={(next) => { if (!running) onOpenChange(next) }}
      size="xl"
      className="lumi-import-dialog"
      title={title ?? t('lumi.import.title', 'Batch import')}
      loading={running}
      footerStart={footerStart}
      footerEnd={footerEnd}
    >
      <div className="lumi-import-dialog__shell">
        {resolvedModes.length > 1 && (
          <div className="lumi-import-dialog__tabs" role="tablist" aria-label={title ?? t('lumi.import.title', 'Batch import')}>
            {resolvedModes.map(m => (
              <button
                key={m.key}
                type="button"
                role="tab"
                className="lumi-import-dialog__tab"
                aria-selected={m.key === activeMode.key}
                data-active={m.key === activeMode.key ? '' : undefined}
                disabled={running}
                onClick={() => switchMode(m.key)}
              >
                {m.icon && <LumiIcon name={m.icon} size={15} />}
                <span>{m.label}</span>
              </button>
            ))}
          </div>
        )}

        <div className="lumi-import-dialog__body" data-sidebar={hasSidebar ? 'yes' : 'no'}>
          {hasSidebar && (
            <aside className="lumi-import-dialog__sidebar">
              <div className="lumi-import-dialog__sidebar-fields">
                {activeMode.renderSidebar?.({
                  mode: activeMode.key,
                  disabled: running,
                  items,
                  addItems,
                  clearItems,
                })}
              </div>
              {running && (
                <p className="lumi-import-dialog__locked">
                  {t('lumi.import.optionsLocked', 'Options are locked while processing')}
                </p>
              )}
            </aside>
          )}

          <div className="lumi-import-dialog__main">
            {activeKind === 'file' && (
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept={activeMode.accept}
                hidden
                onChange={(e) => {
                  addFiles(e.target.files)
                  e.target.value = ''
                }}
              />
            )}

            {activeKind === 'file' && items.length === 0 && (
              <div
                className="lumi-import-dialog__dropzone"
                data-dragging={dragging ? 'true' : undefined}
                onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault()
                  setDragging(false)
                  if (!running)
                    addFiles(e.dataTransfer?.files ?? null)
                }}
                onClick={() => { if (!running) fileInputRef.current?.click() }}
              >
                <span className="lumi-import-dialog__dropicon" aria-hidden>
                  <LumiIcon name="upload" size={20} />
                </span>
                <p className="lumi-import-dialog__droptitle">
                  {activeMode.dropTitle ?? t('lumi.import.dropTitle', 'Drop files here or click to browse')}
                </p>
                {activeMode.acceptHint && (
                  <p className="lumi-import-dialog__drophint">{activeMode.acceptHint}</p>
                )}
                <span onClick={e => e.stopPropagation()}>
                  <LumiButton
                    icon="upload"
                    appearance="outline"
                    label={t('lumi.import.chooseFiles', 'Choose files')}
                    disabled={running}
                    onClick={() => {
                      if (!running)
                        fileInputRef.current?.click()
                    }}
                  />
                </span>
              </div>
            )}

            {activeKind === 'file' && items.length > 0 && (
              <div
                className="lumi-import-dialog__dropbar"
                data-dragging={dragging ? 'true' : undefined}
                onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault()
                  setDragging(false)
                  if (!running)
                    addFiles(e.dataTransfer?.files ?? null)
                }}
                onClick={() => { if (!running) fileInputRef.current?.click() }}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <LumiIcon name="upload" size={15} />
                  <span className="truncate text-sm text-foreground">
                    {activeMode.compactDropLabel ?? t('lumi.import.dropMore', 'Drop more files or click to add')}
                  </span>
                </div>
                {activeMode.acceptHint && (
                  <span className="text-caption text-muted-foreground shrink-0">{activeMode.acceptHint}</span>
                )}
              </div>
            )}

            {activeKind === 'items' && items.length === 0 && (
              <div className="lumi-import-dialog__empty">
                <LumiEmpty
                  size="sm"
                  surface="plain"
                  title={activeMode.emptyTitle ?? t('lumi.import.emptyQueue', 'Queue is empty')}
                  description={activeMode.emptyDescription ?? t('lumi.import.emptyQueueHint', 'Add items from the left panel to begin')}
                />
              </div>
            )}

            {items.length > 0 && (
              <div className="lumi-import-dialog__queue">
                <div className="lumi-import-dialog__queue-head">
                  <span className="text-caption text-muted-foreground">
                    {activeKind === 'file'
                      ? t('lumi.import.uploadQueue', 'Upload queue')
                      : t('lumi.import.taskQueue', 'Task queue')}
                  </span>
                  <div className="flex items-center gap-1">
                    {doneItems.length > 0 && (
                      <LumiButton
                        appearance="ghost"
                        size="sm"
                        label={t('lumi.import.clearDone', 'Clear completed')}
                        onClick={clearDone}
                      />
                    )}
                    {!running && (
                      <LumiButton
                        appearance="ghost"
                        size="sm"
                        label={t('lumi.import.clearAll', 'Clear queue')}
                        onClick={clearItems}
                      />
                    )}
                  </div>
                </div>

                <div className="lumi-import-dialog__list" role="list">
                  {items.map(item => (
                    <div key={item.id} className="lumi-import-dialog__row" role="listitem">
                      <span className="lumi-import-dialog__row-icon" aria-hidden>
                        <LumiIcon name={item.icon ?? (activeKind === 'file' ? 'file-02' : 'globe-02')} size={16} />
                      </span>
                      <div className="lumi-import-dialog__row-info">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-sm text-foreground truncate">{item.label}</span>
                          {item.meta && (
                            <span className="text-caption text-muted-foreground shrink-0 tabular-nums">{item.meta}</span>
                          )}
                        </div>
                        {item.status === 'failed' && item.error && (
                          <span className="text-caption text-error truncate" title={item.error}>{item.error}</span>
                        )}
                      </div>
                      <div className="lumi-import-dialog__row-status">
                        {item.status === 'queued' && (
                          <span className="text-caption text-muted-foreground">{t('lumi.import.statusQueued', 'Queued')}</span>
                        )}
                        {item.status === 'running' && (
                          <div className="lumi-import-dialog__progress-wrap">
                            <div className="lumi-import-dialog__progress" data-indeterminate={item.progress <= 0 ? 'true' : undefined}>
                              <span
                                className="lumi-import-dialog__progress-fill"
                                style={item.progress > 0 ? { width: `${item.progress}%` } : undefined}
                              />
                            </div>
                            {item.progress > 0 && (
                              <span className="text-caption text-muted-foreground tabular-nums">{item.progress}%</span>
                            )}
                          </div>
                        )}
                        {item.status === 'done' && (
                          <LumiBadge label={t('lumi.import.statusDone', 'Done')} tone="success" appearance="soft" />
                        )}
                        {item.status === 'failed' && (
                          item.error
                            ? (
                                <LumiTooltip content={item.error} side="left">
                                  <span>
                                    <LumiBadge label={t('lumi.import.statusFailed', 'Failed')} tone="danger" appearance="soft" />
                                  </span>
                                </LumiTooltip>
                              )
                            : <LumiBadge label={t('lumi.import.statusFailed', 'Failed')} tone="danger" appearance="soft" />
                        )}
                      </div>
                      <div className="lumi-import-dialog__row-actions">
                        {item.status === 'running' && (
                          <LumiButton
                            icon="cancel-01"
                            label={t('lumi.common.cancel', 'Cancel')}
                            appearance="ghost"
                            size="sm"
                            shape="square"
                            onClick={() => cancelItem(item.id)}
                          />
                        )}
                        {item.status === 'failed' && !running && (
                          <LumiButton
                            icon="refresh"
                            label={t('lumi.import.retry', 'Retry')}
                            appearance="ghost"
                            size="sm"
                            shape="square"
                            onClick={() => handleRetryOne(item.id)}
                          />
                        )}
                        {(item.status === 'queued' || item.status === 'failed') && !running && (
                          <LumiButton
                            icon="delete-02"
                            label={t('lumi.common.delete', 'Delete')}
                            appearance="ghost"
                            size="sm"
                            shape="square"
                            onClick={() => removeItem(item.id)}
                          />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </LumiDialog>
  )
}
