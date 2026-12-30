import type { ReactElement, ReactNode, Ref, RefObject } from 'react'
import type { LumiAdminModule } from '../../types.js'
import { useTranslate } from '@duxweb/lumi'
import { LumiScrollArea, LumiTooltip } from '@duxweb/lumi-ui'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { flattenAdminMenuPages } from '../../../menu.js'
import {
  useShellAssistant,
  useShellChrome,
  useShellMobileTrigger,
  useShellSearch,
} from '../ShellContext.js'
import { ShellChrome, ShellIcon } from '../ShellIcon.js'
import { MOBILE_NAVIGATION_ID, ShellAvatar, ShellBrand, ShellIconButton, ShellThemeToggle, useShellText } from './primitives.js'
import { ShellLocaleOptions, ShellProfileButton } from './ShellAccountMenu.js'
import { ShellFilteredMenuGroups } from './ShellNav.js'
import { ShellSearch } from './ShellSearch.js'

export function ShellSidebarToggle(): ReactElement {
  const { navigation, app } = useShellChrome()
  const { setQuery } = useShellSearch()
  const translate = useTranslate()
  return (
    <span className={`lumi-shell-${app.layout}-collapse-control`}>
      <ShellIconButton
        icon={navigation.collapsed ? 'panel-left-open' : 'panel-left-close'}
        label={navigation.collapsed ? translate('lumi.admin.expandSidebar', undefined, 'Expand sidebar') : translate('lumi.admin.collapseSidebar', undefined, 'Collapse sidebar')}
        expanded={!navigation.collapsed}
        onClick={() => {
          if (app.layout === 'single')
            setQuery('')
          navigation.toggleCollapsed()
        }}
        testId="admin-sidebar-toggle"
      />
    </span>
  )
}

export function ShellMobileButton({
  layout,
}: {
  layout: 'single' | 'dual'
}): ReactElement {
  const shell = useShellChrome()
  const translate = useTranslate()
  const setTrigger = useShellMobileTrigger()
  return (
    <button
      ref={setTrigger}
      type="button"
      data-layout={layout}
      data-testid="admin-mobile-navigation-trigger"
      aria-label={translate(
        'lumi.admin.openNavigation',
        undefined,
        'Open navigation',
      )}
      aria-controls={MOBILE_NAVIGATION_ID}
      aria-expanded={shell.navigation.mobileOpen}
      className="lumi-shell-mobile-trigger grid size-9 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      onClick={shell.navigation.openMobile}
    >
      <ShellChrome name="menu" className="size-4.5" />
    </button>
  )
}

export function ShellMobileNavigation(): ReactNode {
  const shell = useShellChrome()
  const translate = useTranslate()
  const panel = useRef<HTMLDivElement>(null)
  const close = useRef<HTMLButtonElement>(null)
  const { closeMobile, mobileOpen } = shell.navigation

  useEffect(() => {
    if (!mobileOpen)
      return
    close.current?.focus()
    const shellRoot = panel.current?.closest<HTMLElement>('[data-lumi-shell]')
    const overlay = panel.current?.parentElement
    const isolated = shellRoot
      ? Array.from(shellRoot.children)
          .filter(element => element !== overlay)
          .map((element) => {
            const node = element as HTMLElement
            const previous = {
              inert: node.inert,
              ariaHidden: node.getAttribute('aria-hidden'),
            }
            node.inert = true
            node.setAttribute('aria-hidden', 'true')
            return { node, previous }
          })
      : []
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.preventDefault()
        closeMobile()
        return
      }
      if (event.key !== 'Tab')
        return
      const focusable = Array.from(
        panel.current?.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      )
      const first = focusable[0]
      const last = focusable.at(-1)
      if (!first || !last)
        return
      if (!panel.current?.contains(document.activeElement)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus()
      }
      else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      }
      else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      isolated.forEach(({ node, previous }) => {
        node.inert = previous.inert
        if (previous.ariaHidden === null)
          node.removeAttribute('aria-hidden')
        else node.setAttribute('aria-hidden', previous.ariaHidden)
      })
    }
  }, [closeMobile, mobileOpen])

  if (!mobileOpen)
    return null
  return (
    <div
      data-testid="admin-mobile-navigation"
      className="lumi-shell-mobile-navigation fixed inset-0 z-(--lumi-z-overlay)"
    >
      <button
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        className="absolute inset-0 size-full bg-black/45"
        onClick={closeMobile}
      />
      <div
        ref={panel}
        id={MOBILE_NAVIGATION_ID}
        role="dialog"
        aria-modal="true"
        aria-label={translate('lumi.admin.navigation', undefined, 'Navigation')}
        className="absolute inset-y-0 left-0 flex w-[min(20rem,calc(100vw-3rem))] flex-col border-r border-sidebar-border bg-sidebar p-3 text-foreground shadow-[var(--shadow-overlay)]"
      >
        <div className="mb-4 flex min-h-11 items-center justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <ShellBrand className="size-9 rounded-xl" />
            <strong className="truncate">{shell.app.title}</strong>
          </div>
          <button
            ref={close}
            type="button"
            aria-label={translate(
              'lumi.admin.closeNavigation',
              undefined,
              'Close navigation',
            )}
            className="grid size-9 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            onClick={closeMobile}
          >
            <ShellChrome name="x" className="size-4.5" />
          </button>
        </div>
        <ShellSearch
          className="mb-4 flex h-10 shrink-0 items-center gap-2 rounded-md border border-border bg-background px-3 focus-within:ring-2 focus-within:ring-ring"
          minWidth={768}
        />
        <LumiScrollArea className="flex-1" viewportAs="nav" contentClassName={shell.app.layout === 'single' ? 'lumi-shell-single-menu space-y-4' : 'space-y-4'}>
          <ShellFilteredMenuGroups groups={shell.groups} />
        </LumiScrollArea>
        {shell.auth.error
          ? (
              <p role="alert" className="mt-2 text-caption text-destructive">
                {translate(
                  'lumi.admin.authError',
                  undefined,
                  'Session unavailable',
                )}
              </p>
            )
          : null}
        {shell.locale.options.length > 1
          ? <ShellLocaleOptions className="mt-3 shrink-0 border-t border-border pt-2" />
          : null}
        <div className="mt-3 flex shrink-0 items-center gap-2 border-t border-border pt-3">
          <ShellAvatar className="size-9 text-label" />
          <span
            data-testid="admin-mobile-user"
            className="min-w-0 flex-1 truncate text-label"
          >
            {shell.identity.value?.name
              ?? translate('lumi.admin.user', undefined, 'User')}
          </span>
          <ShellProfileButton />
          <ShellThemeToggle />
          {shell.auth.available
            ? (
                <ShellIconButton
                  icon="log-out"
                  label={translate('lumi.admin.logout', undefined, 'Logout')}
                  onClick={() => void shell.auth.logout()}
                  testId="admin-mobile-logout"
                  disabled={shell.auth.pending}
                />
              )
            : null}
        </div>
      </div>
    </div>
  )
}

export function ShellModuleEntry({
  module,
}: {
  module: LumiAdminModule
}): ReactElement {
  const shell = useShellChrome()
  const text = useShellText()
  const active = shell.active.module?.name === module.name
  const first = flattenAdminMenuPages(module.groups[0]?.items ?? [])[0]
  const label = text(module.label)
  const link = (
    <Link
      to={first?.path ?? '/'}
      data-testid={`module-${module.name}`}
      aria-label={label}
      data-active={active || undefined}
      className="lumi-shell-module relative mx-auto grid size-9 shrink-0 place-items-center rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      onClick={(event) => {
        event.preventDefault()
        shell.navigation.navigate(first?.path ?? '/')
      }}
    >
      <ShellIcon
        name={module.icon}
        className="size-4.5"
        fallback={<ShellChrome name="folder" className="size-4.5" />}
      />
      {shell.display.moduleLabels && <span className="w-full min-w-0 truncate text-center text-caption leading-4">{label}</span>}
    </Link>
  )
  return shell.display.moduleLabels ? link : <LumiTooltip content={label} side="right">{link}</LumiTooltip>
}

/** Separates page tools from the assistant toggle; absent with the toggle. */
export function ShellAssistantDivider(): ReactNode {
  const shell = useShellChrome()
  if (!shell.assistant.available)
    return null
  return <span aria-hidden className="lumi-shell-assistant-toggle mx-1.5 h-[18px] w-px bg-border" />
}

/** Header control for the host's assistant panel; absent when the host supplies none. */
export function ShellAssistantToggle(): ReactNode {
  const shell = useShellChrome()
  const translate = useTranslate()
  if (!shell.assistant.available)
    return null
  const label = shell.assistant.open
    ? translate('lumi.admin.hideAssistant', undefined, 'Hide assistant')
    : translate('lumi.admin.showAssistant', undefined, 'Show assistant')
  return (
    <ShellIconButton
      icon="sparkles"
      caption={translate('lumi.admin.assistant', undefined, 'Assistant')}
      label={label}
      testId="admin-assistant-toggle"
      state={shell.assistant.open ? 'open' : 'closed'}
      pressed={shell.assistant.open}
      className="lumi-shell-assistant-toggle"
      onClick={shell.assistant.toggle}
    />
  )
}

/** The frame beside the page. Its content belongs to the host. */
export function ShellAssistantPanel(): ReactNode {
  const shell = useShellChrome()
  const translate = useTranslate()
  const content = useShellAssistant()
  const { open, available } = shell.assistant
  const panel = useRef<HTMLElement>(null)
  const [present, setPresent] = useState(open)

  // Keep the host mounted only through the exit transition. Reopening cancels
  // the pending removal and lets the browser reverse the current transition.
  useLayoutEffect(() => {
    if (open) {
      setPresent(true)
      return
    }
    const transitions = panel.current?.getAnimations?.()
    if (!transitions?.length) {
      setPresent(false)
      return
    }
    let cancelled = false
    void Promise.allSettled(transitions.map(motion => motion.finished)).then(() => {
      if (!cancelled)
        setPresent(false)
    })
    return () => {
      cancelled = true
    }
  }, [open])

  if (!available || (!open && !present))
    return null
  return (
    <aside
      ref={panel}
      inert={!open}
      data-state={open ? 'open' : 'closed'}
      data-testid="admin-assistant"
      aria-label={translate('lumi.admin.assistant', undefined, 'Assistant')}
      className="lumi-shell-surface lumi-shell-assistant shrink-0 flex-col overflow-clip"
    >
      {content}
    </aside>
  )
}

const HASH_SETTLE_MS = 1500
const HASH_WAIT_MS = 10_000

/**
 * Brings the element named by `location.hash` to the top of main by scrolling main alone. The
 * target may render after the page loads, and content above it may still arrive, so it keeps the
 * target aligned briefly until the reader scrolls.
 */
function useHashTarget(main: RefObject<HTMLElement | null>): void {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    // A fragment that is not valid percent-encoding (`#100%`) is read as written.
    let id = hash.slice(1)
    try {
      id = decodeURIComponent(id)
    }
    catch {}
    if (!main.current || !id)
      return
    const scroller: HTMLElement = main.current
    const document = scroller.ownerDocument
    const view = document.defaultView ?? window
    const interactions = ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const
    let settleUntil = 0
    function reveal(): boolean {
      const target = document.getElementById(id)
      if (!target || !scroller.contains(target))
        return false
      const margin = Number.parseFloat(view.getComputedStyle(target).scrollMarginTop) || Number.parseFloat(view.getComputedStyle(document.documentElement).fontSize)
      scroller.scrollTo({ top: scroller.scrollTop + target.getBoundingClientRect().top - scroller.getBoundingClientRect().top - margin })
      return true
    }
    const observer = new MutationObserver(() => {
      if (settleUntil && Date.now() > settleUntil)
        return stop()
      if (reveal() && !settleUntil)
        settleUntil = Date.now() + HASH_SETTLE_MS
    })
    const timeout = view.setTimeout(stop, HASH_WAIT_MS)
    function stop(): void {
      observer.disconnect()
      view.clearTimeout(timeout)
      for (const type of interactions)
        scroller.removeEventListener(type, stop)
    }
    if (reveal())
      settleUntil = Date.now() + HASH_SETTLE_MS
    observer.observe(scroller, { childList: true, subtree: true })
    for (const type of interactions)
      scroller.addEventListener(type, stop, { passive: true })
    return stop
  }, [pathname, hash, main])
}

export function ShellMain({ children }: { children: ReactNode }): ReactElement {
  const { display } = useShellChrome()
  const main = useRef<HTMLElement>(null)
  useHashTarget(main)
  return (
    <LumiScrollArea
      orientation="both"
      className="min-h-0 min-w-0 flex-1 bg-background"
      viewportAs="main"
      viewportRef={main as Ref<HTMLDivElement>}
      viewportProps={{ 'tabIndex': 0, 'data-lumi-shell-main': '', 'data-full-width': display.fullWidth ? '' : undefined }}
      contentClassName="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
    >
      {children}
    </LumiScrollArea>
  )
}
