import type { KeyboardEvent, MouseEvent, ReactElement, ReactNode } from 'react'
import type { OptionValue } from '../catalog/types-public.js'
import type { TreeNodeActions } from './tree-actions.js'
import type { TreeItem } from './tree-utils.js'
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { AlertCircleIcon, CheckIcon, ChevronRightIcon, FileIcon, ImageIcon, LumiIcon, XIcon } from '../icons.js'
import { formatFileSize } from '../internal/file-size.js'
import { Button } from '../internal/shadcn/button.js'
import { DialogFooter } from '../internal/shadcn/dialog.js'
import { Spinner } from '../internal/shadcn/spinner.js'
import { cn } from '../internal/utils.js'
import { LumiButton } from './base.js'
import { LumiSelect } from './controls.js'
import { LumiEmpty } from './empty.js'
import { LumiDialog } from './overlays.js'
import { PanelSearch } from './panel-search.js'
import { LumiScrollArea } from './scroll-area.js'
import { LumiLoading } from './spinner.js'
import { useUiText } from './text.js'
import { LumiTree } from './tree.js'

export type FilePickerId = string | number

export interface FilePickerFolder {
  id: FilePickerId
  name: string
  parentId?: FilePickerId | null
}

export interface FilePickerFolderActions {
  canCreate?: (parentId: FilePickerId | null) => boolean
  canRename?: (id: FilePickerId) => boolean
  canDelete?: (id: FilePickerId) => boolean
  create?: (parentId: FilePickerId | null, name: string) => void | Promise<void>
  rename?: (id: FilePickerId, name: string) => void | Promise<void>
  /** Reject unless the directory contains neither files nor child directories. The host refreshes folders after success. */
  remove?: (id: FilePickerId) => void | Promise<void>
}

export interface FilePickerKindOption {
  value: string
  label: string
}

/** The least a library file needs: an id to commit and a name to show. */
export interface FilePickerItem {
  id: FilePickerId
  name: string
  /** Optional library metadata; the host owns listing and filtering. */
  folderId?: FilePickerId | null
  kind?: string | null
  /** Original file URL. */
  url?: string | null
  /** Preview image; falls back to `url` for images. */
  thumbnail?: string | null
  /** MIME type, e.g. `image/png`; picks the glyph when there is no preview. */
  mime?: string | null
  /** Size in bytes. */
  size?: number | null
}

/**
 * `default`: a compact toolbar (slot, kind, search, close) and selection footer;
 * the title and description remain accessible without a visible heading band.
 * `headless`: Lumi draws only the modal (accessible name, focus trap, Escape,
 * outside click, restore focus); the content slot brings its own header and
 * footer and commits through `confirm` / `cancel`.
 */
export type FilePickerChrome = 'default' | 'headless'

/** What the content slot receives. The selection is a draft until `confirm`. */
export interface FilePickerContext<T extends FilePickerItem = FilePickerItem> {
  chrome: FilePickerChrome
  open: boolean
  multiple: boolean
  /** Most files the picker takes: 1 when single, `undefined` for no limit. */
  max: number | undefined
  /** The search text, settled 200ms after the last keystroke (Enter settles at once). */
  query: string
  setQuery: (query: string) => void
  /** Current directory, with `null` denoting the root (not every descendant). */
  folderId: FilePickerId | null
  setFolderId: (folderId: FilePickerId | null) => void
  /** Host-defined kind, defaulting to `all`. Combine it with directory and query. */
  kind: string
  setKind: (kind: string) => void
  /** Draft selection in pick order. */
  selected: readonly T[]
  isSelected: (id: FilePickerId) => boolean
  /** True when `max` is reached in multiple mode, so unselected files cannot be added. */
  full: boolean
  /** Adds or removes one file; single mode replaces the selection. */
  toggle: (file: T) => void
  /** Replaces the draft, e.g. to add a fresh upload; an updater sees the latest draft. Deduplicated and trimmed to `max`. */
  setSelected: (files: readonly T[] | ((current: readonly T[]) => readonly T[])) => void
  clear: () => void
  /** Commits the draft — or `files` when given — and closes. Ignored while `confirming`. */
  confirm: (files?: readonly T[]) => void
  /** Closes without touching the committed value. Ignored while `confirming`. */
  cancel: () => void
}

type Slot<T extends FilePickerItem> = ReactNode | ((context: FilePickerContext<T>) => ReactNode)

export interface LumiFilePickerDialogProps<T extends FilePickerItem = FilePickerItem> {
  'open': boolean
  'onOpenChange'?: (open: boolean) => void
  /** Committed value; the draft restarts from it every time the dialog opens. */
  'value'?: readonly T[] | undefined
  'onConfirm': (files: T[]) => void
  'onCancel'?: () => void
  'multiple'?: boolean
  /** Multiple mode: the most files that can be chosen. */
  'max'?: number
  'chrome'?: FilePickerChrome
  'title'?: string
  'description'?: string
  'size'?: 'md' | 'lg' | 'xl'
  /** Default chrome: the search box; `false` hides it. */
  'search'?: boolean | { placeholder?: string }
  /**
   * Default chrome: a folder tree beside the files, whose root node is a
   * selectable folder (`folderId: null`). Omit for a flat, single-column library.
   */
  'folders'?: readonly FilePickerFolder[]
  'folderActions'?: FilePickerFolderActions | undefined
  'folderId'?: FilePickerId | null
  'defaultFolderId'?: FilePickerId | null
  'onFolderChange'?: (folderId: FilePickerId | null) => void
  /** Label of the root tree node. */
  'rootLabel'?: string
  /** Default chrome: the folders are loading; the tree shows a status line. */
  'foldersLoading'?: boolean
  /** Default chrome: why the folders failed to load, shown in place of the tree. */
  'foldersError'?: string | null
  'onFoldersRetry'?: () => void
  /** Default chrome: a host-defined kind dropdown. These do not filter `browse` automatically. */
  'kinds'?: readonly FilePickerKindOption[]
  'kind'?: string
  'defaultKind'?: string
  'onKindChange'?: (kind: string) => void
  /** Default chrome: trailing toolbar controls, e.g. an upload button. */
  'toolbar'?: Slot<T>
  'confirmText'?: string
  'cancelText'?: string
  /** Confirm is running: buttons disabled, the dialog cannot be dismissed. */
  'confirming'?: boolean
  /** The browsing area as a render prop. Takes precedence over `children`. */
  'browse'?: (context: FilePickerContext<T>) => ReactNode
  'children'?: Slot<T>
  'className'?: string
  'data-testid'?: string
}

export interface LumiFilePickerNavigationProps {
  context: Pick<FilePickerContext, 'folderId' | 'setFolderId' | 'kind' | 'setKind'>
  folders?: readonly FilePickerFolder[] | undefined
  folderActions?: FilePickerFolderActions | undefined
  kinds?: readonly FilePickerKindOption[] | undefined
  rootLabel?: string | undefined
  disabled?: boolean
  foldersLoading?: boolean | undefined
  foldersError?: string | null | undefined
  onFoldersRetry?: (() => void) | undefined
}

function FilePickerKindSelect({ context, kinds, disabled }: Pick<LumiFilePickerNavigationProps, 'context' | 'kinds' | 'disabled'>): ReactElement | null {
  const { t } = useUiText()
  if (!kinds?.length)
    return null
  return (
    <LumiSelect
      className="lumi-file-picker__kind"
      ariaLabel={t('lumi.filePicker.kind', 'File type')}
      options={kinds.map(option => ({ value: option.value, label: option.label }))}
      value={context.kind}
      disabled={disabled ?? false}
      onChange={(value) => {
        if (typeof value === 'string')
          context.setKind(value)
      }}
    />
  )
}

/**
 * The folder tree's presentation contract, shared by the picker and any host
 * that embeds the same tree: flat folders in, the chosen directory out.
 */
export interface LumiFilePickerFolderTreeProps {
  /** Flat folders nested by `parentId`; a missing or cyclic parent puts a folder under the root. */
  'folders': readonly FilePickerFolder[]
  'folderActions'?: FilePickerFolderActions | undefined
  /** Current directory; `null` selects the root node. */
  'folderId': FilePickerId | null
  /** Selecting a node (click, Enter or Space) opens that directory; expanding it does not. */
  'onFolderChange': (folderId: FilePickerId | null) => void
  /** Label of the root node, which is selectable like any folder rather than a heading. */
  'rootLabel'?: string | undefined
  'disabled'?: boolean | undefined
  /** The folders are loading: a status line replaces the nodes. */
  'loading'?: boolean | undefined
  /** Why the folders failed to load, shown in place of the tree; `onRetry` adds a retry button. */
  'error'?: string | null | undefined
  'onRetry'?: (() => void) | undefined
  'aria-label'?: string | undefined
  'className'?: string | undefined
  'data-testid'?: string | undefined
}

/** The root's tree value: a boolean never collides with a folder's string or number id. */
const ROOT_NODE = true

function folderParents(folders: readonly FilePickerFolder[]): Map<FilePickerId, FilePickerId | null> {
  const ids = new Set(folders.map(folder => folder.id))
  const parents = new Map<FilePickerId, FilePickerId | null>()
  for (const folder of folders) {
    const parent = folder.parentId ?? null
    parents.set(folder.id, parent !== null && parent !== folder.id && ids.has(parent) ? parent : null)
  }
  return parents
}

/** Tree values to open so `folderId` shows: the root and the folder's ancestors, stopping at a cycle. */
function folderReveal(parents: ReadonlyMap<FilePickerId, FilePickerId | null>, folderId: FilePickerId | null): OptionValue[] {
  if (folderId === null)
    return []
  const path: OptionValue[] = []
  const seen = new Set<FilePickerId>()
  let id = parents.get(folderId) ?? null
  while (id !== null && !seen.has(id)) {
    seen.add(id)
    path.unshift(id)
    id = parents.get(id) ?? null
  }
  return [ROOT_NODE, ...path]
}

function folderTreeItems(folders: readonly FilePickerFolder[], parents: ReadonlyMap<FilePickerId, FilePickerId | null>, current: FilePickerId | null, rootLabel: string): TreeItem[] {
  const byParent = new Map<FilePickerId | null, FilePickerFolder[]>()
  for (const folder of folders) {
    const parent = parents.get(folder.id) ?? null
    let children = byParent.get(parent)
    if (!children) {
      children = []
      byParent.set(parent, children)
    }
    children.push(folder)
  }
  const placed = new Set<FilePickerId>()
  const branch = (folder: FilePickerFolder): TreeItem => {
    placed.add(folder.id)
    const children: TreeItem[] = []
    for (const child of byParent.get(folder.id) ?? []) {
      if (!placed.has(child.id))
        children.push(branch(child))
    }
    return { value: folder.id, label: folder.name, icon: folder.id === current ? 'folder-open' : 'folder-01', children: children.length ? children : undefined }
  }
  const top: TreeItem[] = []
  // Top-level folders first, then any a parent cycle kept out of reach.
  for (const folder of [...(byParent.get(null) ?? []), ...folders]) {
    if (!placed.has(folder.id))
      top.push(branch(folder))
  }
  return [{ value: ROOT_NODE, label: rootLabel, icon: 'folder-library', children: top.length ? top : undefined }]
}

/**
 * The library's directories as a LumiTree: the root is the first node,
 * selection is the current directory (tint, colour and an open-folder glyph,
 * never weight), and the chevron or ←/→ expands without navigating.
 * Folders are places to browse, never files to confirm.
 */
export function LumiFilePickerFolderTree(props: LumiFilePickerFolderTreeProps): ReactElement {
  const { t } = useUiText()
  const { folders, folderActions, folderId, onFolderChange, rootLabel, disabled = false, loading = false, error, onRetry, className } = props
  const root = rootLabel ?? t('lumi.filePicker.root', 'Library root')
  const parents = useMemo(() => folderParents(folders), [folders])
  const items = useMemo(() => folderTreeItems(folders, parents, folderId, root), [folders, parents, folderId, root])
  const [expanded, setExpanded] = useState<OptionValue[]>(() => [ROOT_NODE, ...folderReveal(parents, folderId)])
  // A directory chosen elsewhere (a controlled value, a reopened dialog) is revealed; nothing is collapsed for it.
  useEffect(() => {
    const reveal = folderReveal(parents, folderId)
    setExpanded((current) => {
      const missing = reveal.filter(value => !current.includes(value))
      return missing.length ? [...current, ...missing] : current
    })
  }, [parents, folderId])
  const nodeActions: TreeNodeActions | undefined = folderActions && {
    isRoot: node => node.value === ROOT_NODE,
    canCreate: node => Boolean(folderActions.create) && folderActions.canCreate?.(node.value === ROOT_NODE ? null : node.value as FilePickerId) !== false,
    canRename: node => Boolean(folderActions.rename) && folderActions.canRename?.(node.value as FilePickerId) !== false,
    canDelete: node => Boolean(folderActions.remove) && folderActions.canDelete?.(node.value as FilePickerId) !== false,
    create: (node, name) => folderActions.create?.(node.value === ROOT_NODE ? null : node.value as FilePickerId, name),
    rename: (node, name) => folderActions.rename?.(node.value as FilePickerId, name),
    remove: node => folderActions.remove?.(node.value as FilePickerId),
  }
  if (error && !loading) {
    return (
      <LumiEmpty className={cn('lumi-file-picker__tree', className)} size="xs" tone="danger" role="alert" icon={<AlertCircleIcon aria-hidden />} title={error} data-testid={props['data-testid']}>
        {onRetry && <LumiButton appearance="outline" size="sm" icon="refresh" label={t('lumi.filePicker.retry', 'Retry')} disabled={disabled} onClick={onRetry} />}
      </LumiEmpty>
    )
  }
  return (
    <LumiTree
      className={cn('lumi-file-picker__tree', className)}
      items={items}
      nodeActions={nodeActions}
      selectionMode="single"
      value={folderId ?? ROOT_NODE}
      onChange={(next) => {
        if (next !== null && !Array.isArray(next))
          onFolderChange(typeof next === 'boolean' ? null : next)
      }}
      expandedValue={expanded}
      onExpandedChange={setExpanded}
      showLine={false}
      loading={loading}
      disabled={disabled}
      ariaLabel={props['aria-label'] ?? t('lumi.filePicker.folders', 'Folders')}
      data-testid={props['data-testid']}
    />
  )
}

/** Folder tree and kind dropdown for a headless host that lays out its own browser. */
export function LumiFilePickerNavigation({ context, folders, folderActions, kinds, rootLabel, disabled = false, foldersLoading, foldersError, onFoldersRetry }: LumiFilePickerNavigationProps): ReactElement {
  return (
    <div className="lumi-file-picker__navigation" data-slot="file-picker-navigation">
      <FilePickerKindSelect context={context} kinds={kinds} disabled={disabled} />
      {folders && <LumiFilePickerFolderTree folders={folders} folderActions={folderActions} folderId={context.folderId} onFolderChange={context.setFolderId} rootLabel={rootLabel} disabled={disabled} loading={foldersLoading} error={foldersError} onRetry={onFoldersRetry} />}
    </div>
  )
}

/** Below this the tree folds into a disclosure above the files. Matches the stylesheet. */
const NARROW = '(max-width: 40rem)'

const QUERY_DELAY = 200

function trim<T extends FilePickerItem>(files: readonly T[], max: number | undefined, multiple: boolean): T[] {
  const seen = new Set<FilePickerId>()
  const unique = files.filter((file) => {
    if (seen.has(file.id))
      return false
    seen.add(file.id)
    return true
  })
  if (max === undefined)
    return unique
  // Single mode keeps the newest pick; multiple mode keeps the first `max`.
  return multiple ? unique.slice(0, Math.max(0, max)) : unique.slice(-1)
}

/**
 * The shared modal host for picking files from a library. It owns the draft
 * selection, the search query and the confirm / cancel contract; what the
 * library looks like is the content slot's job.
 */
export function LumiFilePickerDialog<T extends FilePickerItem = FilePickerItem>(props: LumiFilePickerDialogProps<T>): ReactElement {
  const { t } = useUiText()
  const { open, onOpenChange, value, onConfirm, onCancel, multiple = false, max: maxProp, chrome = 'default', title, description, size = 'xl', search = true, folders, folderActions, folderId: folderIdProp, defaultFolderId = null, onFolderChange, rootLabel, foldersLoading = false, foldersError, onFoldersRetry, kinds, kind: kindProp, defaultKind = 'all', onKindChange, toolbar, confirmText, cancelText, confirming = false, browse, children, className } = props
  const max = multiple ? maxProp : 1
  const [draft, setDraft] = useState<T[]>(() => trim(value ?? [], max, multiple))
  const [typed, setTyped] = useState('')
  const [query, setQueryNow] = useState('')
  const [ownFolderId, setOwnFolderId] = useState<FilePickerId | null>(defaultFolderId)
  const [ownKind, setOwnKind] = useState(defaultKind)
  const folderId = folderIdProp === undefined ? ownFolderId : folderIdProp
  const kind = kindProp ?? ownKind
  const [treeOpen, setTreeOpen] = useState(false)
  const treeId = useId()
  const session = useMemo(() => ({}), [open])
  const wasOpen = useRef(false)
  // Every opening restarts from the committed value, so a cancel leaves nothing behind.
  useEffect(() => {
    if (open && !wasOpen.current) {
      setDraft(trim(value ?? [], max, multiple))
      setTyped('')
      setQueryNow('')
      setOwnFolderId(defaultFolderId)
      setOwnKind(defaultKind)
      setTreeOpen(false)
    }
    wasOpen.current = open
  }, [open, value, max, multiple, defaultFolderId, defaultKind])
  useEffect(() => {
    if (typed === query)
      return
    const timer = setTimeout(setQueryNow, QUERY_DELAY, typed)
    return () => clearTimeout(timer)
  }, [typed, query])

  const ids = useMemo(() => new Set(draft.map(file => file.id)), [draft])
  const full = multiple && max !== undefined && draft.length >= max
  const latest = useRef({ draft, onConfirm, onCancel, onOpenChange, confirming, open, session, folderIdProp, onFolderChange, kindProp, onKindChange })
  latest.current = { draft, onConfirm, onCancel, onOpenChange, confirming, open, session, folderIdProp, onFolderChange, kindProp, onKindChange }
  const active = useCallback(() => latest.current.open && !latest.current.confirming && latest.current.session === session, [session])

  const confirm = useCallback((files?: readonly T[]) => {
    const current = latest.current
    if (!active())
      return
    current.onConfirm(trim(files ?? current.draft, max, multiple))
    current.open = false
    current.onOpenChange?.(false)
  }, [max, multiple, active])
  const cancel = useCallback(() => {
    const current = latest.current
    if (!active())
      return
    current.open = false
    current.onOpenChange?.(false)
    current.onCancel?.()
  }, [active])
  const toggle = useCallback((file: T) => {
    if (!active())
      return
    setDraft((current) => {
      if (current.some(item => item.id === file.id))
        return current.filter(item => item.id !== file.id)
      if (!multiple)
        return [file]
      return max !== undefined && current.length >= max ? current : [...current, file]
    })
  }, [multiple, max, active])
  const setQuery = useCallback((next: string) => {
    if (!active())
      return
    setTyped(next)
    setQueryNow(next)
  }, [active])
  const setFolderId = useCallback((next: FilePickerId | null) => {
    if (!active())
      return
    if (latest.current.folderIdProp === undefined)
      setOwnFolderId(next)
    latest.current.onFolderChange?.(next)
  }, [active])
  const setKind = useCallback((next: string) => {
    if (!active())
      return
    if (latest.current.kindProp === undefined)
      setOwnKind(next)
    latest.current.onKindChange?.(next)
  }, [active])
  const setSelected = useCallback((files: readonly T[] | ((current: readonly T[]) => readonly T[])) => {
    if (active())
      setDraft(current => trim(typeof files === 'function' ? files(current) : files, max, multiple))
  }, [max, multiple, active])

  const context: FilePickerContext<T> = {
    chrome,
    open,
    multiple,
    max,
    query,
    setQuery,
    folderId,
    setFolderId,
    kind,
    setKind,
    selected: draft,
    isSelected: id => ids.has(id),
    full,
    toggle,
    setSelected,
    clear: () => setSelected([]),
    confirm,
    cancel,
  }

  const searchRef = useRef<HTMLInputElement | null>(null)
  // Radix hears Escape on the document before the search box does, so a
  // non-empty query is cleared here first and the dialog stays open.
  useEffect(() => {
    if (!open)
      return
    const keyDown = (event: globalThis.KeyboardEvent): void => {
      const input = searchRef.current
      if (event.key === 'Escape' && input && event.target === input && input.value) {
        event.preventDefault()
        event.stopPropagation()
        setQuery('')
      }
    }
    window.addEventListener('keydown', keyDown, true)
    return () => window.removeEventListener('keydown', keyDown, true)
  }, [open, setQuery])

  const heading = title ?? t('lumi.filePicker.title', 'Choose files')
  const content = browse ? browse(context) : typeof children === 'function' ? children(context) : children
  const change = (next: boolean): void => {
    if (!next)
      cancel()
  }

  if (chrome === 'headless') {
    return (
      <LumiDialog chrome="headless" open={open} onOpenChange={change} title={heading} description={description} size={size} loading={confirming} className={cn('lumi-file-picker', className)} data-testid={props['data-testid']}>
        <div className="lumi-file-picker__frame" data-lumi-fill="" data-slot="file-picker">{content}</div>
      </LumiDialog>
    )
  }

  const searchOptions = typeof search === 'object' ? search : {}
  const searchLabel = searchOptions.placeholder ?? t('lumi.filePicker.search', 'Search files')
  const actions = typeof toolbar === 'function' ? toolbar(context) : toolbar
  const count = draft.length
  const foldersLabel = t('lumi.filePicker.folders', 'Folders')
  const currentFolder = (folderId === null ? undefined : folders?.find(folder => folder.id === folderId)?.name) ?? rootLabel ?? t('lumi.filePicker.root', 'Library root')
  const chooseFolder = (next: FilePickerId | null): void => {
    setFolderId(next)
    if (typeof matchMedia === 'function' && matchMedia(NARROW).matches)
      setTreeOpen(false)
  }
  const commitKeys = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey) && !event.defaultPrevented) {
      event.preventDefault()
      confirm()
    }
  }
  return (
    <LumiDialog
      chrome="headless"
      open={open}
      onOpenChange={change}
      title={heading}
      description={description}
      size={size}
      loading={confirming}
      className={cn('lumi-file-picker', className)}
      data-testid={props['data-testid']}
    >
      <div className="lumi-file-picker__frame" data-lumi-fill="" data-slot="file-picker" data-layout={folders ? 'split' : undefined} onKeyDown={commitKeys}>
        <div className="lumi-file-picker__toolbar" data-slot="file-picker-toolbar">
          <div className="lumi-file-picker__controls" data-slot="file-picker-controls">
            {actions && <div className="lumi-file-picker__actions" data-slot="file-picker-actions">{actions}</div>}
            <FilePickerKindSelect context={context} kinds={kinds} disabled={confirming} />
            {search !== false && (
              <PanelSearch
                variant="inset"
                className="lumi-file-picker__search"
                inputRef={searchRef}
                value={typed}
                onValueChange={setTyped}
                loading={typed !== query}
                disabled={confirming}
                placeholder={searchLabel}
                aria-label={searchLabel}
                data-testid="file-picker-search"
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.metaKey && !event.ctrlKey) {
                    event.preventDefault()
                    setQueryNow(typed)
                  }
                }}
              />
            )}
          </div>
          <Button type="button" variant="ghost" size="icon" className="lumi-file-picker__close" aria-label={t('lumi.common.close', 'Close')} disabled={confirming} onClick={cancel} data-testid="file-picker-close">
            <XIcon aria-hidden />
          </Button>
        </div>
        <div className="lumi-file-picker__main" data-slot="file-picker-main" data-layout={folders ? 'split' : 'single'}>
          {folders && (
            <>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="lumi-file-picker__tree-toggle"
                aria-expanded={treeOpen}
                aria-controls={treeId}
                onClick={() => setTreeOpen(value => !value)}
                data-testid="file-picker-tree-toggle"
              >
                <LumiIcon name="folder-open" fallback={<FileIcon aria-hidden />} />
                <span className="sr-only">{foldersLabel}</span>
                <span className="lumi-file-picker__tree-current">{currentFolder}</span>
                <ChevronRightIcon aria-hidden data-open={treeOpen || undefined} />
              </Button>
              <div id={treeId} className="lumi-file-picker__aside" data-slot="file-picker-navigation" data-open={treeOpen || undefined}>
                <LumiScrollArea className="lumi-file-picker__aside-scroll" viewportProps={{ tabIndex: -1 }}>
                  <LumiFilePickerFolderTree folders={folders} folderActions={folderActions} folderId={folderId} onFolderChange={chooseFolder} rootLabel={rootLabel} disabled={confirming} loading={foldersLoading} error={foldersError} onRetry={onFoldersRetry} data-testid="file-picker-tree" />
                </LumiScrollArea>
              </div>
            </>
          )}
          <LumiScrollArea className="lumi-file-picker__scroller" viewportProps={{ tabIndex: -1 }}>
            <div className="lumi-file-picker__body" data-slot="file-picker-body">{content}</div>
          </LumiScrollArea>
        </div>
        <DialogFooter>
          <div className="mr-auto flex items-center gap-2">
            <span className="lumi-file-picker__count" aria-live="polite" data-testid="file-picker-count">
              {multiple && maxProp !== undefined
                ? t('lumi.filePicker.selectedMax', '{count} / {max} selected', { count, max: maxProp })
                : t('lumi.filePicker.selected', '{count} selected', { count })}
            </span>
            {count > 0 && <LumiButton appearance="link" size="sm" label={t('lumi.filePicker.clear', 'Clear selection')} disabled={confirming} onClick={context.clear} />}
          </div>
          <LumiButton appearance="outline" label={cancelText ?? t('lumi.common.cancel', 'Cancel')} disabled={confirming} onClick={cancel} data-testid="file-picker-cancel" />
          <LumiButton appearance="solid" label={confirmText ?? t('lumi.common.confirm', 'Confirm')} loading={confirming} onClick={() => confirm()} data-testid="file-picker-confirm" />
        </DialogFooter>
      </div>
    </LumiDialog>
  )
}

/* -------------------------------------------------------------------------- */

export interface FilePickerGridItem extends FilePickerItem {
  /** A file still uploading or that failed to: shown, never selectable. */
  status?: 'uploading' | 'error' | null
  /** Upload progress 0–100 while `uploading`. */
  progress?: number | null
  /** Why the upload failed. */
  error?: string | null
}

export interface LumiFilePickerGridProps<T extends FilePickerGridItem = FilePickerGridItem> {
  'context': FilePickerContext<T>
  'items': readonly T[]
  'loading'?: boolean
  /** Load failure text; a retry button shows when `onRetry` is given. */
  'error'?: string | null
  'onRetry'?: () => void
  /** Dismisses a failed upload tile. */
  'onDismiss'?: (file: T) => void
  'emptyTitle'?: string
  'emptyDescription'?: ReactNode
  /** Shown in the empty state, e.g. an upload button. */
  'emptyAction'?: ReactNode
  'aria-label'?: string
}

const IMAGE_URL = /\.(?:png|jpe?g|gif|webp|avif|svg)(?:[?#]|$)/i

function isImage(file: FilePickerItem): boolean {
  if (file.mime)
    return file.mime.startsWith('image/')
  return Boolean(file.url && IMAGE_URL.test(file.url))
}

/** Renders a thumbnail preview or fallback file-type glyph for one FilePicker item. */
export function FilePickerThumb({ file, className }: { file: FilePickerItem, className?: string }): ReactElement {
  const src = file.thumbnail ?? (isImage(file) ? file.url : null)
  const [broken, setBroken] = useState(false)
  if (src && !broken)
    return <img src={src} alt="" loading="lazy" draggable={false} className={cn('lumi-file-picker__thumb', className)} onError={() => setBroken(true)} />
  const Glyph = isImage(file) ? ImageIcon : FileIcon
  return <span aria-hidden className={cn('lumi-file-picker__thumb', className)} data-glyph=""><Glyph /></span>
}

/**
 * A selectable tile grid for the content slot: a listbox with one tab stop,
 * arrows to move, Space to toggle, Enter to toggle (single: choose and
 * close), double-click to choose and close, Ctrl/⌘+Enter to confirm.
 */
export function LumiFilePickerGrid<T extends FilePickerGridItem = FilePickerGridItem>(props: LumiFilePickerGridProps<T>): ReactElement {
  const { t } = useUiText()
  const { context, items, loading, error, onRetry, onDismiss, emptyTitle, emptyDescription, emptyAction } = props
  const [active, setActive] = useState(0)
  const list = useRef<HTMLDivElement | null>(null)
  const index = Math.min(active, Math.max(items.length - 1, 0))

  if (loading && items.length === 0)
    return <LumiLoading size="md" label={t('lumi.filePicker.loading', 'Loading files…')} minHeight={240} data-testid="file-picker-loading" />
  if (error && items.length === 0) {
    return (
      <LumiEmpty size="sm" tone="danger" role="alert" icon={<AlertCircleIcon aria-hidden />} title={t('lumi.filePicker.loadFailed', 'Files could not be loaded')} description={error} data-testid="file-picker-error">
        {onRetry && <LumiButton appearance="outline" size="sm" icon="refresh" label={t('lumi.filePicker.retry', 'Retry')} onClick={onRetry} />}
      </LumiEmpty>
    )
  }
  if (items.length === 0) {
    return context.query
      ? <LumiEmpty size="sm" icon="search-remove" role="status" title={t('lumi.filePicker.noResults', 'No files match “{query}”', { query: context.query })} description={t('lumi.filePicker.noResultsHint', 'Try another name.')} data-testid="file-picker-empty" />
      : (
          <LumiEmpty size="sm" icon="folder-open" title={emptyTitle ?? t('lumi.filePicker.empty', 'No files yet')} description={emptyDescription ?? t('lumi.filePicker.emptyHint', 'Upload a file to start the library.')} data-testid="file-picker-empty">
            {emptyAction}
          </LumiEmpty>
        )
  }

  const pickable = (file: T): boolean => !file.status && (context.isSelected(file.id) || !context.full)
  const options = (): HTMLElement[] => [...(list.current?.querySelectorAll<HTMLElement>('[role="option"]') ?? [])]
  const focusAt = (next: number): void => {
    const bounded = Math.max(0, Math.min(items.length - 1, next))
    setActive(bounded)
    options()[bounded]?.focus()
  }
  const columns = (): number => {
    const all = options()
    const top = all[0]?.offsetTop
    const count = all.findIndex(option => option.offsetTop !== top)
    return count < 1 ? Math.max(all.length, 1) : count
  }
  const keyDown = (event: KeyboardEvent<HTMLDivElement>, at: number, file: T): void => {
    const moves: Record<string, () => number> = {
      ArrowRight: () => at + 1,
      ArrowLeft: () => at - 1,
      ArrowDown: () => at + columns(),
      ArrowUp: () => at - columns(),
      Home: () => 0,
      End: () => items.length - 1,
    }
    const move = moves[event.key]
    if (move) {
      event.preventDefault()
      focusAt(move())
      return
    }
    const enter = event.key === 'Enter' && !event.metaKey && !event.ctrlKey
    if (event.key !== ' ' && !enter)
      return
    event.preventDefault()
    if (!pickable(file))
      return
    if (enter && !context.multiple)
      context.confirm([file])
    else
      context.toggle(file)
  }
  const doubleClick = (event: MouseEvent, file: T): void => {
    if (!pickable(file))
      return
    event.preventDefault()
    if (!context.multiple)
      context.confirm([file])
    else
      context.confirm(context.isSelected(file.id) ? context.selected : [...context.selected, file])
  }

  return (
    <div
      ref={list}
      role="listbox"
      aria-multiselectable={context.multiple || undefined}
      aria-label={props['aria-label'] ?? t('lumi.filePicker.files', 'Files')}
      aria-busy={loading || undefined}
      className="lumi-file-picker__grid"
      data-slot="file-picker-grid"
    >
      {items.map((file, at) => {
        const selected = context.isSelected(file.id)
        const disabled = !pickable(file)
        return (
          <div
            key={file.id}
            role="option"
            aria-selected={selected}
            aria-disabled={disabled || undefined}
            tabIndex={at === index ? 0 : -1}
            className="lumi-file-picker__tile"
            data-state={selected ? 'selected' : undefined}
            data-status={file.status ?? undefined}
            data-testid="file-picker-tile"
            title={file.name}
            onFocus={() => setActive(at)}
            onClick={() => {
              setActive(at)
              if (!disabled)
                context.toggle(file)
            }}
            onDoubleClick={event => doubleClick(event, file)}
            onKeyDown={event => keyDown(event, at, file)}
          >
            <span className="lumi-file-picker__media">
              <FilePickerThumb file={file} />
              {file.status === 'uploading' && (
                <span className="lumi-file-picker__overlay">
                  <Spinner />
                  <span>{file.progress != null ? `${Math.round(file.progress)}%` : t('lumi.filePicker.uploading', 'Uploading…')}</span>
                </span>
              )}
              {file.status === 'error' && (
                <span className="lumi-file-picker__overlay" data-tone="danger">
                  <AlertCircleIcon aria-hidden />
                  <span>{file.error ?? t('lumi.filePicker.uploadFailed', 'Upload failed')}</span>
                </span>
              )}
              <span aria-hidden className="lumi-file-picker__check"><CheckIcon /></span>
            </span>
            <span className="lumi-file-picker__name">{file.name}</span>
            <span className="lumi-file-picker__meta">{file.status === 'error' ? t('lumi.filePicker.uploadFailed', 'Upload failed') : file.size != null ? formatFileSize(file.size) : '\u00A0'}</span>
            {file.status === 'error' && onDismiss && (
              <button
                type="button"
                className="lumi-file-picker__dismiss"
                aria-label={t('lumi.filePicker.remove', 'Remove {name}', { name: file.name })}
                onClick={(event) => {
                  event.stopPropagation()
                  onDismiss(file)
                }}
              >
                <XIcon aria-hidden />
              </button>
            )}
          </div>
        )
      })}
    </div>
  )
}

/* -------------------------------------------------------------------------- */

export interface FilePickerValueContext<T extends FilePickerItem = FilePickerItem> {
  value: readonly T[]
  remove: (id: FilePickerId) => void
  open: () => void
  disabled: boolean
}

export interface LumiFilePickerProps<T extends FilePickerItem = FilePickerItem> extends Omit<LumiFilePickerDialogProps<T>, 'open' | 'onOpenChange' | 'value' | 'onConfirm' | 'onCancel' | 'className' | 'data-testid'> {
  'value'?: readonly T[]
  'defaultValue'?: readonly T[]
  'onChange'?: (files: T[]) => void
  /** Fires when the dialog opens or closes, e.g. to start loading the library. */
  'onOpenChange'?: (open: boolean) => void
  'onCancel'?: () => void
  'disabled'?: boolean
  'invalid'?: boolean
  /** Shown beside the entry button while nothing is chosen. */
  'placeholder'?: string
  /** The entry button's text. */
  'triggerLabel'?: string
  /** Names the chosen-file list. */
  'aria-label'?: string
  'aria-describedby'?: string
  /** Replaces the chosen-file list. */
  'renderValue'?: (context: FilePickerValueContext<T>) => ReactNode
  /** `false` hides the entry button, for a `renderValue` that opens the dialog itself. */
  'trigger'?: boolean
  'id'?: string
  'className'?: string
  'dialogClassName'?: string
  'data-testid'?: string
}

/**
 * A form entry for library files: the chosen files with remove buttons and a
 * button that opens LumiFilePickerDialog. Confirm writes the draft back;
 * cancel leaves the value as it was.
 */
export function LumiFilePicker<T extends FilePickerItem = FilePickerItem>(props: LumiFilePickerProps<T>): ReactElement {
  const { t } = useUiText()
  const { value: valueProp, defaultValue, onChange, onOpenChange, onCancel, disabled = false, invalid, placeholder, triggerLabel, renderValue, trigger = true, id, multiple = false, className, dialogClassName, 'data-testid': testId, 'aria-label': listLabel, 'aria-describedby': describedBy, ...dialog } = props
  const [own, setOwn] = useState<readonly T[]>(defaultValue ?? [])
  const value = valueProp ?? own
  const [open, setOpen] = useState(false)
  const commit = (files: T[]): void => {
    if (valueProp === undefined)
      setOwn(files)
    onChange?.(files)
  }
  const change = (next: boolean): void => {
    setOpen(next)
    onOpenChange?.(next)
  }
  const valueContext: FilePickerValueContext<T> = {
    value,
    remove: fileId => commit(value.filter(file => file.id !== fileId)),
    open: () => {
      if (!disabled)
        change(true)
    },
    disabled,
  }
  const label = triggerLabel ?? (value.length > 0 && !multiple ? t('lumi.filePicker.replace', 'Replace') : t('lumi.filePicker.browse', 'Choose from library'))
  return (
    <div className={cn('lumi-file-picker-field', className)} data-slot="file-picker-field" data-invalid={invalid || undefined} data-disabled={disabled || undefined} data-testid={testId}>
      {renderValue
        ? renderValue(valueContext)
        : value.length > 0 && (
          <ul className="lumi-file-picker-field__list" aria-label={listLabel ?? t('lumi.filePicker.chosen', 'Chosen files')}>
            {value.map(file => (
              <li key={file.id} className="lumi-file-picker-field__item" data-testid="file-picker-value">
                <FilePickerThumb file={file} className="lumi-file-picker-field__thumb" />
                <span className="lumi-file-picker-field__text">
                  <span className="lumi-file-picker-field__name" title={file.name}>{file.name}</span>
                  {file.size != null && <span className="lumi-file-picker-field__meta">{formatFileSize(file.size)}</span>}
                </span>
                <Button type="button" variant="ghost" size="icon-sm" disabled={disabled} aria-label={t('lumi.filePicker.remove', 'Remove {name}', { name: file.name })} title={t('lumi.filePicker.remove', 'Remove {name}', { name: file.name })} onClick={() => valueContext.remove(file.id)}>
                  <XIcon aria-hidden />
                </Button>
              </li>
            ))}
          </ul>
        )}
      {trigger && (
        <div className="lumi-file-picker-field__entry">
          <Button id={id} type="button" variant="outline" disabled={disabled} aria-invalid={invalid || undefined} aria-describedby={describedBy} aria-haspopup="dialog" aria-expanded={open} onClick={valueContext.open} data-testid="file-picker-trigger">
            <LumiIcon name="folder-open" fallback={<FileIcon aria-hidden />} data-icon="inline-start" />
            {label}
          </Button>
          {value.length === 0
            ? <span className="lumi-file-picker-field__hint">{placeholder ?? t('lumi.filePicker.placeholder', 'No file chosen')}</span>
            : multiple && dialog.max !== undefined && <span className="lumi-file-picker-field__hint">{t('lumi.filePicker.limit', '{count} / {max}', { count: value.length, max: dialog.max })}</span>}
        </div>
      )}
      <LumiFilePickerDialog<T>
        {...dialog}
        className={dialogClassName}
        multiple={multiple}
        open={open}
        onOpenChange={change}
        onCancel={onCancel}
        value={value}
        onConfirm={commit}
      />
    </div>
  )
}
