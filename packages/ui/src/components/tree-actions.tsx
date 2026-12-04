import type { KeyboardEvent, MouseEvent, ReactElement } from 'react'
import type { TreeItem } from './tree-utils.js'
import { useEffect, useId, useRef, useState } from 'react'
import { CheckIcon, MoreHorizontalIcon, XIcon } from '../icons.js'
import { Button } from '../internal/shadcn/button.js'
import { Input } from '../internal/shadcn/input.js'
import { Popover, PopoverContent, PopoverTrigger } from '../internal/shadcn/popover.js'
import { Spinner } from '../internal/shadcn/spinner.js'
import { optionKey } from './control.js'
import { useUiText } from './text.js'
import { indexTree } from './tree-utils.js'

export interface TreeNodeActions {
  isRoot?: (node: TreeItem) => boolean
  canCreate?: (parent: TreeItem) => boolean
  canRename?: (node: TreeItem) => boolean
  canDelete?: (node: TreeItem) => boolean
  create?: (parent: TreeItem, name: string) => void | Promise<void>
  rename?: (node: TreeItem, name: string) => void | Promise<void>
  /** The host must reject non-empty directories, including unloaded children and files. */
  remove?: (node: TreeItem) => void | Promise<void>
}

type Mode = 'menu' | 'create' | 'rename' | 'delete'
interface ActiveAction { key: string, mode: Mode }
interface TreeActionsController {
  openMenu: (node: TreeItem, event: MouseEvent | KeyboardEvent) => boolean
  renderMore: (node: TreeItem) => ReactElement | null
  isEditing: (node: TreeItem) => boolean
  renderEditor: () => ReactElement
  keyDown: (node: TreeItem, event: KeyboardEvent) => boolean
}

export function useTreeActions(items: readonly TreeItem[], actions: TreeNodeActions | undefined, unavailable: boolean, rowId: (key: string) => string): TreeActionsController {
  const { t } = useUiText()
  const [active, setActive] = useState<ActiveAction>()
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const inFlight = useRef(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const errorId = useId()
  const descriptionId = useId()
  const index = indexTree(items)
  const current = active && index.get(active.key)?.node
  const latest = useRef(active)
  latest.current = active
  const permissions = (node: TreeItem): Record<Exclude<Mode, 'menu'>, boolean> => {
    const enabled = !unavailable && !node.disabled
    const root = actions?.isRoot?.(node)
    return {
      create: enabled && Boolean(actions?.create) && actions?.canCreate?.(node) !== false,
      rename: enabled && !root && Boolean(actions?.rename) && actions?.canRename?.(node) !== false,
      delete: enabled && !root && Boolean(actions?.remove) && actions?.canDelete?.(node) !== false,
    }
  }
  const restore = (key: string): void => {
    queueMicrotask(() => {
      const row = document.getElementById(rowId(key))
      const parent = index.get(key)?.parent
      const fallback = parent ? document.getElementById(rowId(parent)) : null
      ;(row ?? fallback)?.focus()
    })
  }
  const close = (): void => {
    if (inFlight.current)
      return
    if (active)
      restore(active.key)
    setActive(undefined)
    setError('')
  }
  const begin = (node: TreeItem, mode: Mode): void => {
    if (inFlight.current)
      return
    setName(mode === 'rename' ? node.label : '')
    setError('')
    setActive({ key: optionKey(node.value), mode })
  }
  useEffect(() => {
    if (!active)
      return
    if (!current || unavailable) {
      setActive(undefined)
      return
    }
    if (active.mode === 'rename') {
      inputRef.current?.focus()
      inputRef.current?.select()
    }
    else {
      const target = active.mode === 'create' ? 'input' : active.mode === 'delete' ? '[data-tree-cancel]' : '[role="menuitem"]'
      panelRef.current?.querySelector<HTMLElement>(target)?.focus()
    }
  }, [active, Boolean(current), unavailable])
  useEffect(() => {
    if (!active)
      return
    const escape = (event: globalThis.KeyboardEvent): void => {
      if (event.key !== 'Escape')
        return
      event.preventDefault()
      event.stopPropagation()
      close()
    }
    window.addEventListener('keydown', escape, true)
    return () => window.removeEventListener('keydown', escape, true)
  }, [active])

  useEffect(() => {
    if (error && !busy)
      inputRef.current?.focus()
  }, [error, busy])

  const submit = async (): Promise<void> => {
    if (!active || !current || active.mode === 'menu' || inFlight.current)
      return
    if (!permissions(current)[active.mode]) {
      setError(t('lumi.tree.actionUnavailable', 'This action is no longer available.'))
      return
    }
    const value = name.trim()
    if (active.mode !== 'delete' && !value) {
      setError(t('lumi.tree.nameRequired', 'Enter a folder name.'))
      inputRef.current?.focus()
      return
    }
    if (active.mode === 'delete' && current.children?.length) {
      setError(t('lumi.tree.emptyOnly', 'Only empty folders can be deleted.'))
      return
    }
    inFlight.current = true
    setBusy(true)
    setError('')
    const request = active
    try {
      if (active.mode === 'create')
        await actions?.create?.(current, value)
      else if (active.mode === 'rename')
        await actions?.rename?.(current, value)
      else
        await actions?.remove?.(current)
      if (latest.current === request) {
        setActive(undefined)
        restore(request.key)
      }
    }
    catch (cause) {
      if (latest.current === request)
        setError(cause instanceof Error && cause.message ? cause.message : typeof cause === 'string' && cause ? cause : t('lumi.tree.actionFailed', 'Could not save the change. Try again.'))
    }
    finally {
      inFlight.current = false
      setBusy(false)
    }
  }
  const editorKeys = (event: KeyboardEvent): void => {
    event.stopPropagation()
    if (event.key === 'Enter' && event.target instanceof HTMLInputElement && !event.nativeEvent.isComposing) {
      event.preventDefault()
      void submit()
    }
  }
  const field = (inline: boolean): ReactElement => (
    <div className={inline ? 'lumi-tree__editor' : 'lumi-tree__create'} aria-busy={busy || undefined} onClick={event => event.stopPropagation()} onKeyDown={editorKeys}>
      <div className="lumi-tree__edit-controls">
        <Input
          ref={inputRef}
          value={name}
          aria-label={inline ? t('lumi.tree.rename', 'Rename folder') : t('lumi.tree.folderName', 'Folder name')}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          disabled={busy}
          onChange={(event) => {
            setName(event.target.value)
            setError('')
          }}
        />
        {inline && (
          <>
            <Button type="button" variant="ghost" size="icon-sm" aria-label={t('lumi.common.save', 'Save')} disabled={busy} onClick={() => void submit()}>{busy ? <Spinner /> : <CheckIcon />}</Button>
            <Button type="button" variant="ghost" size="icon-sm" aria-label={t('lumi.common.cancel', 'Cancel')} disabled={busy} onClick={close}><XIcon /></Button>
          </>
        )}
      </div>
      {error && <p id={errorId} className="lumi-tree__action-error" role="alert">{error}</p>}
    </div>
  )
  const openMenu = (node: TreeItem, event: MouseEvent | KeyboardEvent): boolean => {
    if ((event.target as HTMLElement).closest('input'))
      return false
    const source = index.get(optionKey(node.value))?.node ?? node
    if (!Object.values(permissions(source)).some(Boolean))
      return false
    event.preventDefault()
    event.stopPropagation()
    begin(source, 'menu')
    return true
  }
  const menuKeys = (event: KeyboardEvent<HTMLDivElement>): void => {
    event.stopPropagation()
    const buttons = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')]
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement)
    if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
      event.preventDefault()
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : (at + (event.key === 'ArrowUp' ? -1 : 1) + buttons.length) % buttons.length
      buttons[next]?.focus()
    }
    else if (event.key === 'Tab') {
      close()
    }
  }
  const renderMore = (node: TreeItem): ReactElement | null => {
    const key = optionKey(node.value)
    const source = index.get(key)?.node ?? node
    const allowed = permissions(source)
    if (!Object.values(allowed).some(Boolean))
      return null
    const selected = active?.key === key
    const mode = selected ? active.mode : undefined
    const opened = selected && mode !== 'rename'
    const label = t('lumi.tree.actions', 'Actions for {name}', { name: node.label })
    return (
      <Popover
        open={opened}
        onOpenChange={(open) => {
          if (open)
            begin(source, 'menu')
          else if (mode !== 'rename')
            close()
        }}
      >
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="lumi-tree__more"
            aria-label={label}
            aria-haspopup="menu"
            disabled={busy}
            onClick={event => event.stopPropagation()}
            onKeyDown={(event) => {
              event.stopPropagation()
              if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10'))
                openMenu(source, event)
            }}
          >
            <MoreHorizontalIcon />
          </Button>
        </PopoverTrigger>
        <PopoverContent
          ref={panelRef}
          className="lumi-tree__action-panel"
          align="start"
          collisionPadding={8}
          role={mode === 'menu' ? 'menu' : mode === 'delete' ? 'alertdialog' : 'dialog'}
          aria-label={mode === 'menu' ? label : mode === 'delete' ? t('lumi.tree.delete', 'Delete folder') : t('lumi.tree.create', 'New subfolder')}
          aria-describedby={mode === 'delete' ? descriptionId : undefined}
          aria-busy={busy || undefined}
          onClick={event => event.stopPropagation()}
          onKeyDown={mode === 'menu' ? menuKeys : event => event.stopPropagation()}
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            if (latest.current?.mode === 'rename')
              inputRef.current?.focus()
          }}
          onInteractOutside={(event) => {
            if (busy)
              event.preventDefault()
          }}
        >
          {mode === 'menu'
            ? (
                <>
                  {allowed.create && <Button type="button" variant="ghost" role="menuitem" onClick={() => begin(source, 'create')}>{t('lumi.tree.create', 'New subfolder')}</Button>}
                  {allowed.rename && <Button type="button" variant="ghost" role="menuitem" onClick={() => begin(source, 'rename')}>{t('lumi.tree.rename', 'Rename folder')}</Button>}
                  {allowed.delete && <Button type="button" variant="ghost" role="menuitem" className="text-destructive" onClick={() => begin(source, 'delete')}>{t('lumi.tree.delete', 'Delete folder')}</Button>}
                </>
              )
            : (
                <>
                  <p className="lumi-tree__action-heading">{mode === 'delete' ? t('lumi.tree.deleteName', 'Delete “{name}”?', { name: node.label }) : t('lumi.tree.createIn', 'New folder in “{name}”', { name: node.label })}</p>
                  {mode === 'create' && field(false)}
                  {mode === 'delete' && (
                    <>
                      <p id={descriptionId} className="lumi-tree__action-hint">{t('lumi.tree.emptyOnly', 'Only empty folders can be deleted.')}</p>
                      {error && <p className="lumi-tree__action-error" role="alert">{error}</p>}
                    </>
                  )}
                  <div className="lumi-tree__action-footer">
                    <Button type="button" variant="outline" size="sm" data-tree-cancel="" disabled={busy} onClick={close}>{t('lumi.common.cancel', 'Cancel')}</Button>
                    <Button type="button" variant={mode === 'delete' ? 'destructive' : 'default'} size="sm" disabled={busy} onClick={() => void submit()}>
                      {busy && <Spinner />}
                      {mode === 'delete' ? t('lumi.common.delete', 'Delete') : t('lumi.common.save', 'Save')}
                    </Button>
                  </div>
                </>
              )}
        </PopoverContent>
      </Popover>
    )
  }
  return {
    openMenu,
    renderMore,
    isEditing: (node: TreeItem) => active?.key === optionKey(node.value) && active.mode === 'rename',
    renderEditor: () => field(true),
    keyDown: (node: TreeItem, event: KeyboardEvent): boolean => (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) && openMenu(node, event),
  }
}
