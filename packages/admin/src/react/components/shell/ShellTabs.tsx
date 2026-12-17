import type { ReactElement } from 'react'
import { useTranslate } from '@duxweb/lumi'
import { LumiContextMenu } from '@duxweb/lumi-ui'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useShellChrome } from '../ShellContext.js'
import { ShellChrome, ShellIcon } from '../ShellIcon.js'
import { cx, ShellIconButton } from './primitives.js'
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
    const update = (): void => {
      setOverflowing(element.scrollWidth > element.clientWidth)
      const current = element.querySelector('[data-current]')?.getBoundingClientRect()
      if (!current)
        return
      const bounds = element.getBoundingClientRect()
      if (current.left < bounds.left)
        element.scrollLeft += current.left - bounds.left
      else if (current.right > bounds.right)
        element.scrollLeft += current.right - bounds.right
    }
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
  }, [shell.tabs.items, shell.tabs.activeKey])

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

  const firstClosable = shell.tabs.items.findIndex(tab => tab.closable)
  const lastClosable = shell.tabs.items.findLastIndex(tab => tab.closable)
  if (!shell.tabs.enabled)
    return <div data-testid="admin-tabs" className="hidden" />
  return (
    <div className="lumi-shell-tab-strip flex min-w-0 flex-1 items-center gap-1">
      <nav
        ref={list}
        data-testid="admin-tabs"
        data-overflowing={overflowing ? 'true' : undefined}
        aria-label={translate('lumi.admin.tabs', undefined, 'Open pages')}
        className="flex w-fit gap-1 min-w-0 max-w-full items-stretch overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {shell.tabs.items.map((tab, index) => {
          const active = shell.tabs.activeKey === tab.key
          const left = firstClosable >= 0 && firstClosable < index
          const right = lastClosable > index
          const commands = [
            { key: 'lock', icon: tab.locked ? 'square-unlock-02' : 'square-lock-02', label: tab.locked ? translate('lumi.admin.tab.unlock', undefined, 'Unlock tab') : translate('lumi.admin.tab.lock', undefined, 'Lock tab'), disabled: !tab.closable && !tab.locked, run: () => shell.tabs.setLocked(tab.key, !tab.locked) },
            { key: 'close', icon: 'close', label: translate('lumi.admin.tab.close', undefined, 'Close tab'), disabled: !tab.closable, separatorBefore: true, run: () => shell.tabs.close(tab.key) },
            { key: 'left', icon: 'arrow-left-02', label: translate('lumi.admin.tab.left', undefined, 'Close tabs to the left'), disabled: !left, run: () => shell.tabs.closeLeft(tab.key) },
            { key: 'right', icon: 'arrow-right-02', label: translate('lumi.admin.tab.right', undefined, 'Close tabs to the right'), disabled: !right, run: () => shell.tabs.closeRight(tab.key) },
            { key: 'others', icon: 'arrow-horizontal', label: translate('lumi.admin.tab.others', undefined, 'Close other tabs'), disabled: !left && !right, run: () => shell.tabs.closeOthers(tab.key) },
          ]
          return (
            <LumiContextMenu key={tab.key} items={commands} label={tab.label} onSelect={key => commands.find(command => command.key === key)?.run()}>
              <div
                data-locked={tab.locked || undefined}
                data-current={active || undefined}
                className={cx(
                  'lumi-shell-tab inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-label transition-colors',
                  active
                    ? 'bg-sidebar-accent text-foreground'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground',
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
                  {tab.locked || (!tab.closable && !tab.icon)
                    ? <ShellChrome name={tab.locked ? 'lock' : 'home'} className="size-3.5 shrink-0" />
                    : <ShellIcon name={tab.icon} className="size-3.5 shrink-0" />}
                  <span className="truncate">{tab.label}</span>
                </Link>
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
            </LumiContextMenu>
          )
        })}
      </nav>
      {shell.app.search !== 'none' && !shell.navigation.collapsed && (
        <ShellIconButton
          icon="plus"
          label={translate('lumi.admin.openNavigation', undefined, 'Open navigation')}
          className="lumi-shell-tab-search"
          onClick={() => list.current?.closest('[data-lumi-shell]')?.querySelector<HTMLInputElement>('[data-slot="menu-search-input"]')?.focus()}
        />
      )}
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
                className="lumi-glass-panel absolute right-0 top-full z-(--lumi-z-popover) mt-1 max-h-[65vh] w-48 overflow-y-auto rounded-overlay p-1 text-popover-foreground"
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
                    {tab.locked && <ShellChrome name="lock" className="ms-auto size-3.5" />}
                  </button>
                ))}
              </div>
            </details>
          )
        : null}
    </div>
  )
}
