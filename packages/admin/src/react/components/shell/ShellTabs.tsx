import type { ReactElement } from 'react'
import { useTranslate } from '@duxweb/lumi'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useShellChrome } from '../ShellContext.js'
import { ShellChrome } from '../ShellIcon.js'
import { cx, useShellText } from './primitives.js'
import { moveMenuFocus } from './ShellAccountMenu.js'

const TAB_TEST_ID_RE = /[^\w-]+/g

export function ShellTabs(): ReactElement {
  const shell = useShellChrome()
  const translate = useTranslate()
  const list = useRef<HTMLElement>(null)
  const overflow = useRef<HTMLDetailsElement>(null)
  const overflowTrigger = useRef<HTMLElement>(null)
  const [overflowing, setOverflowing] = useState(false)

  useEffect(() => {
    const element = list.current
    if (!element)
      return
    const update = (): void =>
      setOverflowing(element.scrollWidth > element.clientWidth)
    update()
    const observer
      = typeof ResizeObserver === 'undefined'
        ? undefined
        : new ResizeObserver(update)
    observer?.observe(element)
    window.addEventListener('resize', update)
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', update)
    }
  }, [shell.tabs.items])

  useEffect(() => {
    if (!overflowing)
      return
    const onPointerDown = (event: PointerEvent): void => {
      if (overflow.current?.open && !overflow.current.contains(event.target as Node))
        overflow.current.removeAttribute('open')
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [overflowing])

  if (!shell.tabs.enabled)
    return <div data-testid="admin-tabs" className="hidden" />
  return (
    <div className="flex min-w-0 flex-1 items-center gap-1">
      {/* Line tabs: the strip already carries a rule, so the active tab claims a
          segment of it instead of stacking a second surface on the chrome. */}
      <nav
        ref={list}
        data-testid="admin-tabs"
        data-overflowing={overflowing ? 'true' : undefined}
        aria-label={translate('lumi.admin.tabs', undefined, 'Open pages')}
        className="-mb-px flex h-10 w-fit min-w-0 max-w-full items-stretch overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {shell.tabs.items.map((tab) => {
          const active = shell.tabs.activeKey === tab.key
          return (
            <div
              key={tab.key}
              data-current={active || undefined}
              className={cx(
                'lumi-shell-tab group/tab relative inline-flex shrink-0 items-center border-b-2 px-3 text-label transition-colors',
                active
                  ? 'border-foreground text-foreground'
                  : 'border-transparent text-muted-foreground hover:text-foreground',
              )}
            >
              <Link
                to={tab.path}
                data-active={active || undefined}
                className="inline-flex h-full max-w-48 items-center gap-1.5 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                onClick={(event) => {
                  event.preventDefault()
                  shell.tabs.activate(tab.key)
                }}
              >
                {!tab.closable
                  ? (
                      <ShellChrome name="home" className="size-3.5" />
                    )
                  : null}
                <span className="truncate">{tab.label}</span>
              </Link>
              {/* Close floats over the end of the label on hover or focus; the tab
                  keeps its width. A resting strip reads as labels only; touch screens
                  keep it on the current tab. */}
              {tab.closable
                ? (
                    <button
                      type="button"
                      data-testid={`admin-tab-close-${tab.key.replace(TAB_TEST_ID_RE, '-')}`}
                      aria-label={translate(
                        'lumi.admin.closeTab',
                        { label: tab.label },
                        'Close {label}',
                      )}
                      className="lumi-shell-tab__close grid size-5 place-items-center rounded-sm text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      onClick={() => shell.tabs.close(tab.key)}
                    >
                      <ShellChrome name="x" className="size-3.5" />
                    </button>
                  )
                : null}
            </div>
          )
        })}
      </nav>
      {overflowing
        ? (
            <details
              ref={overflow}
              className="relative shrink-0"
              onKeyDown={(event) => {
                if (event.key !== 'Escape')
                  return
                event.preventDefault()
                overflow.current?.removeAttribute('open')
                overflowTrigger.current?.focus()
              }}
            >
              <summary
                ref={overflowTrigger}
                data-testid="admin-tabs-overflow"
                aria-label={translate(
                  'lumi.admin.openTabsMenu',
                  undefined,
                  'Open pages menu',
                )}
                aria-haspopup="menu"
                className="grid size-8 cursor-pointer list-none place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden"
              >
                <ShellChrome name="ellipsis" className="size-4" />
              </summary>
              <div
                role="menu"
                data-testid="admin-tabs-overflow-menu"
                className="lumi-glass-panel absolute right-0 top-full z-(--lumi-z-popover) mt-1 min-w-48 rounded-overlay p-1 text-popover-foreground"
                onKeyDown={moveMenuFocus}
              >
                {shell.tabs.items.map(tab => (
                  <button
                    key={tab.key}
                    type="button"
                    role="menuitem"
                    aria-current={
                      shell.tabs.activeKey === tab.key ? 'page' : undefined
                    }
                    className="flex min-h-9 w-full items-center gap-2 rounded-sm px-2.5 text-left text-label hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
                    onClick={() => {
                      overflow.current?.removeAttribute('open')
                      shell.tabs.activate(tab.key)
                    }}
                  >
                    {shell.tabs.activeKey === tab.key
                      ? (
                          <ShellChrome name="check" className="size-3.5" />
                        )
                      : (
                          <span className="size-3.5" aria-hidden />
                        )}
                    <span className="truncate">{tab.label}</span>
                  </button>
                ))}
              </div>
            </details>
          )
        : null}
    </div>
  )
}
