import type { ReactElement, ReactNode } from 'react'
import { useTranslate } from '@duxweb/lumi'
import { LumiPopover } from '@duxweb/lumi-ui'
import { useEffect, useRef, useState } from 'react'
import { useShellChrome, useShellSearch } from '../ShellContext.js'
import { ShellChrome } from '../ShellIcon.js'
import { BrandMark, cx, useRailPopover } from './primitives.js'
import { moveMenuFocus } from './ShellAccountMenu.js'

const APPLE_PLATFORM_RE = /Mac|iPhone|iPod|iPad/i

export function ShellSearch({
  className,
  shortcut = false,
  minWidth,
}: {
  className: string
  shortcut?: boolean
  minWidth: 768 | 1200
}): ReactElement {
  const { query, setQuery } = useShellSearch()
  const translate = useTranslate()
  const input = useRef<HTMLInputElement>(null)
  const [shortcutHint, setShortcutHint] = useState('⌘K')

  useEffect(() => {
    if (typeof navigator !== 'undefined' && !APPLE_PLATFORM_RE.test(navigator.platform || navigator.userAgent))
      setShortcutHint('Ctrl K')
  }, [])

  useEffect(() => {
    if (!shortcut)
      return
    const onKeyDown = (event: KeyboardEvent): void => {
      if (
        !(event.metaKey || event.ctrlKey)
        || event.key.toLocaleLowerCase() !== 'k'
      ) {
        return
      }
      if (
        typeof window.matchMedia !== 'function'
        || !window.matchMedia(`(min-width: ${minWidth}px)`).matches
      ) {
        return
      }
      event.preventDefault()
      input.current?.focus()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [minWidth, shortcut])

  return (
    <label className={className}>
      <ShellChrome
        name="search"
        className="size-3.5 shrink-0 text-muted-foreground"
      />
      <input
        ref={input}
        data-slot="menu-search-input"
        data-testid="admin-menu-search"
        value={query}
        // The field's own surface is the label's; an inline transparent
        // background beats the adapter's `dark:bg-input/30` without stacking a
        // second copy of a translucent tint, as `bg-inherit` would.
        style={{ background: 'transparent' }}
        className="min-w-0 flex-1 border-0 text-label text-foreground outline-none placeholder:text-[color:var(--lumi-fg-secondary)]"
        placeholder={translate(
          'lumi.admin.search',
          undefined,
          'Search navigation...',
        )}
        aria-label={translate(
          'lumi.admin.search',
          undefined,
          'Search navigation...',
        )}
        onChange={event => setQuery(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            setQuery('')
            event.preventDefault()
          }
        }}
      />
      {query.length > 0
        ? (
            <button
              type="button"
              aria-label={translate('lumi.common.clear', undefined, 'Clear')}
              className="grid size-5 shrink-0 place-items-center rounded-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              onClick={() => {
                setQuery('')
                input.current?.focus()
              }}
            >
              <ShellChrome name="x" className="size-3.5" />
            </button>
          )
        : shortcut
          ? (
              <kbd className="shrink-0 rounded-sm px-1 py-[3px] font-sans text-caption leading-none text-[color:var(--lumi-fg-secondary)]">
                {shortcutHint}
              </kbd>
            )
          : null}
    </label>
  )
}

/**
 * The sidebar head: the current workspace with its mark, name and description.
 * With two or more `app.workspaces` it opens a menu to switch between them;
 * otherwise it shows the app title and subtitle.
 */
export function ShellWorkspace({ compact = false }: { compact?: boolean }): ReactElement {
  const [open, setOpen] = useRailPopover()
  const shell = useShellChrome()
  const translate = useTranslate()
  const menu = useRef<HTMLDetailsElement>(null)
  const trigger = useRef<HTMLElement>(null)
  const current = shell.workspace.current
  const label = current?.label ?? shell.app.title
  const description = current ? current.description : shell.app.subtitle
  const logo = current?.logo ?? shell.app.logo
  const switchable = shell.workspace.options.length > 1

  useEffect(() => {
    if (!switchable || compact)
      return
    const onPointerDown = (event: PointerEvent): void => {
      if (menu.current?.open && !menu.current.contains(event.target as Node))
        menu.current.removeAttribute('open')
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [switchable, compact])

  const mark = (item: { label: string, logo?: string | undefined }, size: string): ReactNode => item.logo
    ? <img src={item.logo} alt="" className={cx('shrink-0 rounded-lg object-cover', size)} />
    : <BrandMark title={item.label} className={cx('rounded-lg text-label', size)} />
  const body = (
    <>
      {mark({ label, logo }, 'size-7')}
      <span className="min-w-0 flex-1 text-left">
        <strong className="block truncate text-body leading-tight font-semibold">{label}</strong>
        {description ? <small className="block truncate text-caption leading-snug text-muted-foreground">{description}</small> : null}
      </span>
    </>
  )
  if (!switchable)
    return <div data-testid="admin-workspace" className="lumi-shell-workspace-head flex h-9 w-full min-w-0 items-center gap-2.5 rounded-lg px-2">{body}</div>

  const close = (restoreFocus: boolean): void => {
    setOpen(false)
    menu.current?.removeAttribute('open')
    if (restoreFocus)
      trigger.current?.focus()
  }
  const options = shell.workspace.options.map((option) => {
    const selected = option.value === current?.value
    return (
      <button
        key={option.value}
        type="button"
        role="menuitemradio"
        aria-checked={selected}
        data-testid={`admin-workspace-${option.value}`}
        className="flex min-h-10 w-full items-center gap-2.5 rounded-sm px-2 text-left text-label hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
        onClick={() => {
          close(true)
          if (!selected)
            shell.workspace.select(option.value)
        }}
      >
        {mark(option, 'size-6')}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-foreground">{option.label}</span>
          {option.description ? <span className="block truncate text-caption text-muted-foreground">{option.description}</span> : null}
        </span>
        {selected ? <ShellChrome name="check" className="size-4 shrink-0 text-[color:var(--lumi-text-info)]" /> : null}
      </button>
    )
  })
  const switchLabel = translate('lumi.admin.switchWorkspace', { name: label }, 'Switch workspace, current: {name}')
  if (compact) {
    return (
      <LumiPopover
        side="right"
        align="start"
        width="sm"
        aria-label={switchLabel}
        open={open}
        onOpenChange={setOpen}
        trigger={(
          <button type="button" className="lumi-shell-workspace-head" data-testid="admin-workspace" aria-label={switchLabel}>
            {mark({ label, logo }, 'size-7')}
          </button>
        )}
      >
        <div role="menu" onKeyDown={moveMenuFocus}>{options}</div>
      </LumiPopover>
    )
  }
  return (
    <details
      ref={menu}
      className="relative w-full min-w-0"
      onKeyDown={(event) => {
        if (event.key !== 'Escape')
          return
        event.preventDefault()
        close(true)
      }}
    >
      <summary
        ref={trigger}
        data-testid="admin-workspace"
        aria-haspopup="menu"
        aria-label={switchLabel}
        className="lumi-shell-workspace-head flex h-9 w-full min-w-0 cursor-pointer list-none items-center gap-2.5 rounded-lg px-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden"
      >
        {body}
        <ShellChrome name="chevrons-up-down" className="size-4 shrink-0 text-muted-foreground" />
      </summary>
      <div role="menu" className="lumi-glass-panel absolute inset-x-0 top-full z-(--lumi-z-popover) mt-1 rounded-md p-1 text-popover-foreground" onKeyDown={moveMenuFocus}>
        {options}
      </div>
    </details>
  )
}

/** The menu search atop the sidebar, when `app.search` is `sidebar`. */
export function ShellSidebarSearch({ minWidth }: { minWidth: 768 | 1200 }): ReactElement {
  return <ShellSearch className="lumi-shell-header-search lumi-shell-sidebar-search" shortcut minWidth={minWidth} />
}
