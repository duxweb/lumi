import type { PropsWithChildren, ReactElement } from 'react'
import { useTranslate } from '@duxweb/lumi'
import { LumiScrollArea, LumiTooltipProvider } from '@duxweb/lumi-ui'
import { Link } from 'react-router'
import { useShellChrome, useShellSidebarFooter } from './ShellContext.js'
import { useShellContextPanelHost } from './ShellContextPanel.js'
import {
  ShellAccountMenu,
  ShellAssistantDivider,
  ShellAssistantPanel,
  ShellAssistantToggle,
  ShellBrand,
  ShellFilteredMenuGroups,
  ShellHeaderEnd,
  ShellIconButton,
  ShellMain,
  ShellMobileButton,
  ShellMobileNavigation,
  ShellModuleEntry,
  ShellSearch,
  ShellSidebarSearch,
  ShellTabs,
  ShellThemeToggle,
  ShellWorkspace,
  useShellText,
} from './ShellParts.js'

export interface LumiAdminDualShellProps extends PropsWithChildren {}

/** The shell with a module rail beside the menu sidebar. */
export function LumiAdminDualShell({ children }: LumiAdminDualShellProps): ReactElement {
  const shell = useShellChrome()
  const translate = useTranslate()
  const text = useShellText()
  const sidebarFooter = useShellSidebarFooter()
  const contextPanel = useShellContextPanelHost()
  const menuGroups = shell.active.module?.groups ?? shell.groups
  const activeModuleLabel = shell.active.module ? text(shell.active.module.label) : shell.app.title
  const moduleBreadcrumbPath = shell.active.breadcrumbs[0]?.path

  return (
    // Shell wrappers clip instead of hiding overflow: a hidden box is still a scroll container, so
    // scrollIntoView and fragment navigation would scroll it and offset the whole shell. Only main scrolls.
    <div data-lumi-shell data-layout="dual" className="lumi-page lumi-shell-frame fixed inset-0 flex overflow-clip text-foreground">
      <aside aria-label={translate('lumi.admin.modules', undefined, 'Modules')} className="lumi-shell-column lumi-shell-dual-rail w-14 shrink-0 flex-col items-center gap-1 py-1">
        <LumiTooltipProvider delayDuration={180} skipDelayDuration={300}>
          <ShellBrand className="mb-3 size-8 rounded-lg text-label" />
          <LumiScrollArea className="w-full flex-1" contentClassName="flex flex-col items-center gap-1">{shell.modules.map(module => <ShellModuleEntry key={module.name} module={module} />)}</LumiScrollArea>
          {/* Personal controls sit at the rail's foot; the header keeps page tools. */}
          <div className="flex shrink-0 flex-col items-center gap-2 pt-2">
            <ShellThemeToggle testId="admin-header-theme" tooltipSide="right" />
            <ShellAccountMenu placement="rail" />
          </div>
        </LumiTooltipProvider>
      </aside>
      {!shell.navigation.collapsed
        ? (
            <aside aria-label={translate('lumi.admin.navigation', undefined, 'Navigation')} className="lumi-shell-column lumi-shell-surface lumi-shell-panel lumi-shell-dual-context w-60 shrink-0 flex-col overflow-clip">
              {/* The head is the search or the workspace, as `app.search` picks. */}
              {contextPanel.claimed
                ? (
                    // A page that claims the column fills it, e.g. with its conversations.
                    <div ref={contextPanel.ref} data-slot="context-panel" data-testid="admin-context-panel" className="flex min-h-0 flex-1 flex-col" />
                  )
                : (
                    <>
                      <div className="flex h-12 shrink-0 items-center px-2">
                        {shell.app.search === 'sidebar' ? <ShellSidebarSearch minWidth={1200} /> : <ShellWorkspace />}
                      </div>
                      <LumiScrollArea className="flex-1 px-2 pb-3" viewportAs="nav" viewportProps={{ 'data-testid': 'admin-sidebar' }} contentClassName="flex flex-col gap-1">
                        <ShellFilteredMenuGroups groups={menuGroups} panel collapsible />
                      </LumiScrollArea>
                      {sidebarFooter ? <div data-slot="sidebar-footer" className="shrink-0 p-2">{sidebarFooter}</div> : null}
                    </>
                  )}
            </aside>
          )
        : null}
      <div className="lumi-shell-surface lumi-shell-workspace flex min-w-0 flex-1 flex-col overflow-clip">
        <header className="lumi-shell-header flex h-12 shrink-0 items-center gap-2 px-3">
          <ShellMobileButton layout="dual" />
          <span className="lumi-shell-dual-collapse-control">
            <ShellIconButton icon={shell.navigation.collapsed ? 'panel-left-open' : 'panel-left-close'} label={shell.navigation.collapsed ? translate('lumi.admin.expandSidebar', undefined, 'Expand sidebar') : translate('lumi.admin.collapseSidebar', undefined, 'Collapse sidebar')} onClick={shell.navigation.toggleCollapsed} testId="admin-sidebar-toggle" />
          </span>
          <div className="hidden min-w-0 items-center gap-1.5 text-label md:flex">
            {moduleBreadcrumbPath
              ? (
                  <Link
                    to={moduleBreadcrumbPath}
                    className="truncate rounded-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    onClick={(event) => {
                      event.preventDefault()
                      shell.navigation.navigate(moduleBreadcrumbPath)
                    }}
                  >
                    {activeModuleLabel}
                  </Link>
                )
              : <span className="truncate text-muted-foreground">{activeModuleLabel}</span>}
            <span className="text-muted-foreground/50" aria-hidden>/</span>
            <span className="truncate font-normal text-foreground">{shell.active.item ? text(shell.active.item.label) : translate('lumi.admin.dashboard', undefined, 'Dashboard')}</span>
          </div>
          <span data-testid="admin-breadcrumb" className="sr-only">{shell.active.breadcrumbs.map(item => item.label).join(' / ')}</span>
          {/* The query filters the context sidebar, so it leaves with it. */}
          {!shell.navigation.collapsed && shell.app.search === 'header' ? <ShellSearch className="lumi-shell-header-search lumi-shell-dual-search ml-4" shortcut minWidth={1200} /> : null}
          <div className="flex-1" />
          <div className="flex shrink-0 items-center gap-0.5">
            <ShellHeaderEnd theme={false} />
            <ShellAssistantDivider />
            <ShellAssistantToggle />
          </div>
        </header>
        {shell.auth.error ? <span role="alert" className="sr-only">{translate('lumi.admin.authError', undefined, 'Session unavailable')}</span> : null}
        {shell.tabs.enabled ? <div className="lumi-shell-tab-strip flex h-10 shrink-0 items-center px-3"><ShellTabs /></div> : null}
        <ShellMain>{children}</ShellMain>
      </div>
      <ShellAssistantPanel />
      <ShellMobileNavigation />
    </div>
  )
}
