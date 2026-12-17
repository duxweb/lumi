import type { ReactElement, ReactNode } from 'react'
import type { LumiAdminMenuGroup, LumiAdminMenuItem } from '../../types.js'
import type { ShellChromeIcon } from '../ShellIcon.js'
import { useLocale, useTranslate } from '@duxweb/lumi'
import { avatarConfig, LumiAvatarDrawing, LumiTooltip, readAvatar } from '@duxweb/lumi-ui'
import { useEffect, useMemo, useState } from 'react'
import { useAdminDrawerOptional } from '../../routedDrawer.js'
import {
  useShellChrome,
  useShellEventEmitter,
  useShellHeaderEnd,
  useShellSearch,
} from '../ShellContext.js'
import { ShellChrome, ShellIcon } from '../ShellIcon.js'

export const MOBILE_NAVIGATION_ID = 'lumi-admin-mobile-navigation'

export function cx(
  ...values: Array<string | false | null | undefined>
): string {
  return values.filter(Boolean).join(' ')
}

/** A portaled flyout must not outlive its desktop trigger on a narrow screen. */
export function useRailPopover(): [boolean, (open: boolean) => void] {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!open || typeof window.matchMedia !== 'function')
      return
    const screen = window.matchMedia('(min-width: 768px)')
    const close = (): void => setOpen(false)
    screen.addEventListener('change', close)
    return () => screen.removeEventListener('change', close)
  }, [open])
  return [open, setOpen]
}

export function useShellText(): (value: LumiAdminMenuItem['label']) => string {
  return value => value
}

export function useFilteredGroups(
  groups: readonly LumiAdminMenuGroup[],
): LumiAdminMenuGroup[] {
  const { query } = useShellSearch()
  const locale = useLocale()
  const text = useShellText()
  const normalized = query.trim().toLocaleLowerCase(locale)
  return useMemo(() => {
    const filterItems = (
      items: readonly LumiAdminMenuItem[],
    ): LumiAdminMenuItem[] =>
      items.flatMap<LumiAdminMenuItem>((item) => {
        const label = text(item.label).toLocaleLowerCase(locale)
        if (item.type === 'directory') {
          if (!normalized || label.includes(normalized))
            return [item]
          const children = filterItems(item.children)
          return children.length > 0 ? [{ ...item, children }] : []
        }
        const value = `${label} ${item.type === 'link' ? item.href : item.path}`.toLocaleLowerCase(locale)
        return !normalized || value.includes(normalized) ? [item] : []
      })
    return groups
      .map(group => ({ ...group, items: filterItems(group.items) }))
      .filter(group => group.items.length > 0)
  }, [groups, locale, normalized, text])
}

/**
 * The app or workspace mark: the logo image when there is one, otherwise the
 * title's initial on the info colour (`.lumi-brand-mark`). Decorative — the
 * name is always written beside it or carried by the control around it.
 */
export function BrandMark({ title, logo, className }: { title: string, logo?: string | undefined, className?: string }): ReactElement {
  return logo
    ? <img src={logo} alt="" className={cx('shrink-0 object-contain', className)} />
    : <span aria-hidden className={cx('lumi-brand-mark', className)}>{title.slice(0, 1).toUpperCase()}</span>
}

export function ShellBrand({ className }: { className: string }): ReactNode {
  const { app } = useShellChrome()
  return <BrandMark title={app.title} logo={app.logo} className={className} />
}

export function ShellAvatar({ className }: { className: string }): ReactNode {
  const shell = useShellChrome()
  const identity = shell.identity.value as { name?: string, avatar?: string | null } | undefined
  // The account's own avatar: an uploaded image, a picked face, or the face drawn from the name.
  const value = readAvatar(identity?.avatar)
  return (
    <span aria-hidden className={cx('block shrink-0 overflow-hidden rounded-full bg-sidebar-accent', className)} data-slot="shell-avatar">
      {value && 'image' in value
        ? <img src={value.image} alt="" className="size-full object-cover" />
        : <LumiAvatarDrawing config={value?.config ?? avatarConfig(identity?.name || '?')} />}
    </span>
  )
}

/** A chrome button with an optional caption on wider screens. */
export function ShellIconButton(props: {
  icon: ShellChromeIcon
  caption?: string
  label: string
  onClick: () => void
  role?: 'menuitem'
  testId?: string
  state?: string
  className?: string
  disabled?: boolean
  /** A toggle that is on reads in the info colour, as the design's `.ibtn.on`. */
  pressed?: boolean
  expanded?: boolean
  tooltipSide?: 'top' | 'right' | 'bottom' | 'left'
}): ReactElement {
  return (
    <LumiTooltip content={props.label} side={props.tooltipSide ?? 'bottom'}>
      <button
        type="button"
        role={props.role}
        aria-label={props.label}
        data-testid={props.testId}
        data-state={props.state}
        aria-pressed={props.pressed}
        aria-expanded={props.expanded}
        disabled={props.disabled}
        className={cx(
          'lumi-shell-icon-button inline-grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50',
          props.className,
        )}
        onClick={props.onClick}
      >
        <ShellChrome name={props.icon} className="size-4" />
        {props.caption && <span className="hidden text-label md:inline">{props.caption}</span>}
      </button>
    </LumiTooltip>
  )
}

export function ShellThemeToggle({
  testId,
  tooltipSide,
}: {
  testId?: string
  tooltipSide?: 'top' | 'right' | 'bottom' | 'left'
}): ReactElement {
  const shell = useShellChrome()
  const translate = useTranslate()
  const next
    = shell.colorMode.preference === 'light'
      ? 'dark'
      : shell.colorMode.preference === 'dark'
        ? 'system'
        : 'light'
  return (
    <ShellIconButton
      icon={
        shell.colorMode.preference === 'system'
          ? 'monitor'
          : shell.colorMode.preference === 'dark'
            ? 'moon'
            : 'sun'
      }
      label={translate('lumi.admin.toggleTheme', undefined, 'Toggle theme')}
      onClick={() => shell.colorMode.set(next)}
      testId={testId}
      state={shell.colorMode.preference}
      tooltipSide={tooltipSide}
    />
  )
}

/**
 * The header's trailing edge. Manifest header actions render first — the shell
 * owns the button and hands each click to the routed drawer, the router, or
 * the runtime event emitter, so the manifest stays declarative — then the
 * shell's single-button theme cycle, then the host's `headerEnd` slot for chrome
 * the shell cannot supply the feature for.
 */
export function ShellHeaderEnd({ theme = true }: { theme?: boolean } = {}): ReactNode {
  const shell = useShellChrome()
  const emit = useShellEventEmitter()
  const drawer = useAdminDrawerOptional()
  const content = useShellHeaderEnd()
  const translate = useTranslate()
  const actions = shell.app.header?.actions ?? []
  return (
    <div className="flex shrink-0 items-center gap-1">
      {actions.map((action) => {
        const label = action.labelKey ? translate(action.labelKey, undefined, action.label) : action.label
        return (
          <LumiTooltip key={action.name} content={label} side="bottom">
            <button
              type="button"
              data-testid={`admin-header-${action.name}`}
              aria-label={label}
              className="inline-grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              onClick={() => {
                if (action.drawer)
                  drawer?.open(action.drawer)
                if (action.href)
                  shell.navigation.navigate(action.href)
                if (action.event)
                  void emit?.({ name: action.event, payload: {} })
              }}
            >
              <ShellIcon name={action.icon} className="size-4" />
            </button>
          </LumiTooltip>
        )
      })}
      {theme ? <ShellThemeToggle testId="admin-header-theme" /> : null}
      {content}
    </div>
  )
}
