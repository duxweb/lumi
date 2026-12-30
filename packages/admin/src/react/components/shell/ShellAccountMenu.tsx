import type { ReactElement, KeyboardEvent as ReactKeyboardEvent, ReactNode, RefObject } from 'react'
import type { ShellColorModePreference } from '../../types.js'
import { useTranslate } from '@duxweb/lumi'
import { LumiColorSwatches, LumiSwitch } from '@duxweb/lumi-ui'
import { useContext, useEffect, useId, useRef } from 'react'
import { AdminBrandContext } from '../../colorMode.js'
import { LumiSegmented } from '../../pages/LumiSegmented.js'
import { useShellChrome } from '../ShellContext.js'
import { ShellChrome } from '../ShellIcon.js'
import { cx, ShellAvatar, ShellIconButton } from './primitives.js'

/** Roving focus for the `<details>` menus the shell opens from its own chrome. */
export function moveMenuFocus(event: ReactKeyboardEvent<HTMLElement>): void {
  if (event.defaultPrevented || !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key))
    return
  const items = Array.from(
    event.currentTarget.querySelectorAll<HTMLButtonElement>(
      '[role="menuitem"], [role="menuitemradio"], button[aria-pressed], [role="switch"], [role="radio"][tabindex="0"]',
    ),
  )
  if (items.length === 0)
    return
  event.preventDefault()
  const current = items.indexOf(document.activeElement as HTMLButtonElement)
  const next
    = event.key === 'Home'
      ? 0
      : event.key === 'End'
        ? items.length - 1
        : event.key === 'ArrowDown'
          ? (current + 1 + items.length) % items.length
          : (current - 1 + items.length) % items.length
  items[next]?.focus()
}

/** Shared keyboard and outside-click handling for the account and sign-in menus. */
export function useDetailsMenu(): {
  menu: RefObject<HTMLDetailsElement | null>
  trigger: RefObject<HTMLElement | null>
  close: (restoreFocus: boolean) => void
  onKeyDown: (event: ReactKeyboardEvent<HTMLElement>) => void
} {
  const menu = useRef<HTMLDetailsElement>(null)
  const trigger = useRef<HTMLElement>(null)
  const close = (restoreFocus: boolean): void => {
    menu.current?.removeAttribute('open')
    if (restoreFocus)
      trigger.current?.focus()
  }

  useEffect(() => {
    const onPointerDown = (event: PointerEvent): void => {
      if (menu.current?.open && !menu.current.contains(event.target as Node))
        menu.current.removeAttribute('open')
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [])

  const onKeyDown = (event: ReactKeyboardEvent<HTMLElement>): void => {
    if (event.key === 'Escape') {
      event.preventDefault()
      close(true)
    }
  }
  return { menu, trigger, close, onKeyDown }
}

const THEME_MODES = [
  {
    value: 'light',
    icon: 'sun',
    key: 'lumi.admin.themeLight',
    fallback: 'Light',
  },
  {
    value: 'dark',
    icon: 'moon',
    key: 'lumi.admin.themeDark',
    fallback: 'Dark',
  },
  {
    value: 'system',
    icon: 'monitor',
    key: 'lumi.admin.themeSystem',
    fallback: 'System',
  },
] as const

/**
 * Light, dark and system as one segmented track. Inside a menu the segments
 * are `menuitemradio`s; standing alone (the sign-in page) they are a radio
 * group with arrow-key selection and a single tab stop.
 */
export function ThemeModeSwitch({
  value,
  onChange,
  inMenu = true,
  labelId,
  label,
  testIdPrefix = 'admin-theme',
  className,
}: {
  value: ShellColorModePreference
  onChange: (value: ShellColorModePreference) => void
  inMenu?: boolean
  labelId?: string
  label?: string
  testIdPrefix?: string
  className?: string
}): ReactElement {
  const translate = useTranslate()
  const select = (index: number, element: HTMLElement): void => {
    const mode = THEME_MODES[(index + THEME_MODES.length) % THEME_MODES.length]!
    onChange(mode.value)
    element.querySelector<HTMLElement>(`[data-value="${mode.value}"]`)?.focus()
  }
  return (
    <div
      role={inMenu ? 'group' : 'radiogroup'}
      aria-labelledby={labelId}
      aria-label={labelId ? undefined : label}
      className={cx(
        'inline-flex h-7 shrink-0 items-center rounded-lg bg-muted p-[3px]',
        className,
      )}
      onKeyDown={inMenu
        ? undefined
        : (event) => {
            const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key]
            if (step === undefined)
              return
            event.preventDefault()
            select(THEME_MODES.findIndex(mode => mode.value === value) + step, event.currentTarget)
          }}
    >
      {THEME_MODES.map(mode => (
        <button
          key={mode.value}
          type="button"
          role={inMenu ? 'menuitemradio' : 'radio'}
          data-value={mode.value}
          data-testid={`${testIdPrefix}-${mode.value}`}
          aria-checked={value === mode.value}
          aria-label={translate(mode.key, undefined, mode.fallback)}
          title={translate(mode.key, undefined, mode.fallback)}
          tabIndex={inMenu || value === mode.value ? undefined : -1}
          className={cx(
            'grid h-full w-8 place-items-center rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            value === mode.value
              ? '[background:var(--lumi-segment-bg)] [color:var(--lumi-segment-fg)] [box-shadow:var(--lumi-segment-shadow)]'
              : 'text-muted-foreground hover:text-foreground',
          )}
          onClick={() => onChange(mode.value)}
        >
          <ShellChrome name={mode.icon} className="size-3.5" />
        </button>
      ))}
    </div>
  )
}

/**
 * The account menu allows direct selection; the separate header control cycles
 * through the same light, dark, and system preferences with one button.
 */
function ShellThemeSwitch({
  labelId,
  onSelect,
  className,
}: {
  labelId?: string
  onSelect?: () => void
  className?: string
}): ReactElement {
  const shell = useShellChrome()
  return (
    <ThemeModeSwitch
      value={shell.colorMode.preference}
      labelId={labelId}
      className={className}
      onChange={(value) => {
        shell.colorMode.set(value)
        onSelect?.()
      }}
    />
  )
}

/**
 * Languages one row each, the current one checked: `menuitemradio`s inside a
 * menu, otherwise a radio group.
 */
export function LocaleOptions({
  value,
  options,
  onChange,
  inMenu = false,
  testIdPrefix = 'admin-locale',
  className,
}: {
  value: string
  options: readonly { value: string, label: string }[]
  onChange: (value: string) => void
  inMenu?: boolean
  testIdPrefix?: string
  className?: string
}): ReactElement {
  const translate = useTranslate()
  const labelId = useId()
  return (
    <div role={inMenu ? 'group' : 'radiogroup'} aria-labelledby={labelId} className={className}>
      <span id={labelId} className="block px-2.5 py-1 text-caption text-muted-foreground">
        {translate('lumi.admin.language', undefined, 'Language')}
      </span>
      {options.map(option => (
        <button
          key={option.value}
          type="button"
          role={inMenu ? 'menuitemradio' : 'radio'}
          lang={option.value}
          data-testid={`${testIdPrefix}-${option.value}`}
          aria-checked={value === option.value}
          className="flex min-h-8 w-full items-center justify-between gap-2 rounded-sm px-2.5 text-left text-label hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
          onClick={() => onChange(option.value)}
        >
          {option.label}
          {value === option.value
            ? <ShellChrome name="check" className="size-3.5 shrink-0" />
            : null}
        </button>
      ))}
    </div>
  )
}

/**
 * The languages the app offers, one row each with the current one checked.
 * Absent until the manifest lists at least two.
 */
export function ShellLocaleOptions({ inMenu = false, onSelect, className }: { inMenu?: boolean, onSelect?: () => void, className?: string }): ReactNode {
  const shell = useShellChrome()
  if (shell.locale.options.length < 2)
    return null
  return (
    <LocaleOptions
      value={shell.locale.value}
      options={shell.locale.options}
      inMenu={inMenu}
      className={className}
      onChange={(value) => {
        shell.locale.set(value)
        onSelect?.()
      }}
    />
  )
}

export function ShellProfileButton({ onSelect }: { onSelect?: () => void }): ReactNode {
  const { app, navigation } = useShellChrome()
  const translate = useTranslate()
  const path = app.profile
  if (!path)
    return null
  return (
    <ShellIconButton
      icon="user"
      role={onSelect ? 'menuitem' : undefined}
      label={translate('lumi.admin.profile', undefined, 'Profile')}
      testId={onSelect ? 'admin-profile' : 'admin-mobile-profile'}
      tooltipSide="top"
      onClick={() => {
        onSelect?.()
        navigation.navigate(path)
      }}
    />
  )
}

/**
 * The desktop account entry follows the header theme switch. Identity details,
 * the same theme choices, and sign-out remain available inside its menu.
 */
export function ShellAccountMenu({
  placement = 'header',
}: {
  /** `rail` opens the menu beside the rail's foot instead of below the header. */
  placement?: 'header' | 'rail'
} = {}): ReactElement {
  const shell = useShellChrome()
  const translate = useTranslate()
  const { menu, trigger, close, onKeyDown } = useDetailsMenu()

  const name
    = shell.identity.value?.name
      ?? translate('lumi.admin.user', undefined, 'User')
  const themeLabelId = useId()
  const labelsId = useId()
  const tabsFollowMenuId = useId()
  const brand = useContext(AdminBrandContext)
  const brandLabel = translate('lumi.admin.brand', undefined, 'Brand color')
  const layoutLabel = translate('lumi.admin.layout', undefined, 'Layout')
  return (
    <details
      ref={menu}
      className="relative shrink-0"
      onKeyDown={onKeyDown}
    >
      <summary
        ref={trigger}
        data-testid="admin-account"
        aria-label={translate('lumi.admin.account', undefined, 'Account')}
        aria-haspopup="menu"
        className="grid size-7 cursor-pointer list-none place-items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden"
      >
        <ShellAvatar className="size-7 text-caption" />
      </summary>
      <div
        role="menu"
        className={cx(
          'lumi-glass-panel absolute z-(--lumi-z-popover) max-h-[calc(100dvh-6rem)] w-[17rem] overflow-y-auto rounded-md p-1 text-popover-foreground',
          placement === 'rail' ? 'bottom-0 left-full ml-2' : 'right-0 top-full mt-1',
        )}
        onKeyDown={moveMenuFocus}
      >
        <div className="flex items-center gap-2 py-2 pl-2.5 pr-2">
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span
              data-testid="admin-user"
              className="truncate text-label text-foreground"
            >
              {name}
            </span>
            {shell.identity.value?.email
              ? (
                  <span className="truncate text-caption text-muted-foreground">
                    {shell.identity.value.email}
                  </span>
                )
              : null}
          </div>
          <ShellProfileButton onSelect={() => close(true)} />
        </div>
        <div className="my-1 h-px bg-border" aria-hidden />
        {/* Three modes, one row, one shared control. */}
        <div className="flex items-center gap-2 px-2 py-1 text-label">
          <span id={themeLabelId}>
            {translate('lumi.admin.theme', undefined, 'Theme')}
          </span>
          <ShellThemeSwitch
            labelId={themeLabelId}
            className="ml-auto"
            onSelect={() => close(true)}
          />
        </div>
        {brand && (
          <div className="flex min-h-9 items-center justify-between gap-2 px-2 text-label">
            <span className="shrink-0">{brandLabel}</span>
            <LumiColorSwatches
              ariaLabel={brandLabel}
              size="sm"
              value={brand.value}
              onChange={brand.set}
              swatches={[
                { value: brand.site, label: translate('lumi.admin.siteBrand', undefined, 'Site default') },
                { value: '#2d5bff', label: translate('lumi.admin.blue', undefined, 'Blue') },
                { value: '#7652e8', label: translate('lumi.admin.violet', undefined, 'Violet') },
                { value: '#e85088', label: translate('lumi.admin.rose', undefined, 'Rose') },
                { value: '#f97316', label: translate('lumi.admin.orange', undefined, 'Orange') },
                { value: '#109968', label: translate('lumi.admin.green', undefined, 'Green') },
              ]}
            />
          </div>
        )}
        <div className="flex items-center justify-between gap-2 px-2 py-1 text-label">
          <span>{layoutLabel}</span>
          <LumiSegmented
            className="lumi-shell-width"
            ariaLabel={layoutLabel}
            options={[
              { value: 'bounded', label: translate('lumi.admin.maxWidth', undefined, 'Max width'), icon: <span aria-hidden className="lumi-shell-width__preview" /> },
              { value: 'full', label: translate('lumi.admin.fullWidth', undefined, 'Full width'), icon: <span aria-hidden className="lumi-shell-width__preview" data-wide /> },
            ]}
            value={shell.display.fullWidth ? 'full' : 'bounded'}
            onChange={value => shell.display.set({ fullWidth: value === 'full' })}
          />
        </div>
        {shell.app.layout === 'dual' && (
          <div className="flex min-h-9 items-center justify-between gap-2 px-2 text-label">
            <label htmlFor={labelsId} className="cursor-pointer">{translate('lumi.admin.moduleLabels', undefined, 'Show module names')}</label>
            <LumiSwitch id={labelsId} value={shell.display.moduleLabels} onChange={value => shell.display.set({ moduleLabels: Boolean(value) })} />
          </div>
        )}
        {shell.tabs.enabled && shell.tabs.canFollowMenu && (
          <div className="flex min-h-9 items-center justify-between gap-2 px-2 text-label">
            <label htmlFor={tabsFollowMenuId} className="cursor-pointer">{translate('lumi.admin.tabsFollowMenu', undefined, 'Tabs follow menu')}</label>
            <LumiSwitch id={tabsFollowMenuId} value={shell.display.tabsFollowMenu} onChange={value => shell.display.set({ tabsFollowMenu: Boolean(value) })} />
          </div>
        )}
        {shell.locale.options.length > 1
          ? (
              <>
                <div className="my-1 h-px bg-border" aria-hidden />
                <ShellLocaleOptions inMenu onSelect={() => close(true)} />
              </>
            )
          : null}
        {shell.auth.available
          ? (
              <>
                <div className="my-1 h-px bg-border" aria-hidden />
                <button
                  type="button"
                  role="menuitem"
                  data-testid="admin-logout"
                  disabled={shell.auth.pending}
                  className="flex min-h-8 w-full items-center gap-2 rounded-sm px-2.5 text-left text-label hover:bg-accent focus-visible:bg-accent focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                  onClick={() => {
                    close(false)
                    void shell.auth.logout()
                  }}
                >
                  <ShellChrome
                    name="log-out"
                    className="size-3.5 shrink-0 text-muted-foreground"
                  />
                  {translate('lumi.admin.logout', undefined, 'Logout')}
                </button>
              </>
            )
          : null}
      </div>
    </details>
  )
}
