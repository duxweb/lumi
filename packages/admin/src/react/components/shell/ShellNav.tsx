import type { ReactElement, ReactNode } from 'react'
import type { AdminMenuDirectoryItem, AdminMenuLinkItem, AdminMenuPageItem } from '../../../menu.js'
import type { LumiAdminMenuGroup, LumiAdminMenuItem } from '../../types.js'
import { useTranslate } from '@duxweb/lumi'
import { LumiPopover, LumiTooltip } from '@duxweb/lumi-ui'
import { useEffect, useId, useState } from 'react'
import { Link } from 'react-router'
import { flattenAdminMenuPages } from '../../../menu.js'
import { useShellChrome, useShellMenuBadge, useShellSearch } from '../ShellContext.js'
import { ShellChrome, ShellIcon } from '../ShellIcon.js'
import { cx, useFilteredGroups, useRailPopover, useShellText } from './primitives.js'

function ShellNavLink({
  item,
  surface = 'sidebar',
}: {
  item: AdminMenuPageItem
  surface?: 'sidebar' | 'main'
}): ReactElement {
  const shell = useShellChrome()
  const text = useShellText()
  const active = shell.active.item?.path === item.path
  const badge = useShellMenuBadge(item.name)
  return (
    <Link
      to={item.path}
      data-testid={`nav-${item.name}`}
      aria-current={active ? 'page' : undefined}
      className={cx(
        'lumi-shell-nav-link flex h-8 items-center gap-2.5 rounded-lg px-2.5 text-body transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        surface === 'main'
          ? active
            ? 'bg-accent text-accent-foreground'
            : 'text-foreground hover:bg-accent hover:text-accent-foreground'
          : active
            ? 'bg-sidebar-accent text-sidebar-accent-foreground'
            : 'text-[color:var(--lumi-fg-secondary)] hover:bg-[color-mix(in_oklch,var(--sidebar-accent)_55%,transparent)] hover:text-sidebar-accent-foreground',
      )}
      onClick={(event) => {
        event.preventDefault()
        shell.navigation.navigate(item.path)
      }}
    >
      <ShellIcon
        name={item.icon}
        className={cx(
          'size-4 shrink-0',
          active ? 'text-foreground' : 'text-[color:var(--lumi-fg-secondary)]',
        )}
      />
      <span className="min-w-0 flex-1 truncate">{text(item.label)}</span>
      {badge
        ? <span data-slot="menu-badge" data-tone={badge.tone ?? 'neutral'}>{badge.label}</span>
        : null}
    </Link>
  )
}

/** A menu entry that leaves the Admin: a plain anchor, in a new browser tab unless the entry says `_self`. */
function ShellNavAnchor({
  item,
  surface,
}: {
  item: AdminMenuLinkItem
  surface: 'sidebar' | 'main'
}): ReactElement {
  const text = useShellText()
  const external = item.target !== '_self'
  return (
    <a
      href={item.href}
      target={external ? '_blank' : undefined}
      rel={external ? 'noopener noreferrer' : undefined}
      data-testid={`nav-${item.name}`}
      className={cx(
        'lumi-shell-nav-link flex h-8 items-center gap-2.5 rounded-lg px-2.5 text-body transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        surface === 'main'
          ? 'text-foreground hover:bg-accent hover:text-accent-foreground'
          : 'text-[color:var(--lumi-fg-secondary)] hover:bg-[color-mix(in_oklch,var(--sidebar-accent)_55%,transparent)] hover:text-sidebar-accent-foreground',
      )}
    >
      <ShellIcon name={item.icon} className="size-4 shrink-0 text-[color:var(--lumi-fg-secondary)]" />
      <span className="min-w-0 flex-1 truncate">{text(item.label)}</span>
    </a>
  )
}

function ShellMenuEntry({
  item,
  surface,
}: {
  item: LumiAdminMenuItem
  surface: 'sidebar' | 'main'
}): ReactElement {
  const text = useShellText()
  const contentId = useId()
  const [expanded, setExpanded] = useState(true)
  if (item.type === 'link')
    return <ShellNavAnchor item={item} surface={surface} />
  if (item.type !== 'directory')
    return <ShellNavLink item={item} surface={surface} />

  return (
    <div className="space-y-0.5">
      <button
        type="button"
        data-testid={`nav-${item.name}`}
        aria-controls={contentId}
        aria-expanded={expanded}
        className={cx(
          'lumi-shell-nav-folder flex h-8 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-body text-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          surface === 'sidebar'
          && 'text-[color:var(--lumi-fg-secondary)] hover:bg-[color-mix(in_oklch,var(--sidebar-accent)_55%,transparent)] hover:text-sidebar-foreground',
        )}
        onClick={() => setExpanded(value => !value)}
      >
        <ShellIcon name={item.icon ?? 'folder'} className="size-4 shrink-0" />
        <span className="min-w-0 flex-1 truncate">{text(item.label)}</span>
        <ShellChrome
          name={expanded ? 'chevron-down' : 'chevron-right'}
          className="size-3.5 shrink-0 text-muted-foreground"
        />
      </button>
      <div
        id={contentId}
        hidden={!expanded}
        className="space-y-0.5 ps-3"
      >
        {item.children.map(child => (
          <ShellMenuEntry key={child.name} item={child} surface={surface} />
        ))}
      </div>
    </div>
  )
}

export function ShellMenuGroup({
  group,
  panel = false,
  collapsible = false,
  surface = 'sidebar',
}: {
  group: LumiAdminMenuGroup
  panel?: boolean
  collapsible?: boolean
  surface?: 'sidebar' | 'main'
}): ReactElement {
  const { query } = useShellSearch()
  const text = useShellText()
  const contentId = useId()
  const [expanded, setExpanded] = useState(true)
  const searching = query.trim().length > 0

  useEffect(() => {
    if (searching)
      setExpanded(true)
  }, [searching])

  const collapsed = collapsible && !expanded

  return (
    <div
      data-collapsed={collapsed ? '' : undefined}
      className={cx(!collapsed && 'space-y-0.5', panel && 'lumi-shell-menu-group')}
    >
      {collapsible
        ? (
            <button
              type="button"
              data-testid={`admin-menu-group-${group.name}`}
              aria-controls={contentId}
              aria-expanded={expanded}
              className={cx(
                'group/menu-group flex h-7 w-full items-center gap-2 rounded-md px-2.5 text-left text-caption text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                surface === 'main' ? 'hover:bg-accent' : 'hover:bg-[color-mix(in_oklch,var(--sidebar-accent)_55%,transparent)]',
              )}
              onClick={() => setExpanded(value => !value)}
            >
              <span className="min-w-0 flex-1 truncate">{text(group.label)}</span>
              <ShellChrome
                name="chevron-right"
                className={cx(
                  'size-3.5 shrink-0 opacity-0 transition group-hover/menu-group:opacity-100 group-focus-visible/menu-group:opacity-100',
                  expanded ? 'rotate-90' : 'opacity-100',
                )}
              />
            </button>
          )
        : (
            <div className="flex h-7 items-center px-2.5 text-caption text-muted-foreground">
              {text(group.label)}
            </div>
          )}
      <div
        id={contentId}
        hidden={collapsed}
        className="space-y-0.5"
      >
        {group.items.map(item => (
          <ShellMenuEntry key={item.name} item={item} surface={surface} />
        ))}
      </div>
    </div>
  )
}

export function ShellNoResults(): ReactNode {
  const { query } = useShellSearch()
  const translate = useTranslate()
  return query.trim()
    ? (
        <p
          role="status"
          className="px-3 py-6 text-center text-label text-muted-foreground"
        >
          {translate(
            'lumi.admin.noSearchResults',
            undefined,
            'No matching navigation items',
          )}
        </p>
      )
    : null
}

/** Isolates sidebar search filtering so parent shell chrome does not re-render per keystroke. */
export function ShellFilteredMenuGroups({
  groups,
  panel = false,
  collapsible = false,
  surface = 'sidebar',
}: {
  groups: readonly LumiAdminMenuGroup[]
  panel?: boolean
  collapsible?: boolean
  surface?: 'sidebar' | 'main'
}): ReactElement {
  const filtered = useFilteredGroups(groups)
  return (
    <>
      {filtered.map(group => (
        <ShellMenuGroup key={group.name} group={group} panel={panel} collapsible={collapsible} surface={surface} />
      ))}
      <ShellNoResults />
    </>
  )
}

/** Keep the existing links, router guards and badge providers in the narrow layout. */
export function ShellIconRail(): ReactElement {
  const { groups } = useShellChrome()
  const text = useShellText()
  return (
    <>
      {groups.map(group => (
        <div key={group.name} role="group" aria-label={text(group.label)} className="lumi-shell-icon-group">
          {group.items.map(item => item.type === 'directory'
            ? <RailDirectory key={item.name} item={item} />
            : (
                <LumiTooltip key={item.name} content={text(item.label)} side="right">
                  <ShellMenuEntry item={item} surface="sidebar" />
                </LumiTooltip>
              ))}
        </div>
      ))}
    </>
  )
}

function RailDirectory({ item }: { item: AdminMenuDirectoryItem }): ReactElement {
  const { active } = useShellChrome()
  const text = useShellText()
  const [open, setOpen] = useRailPopover()
  const selected = flattenAdminMenuPages(item.children).some(child => child.path === active.item?.path)
  const label = text(item.label)

  useEffect(() => {
    setOpen(false)
  }, [active.pathname])

  return (
    <LumiPopover
      side="right"
      align="start"
      width="sm"
      title={label}
      open={open}
      onOpenChange={setOpen}
      trigger={(
        <LumiTooltip content={label} side="right">
          <button
            type="button"
            className="lumi-shell-nav-link"
            data-testid={`nav-${item.name}`}
            data-active={selected ? '' : undefined}
            aria-label={label}
          >
            <ShellIcon name={item.icon ?? 'folder'} />
          </button>
        </LumiTooltip>
      )}
    >
      <div
        className="lumi-shell-single-menu"
        onClick={(event) => {
          if (event.target instanceof Element && event.target.closest('a'))
            setOpen(false)
        }}
      >
        {item.children.map(child => <ShellMenuEntry key={child.name} item={child} surface="main" />)}
      </div>
    </LumiPopover>
  )
}
