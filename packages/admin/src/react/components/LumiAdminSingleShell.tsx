import type { PropsWithChildren, ReactElement } from 'react'
import { useTranslate } from '@duxweb/lumi'
import { LumiScrollArea } from '@duxweb/lumi-ui'
import { Link } from 'react-router'
import { useShellChrome, useShellSidebarFooter } from './ShellContext.js'
import {
  ShellAccountMenu,
  ShellAssistantPanel,
  ShellAssistantToggle,
  ShellFilteredMenuGroups,
  ShellHeaderEnd,
  ShellIconRail,
  ShellMain,
  ShellMobileButton,
  ShellMobileNavigation,
  ShellSearch,
  ShellSidebarSearch,
  ShellSidebarToggle,
  ShellTabs,
  ShellWorkspace,
} from './ShellParts.js'

export interface LumiAdminSingleShellProps extends PropsWithChildren {}

/** The shell with one sidebar holding the whole menu. */
export function LumiAdminSingleShell({ children }: LumiAdminSingleShellProps): ReactElement {
  const shell = useShellChrome()
  const translate = useTranslate()
  const sidebarFooter = useShellSidebarFooter()
  const breadcrumbs = shell.active.breadcrumbs
  const { collapsed } = shell.navigation

  return (
    // Shell wrappers clip instead of hiding overflow: a hidden box is still a scroll container, so
    // scrollIntoView and fragment navigation would scroll it and offset the whole shell. Only main scrolls.
    <div data-lumi-shell data-layout="single" className="lumi-page lumi-shell-frame fixed inset-0 flex overflow-clip text-foreground">
      <aside data-collapsed={collapsed ? '' : undefined} aria-label={translate('lumi.admin.navigation', undefined, 'Navigation')} className="lumi-shell-column lumi-shell-surface lumi-shell-panel lumi-shell-single-sidebar shrink-0 flex-col overflow-clip">
        <div className="lumi-shell-single-brand flex shrink-0 items-center"><ShellWorkspace compact={collapsed} /></div>
        {!collapsed && shell.app.search === 'sidebar' ? <div className="shrink-0 px-3 pb-2"><ShellSidebarSearch minWidth={768} /></div> : null}
        <LumiScrollArea className="flex-1 px-3 pb-3" viewportAs="nav" viewportProps={{ 'data-testid': 'admin-sidebar' }} contentClassName={collapsed ? 'lumi-shell-icon-list' : 'flex flex-col gap-1'}>
          {collapsed ? <ShellIconRail /> : <ShellFilteredMenuGroups groups={shell.groups} panel />}
        </LumiScrollArea>
        {!collapsed && sidebarFooter ? <div data-slot="sidebar-footer" className="shrink-0 p-2">{sidebarFooter}</div> : null}
        {shell.auth.error ? <p role="alert" className="px-3 pb-2 text-caption text-destructive">{translate('lumi.admin.authError', undefined, 'Session unavailable')}</p> : null}
      </aside>
      <div className="lumi-shell-surface lumi-shell-workspace flex min-w-0 flex-1 flex-col overflow-clip">
        <header className="lumi-shell-header flex h-[54px] shrink-0 items-center gap-3 px-3">
          <ShellMobileButton layout="single" />
          {shell.app.sidebar?.collapsible !== false ? <ShellSidebarToggle /> : null}
          {shell.tabs.enabled
            ? <ShellTabs />
            : (
                <div className="flex min-w-0 items-center gap-1.5 text-label">
                  {breadcrumbs.slice(-2).map((breadcrumb, index, list) => {
                    const isLast = index === list.length - 1
                    return (
                      <span key={breadcrumb.key} className={isLast ? 'flex min-w-0 items-center gap-1.5' : 'hidden min-w-0 items-center gap-1.5 sm:flex'}>
                        {index > 0 ? <span className="text-muted-foreground/50" aria-hidden>/</span> : null}
                        {!isLast && breadcrumb.path
                          ? (
                              <Link
                                to={breadcrumb.path}
                                className="truncate rounded-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                onClick={(event) => {
                                  event.preventDefault()
                                  shell.navigation.navigate(breadcrumb.path!)
                                }}
                              >
                                {breadcrumb.label}
                              </Link>
                            )
                          : <span className={isLast ? 'truncate text-foreground' : 'truncate text-muted-foreground'}>{breadcrumb.label}</span>}
                      </span>
                    )
                  })}
                </div>
              )}
          {!collapsed && shell.app.search === 'header' ? <ShellSearch className="lumi-shell-header-search lumi-shell-single-search ml-4" shortcut minWidth={768} /> : null}
          {!shell.tabs.enabled && <div className="flex-1" />}
          {/* One account entry: theme and sign-out sit inside it. Host chrome
              — the design's notifications bell — leads it. */}
          <div className="flex shrink-0 items-center gap-1">
            <ShellHeaderEnd />
            <ShellAssistantToggle />
            <ShellAccountMenu />
          </div>
        </header>
        <ShellMain>{children}</ShellMain>
      </div>
      <ShellAssistantPanel />
      <ShellMobileNavigation />
    </div>
  )
}
