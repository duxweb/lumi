import type { PropsWithChildren, ReactElement } from 'react'
import { useTranslate } from '@duxweb/lumi'
import { LumiScrollArea, LumiTooltipProvider } from '@duxweb/lumi-ui'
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
  ShellMain,
  ShellMobileButton,
  ShellMobileNavigation,
  ShellModuleEntry,
  ShellSearch,
  ShellSidebarSearch,
  ShellSidebarToggle,
  ShellTabs,
  ShellThemeToggle,
  ShellWorkspace,
} from './ShellParts.js'

export interface LumiAdminDualShellProps extends PropsWithChildren {}

/** The shell with a module rail beside the menu sidebar. */
export function LumiAdminDualShell({ children }: LumiAdminDualShellProps): ReactElement {
  const shell = useShellChrome()
  const translate = useTranslate()
  const sidebarFooter = useShellSidebarFooter()
  const contextPanel = useShellContextPanelHost()
  const menuGroups = shell.active.module?.groups ?? shell.groups

  return (
    // Shell wrappers clip instead of hiding overflow: a hidden box is still a scroll container, so
    // scrollIntoView and fragment navigation would scroll it and offset the whole shell. Only main scrolls.
    <div data-lumi-shell data-layout="dual" className="lumi-page lumi-shell-frame fixed inset-0 flex overflow-clip text-foreground">
      <aside aria-label={translate('lumi.admin.modules', undefined, 'Modules')} data-labels={shell.display.moduleLabels || undefined} className="lumi-shell-column lumi-shell-dual-rail w-15 shrink-0 flex-col items-center gap-1 py-1">
        <LumiTooltipProvider delayDuration={180} skipDelayDuration={300}>
          <ShellBrand className="mb-3 size-8 rounded-lg text-label" />
          <LumiScrollArea className="w-full flex-1" contentClassName="flex flex-col items-center gap-2">{shell.modules.map(module => <ShellModuleEntry key={module.name} module={module} />)}</LumiScrollArea>
          {/* Personal controls sit at the rail's foot; the header keeps page tools. */}
          <div className="flex shrink-0 flex-col items-center gap-2 pt-2">
            <ShellThemeToggle testId="admin-header-theme" tooltipSide="right" />
            <ShellAccountMenu placement="rail" />
          </div>
        </LumiTooltipProvider>
      </aside>
      {!shell.navigation.collapsed
        ? (
            <aside aria-label={translate('lumi.admin.navigation', undefined, 'Navigation')} className="lumi-shell-column lumi-shell-surface lumi-shell-panel lumi-shell-dual-context w-[clamp(200px,14.5vw,238px)] shrink-0 flex-col overflow-clip">
              {/* The head is the search or the workspace, as `app.search` picks. */}
              {contextPanel.claimed
                ? (
                    // A page that claims the column fills it, e.g. with its conversations.
                    <div ref={contextPanel.ref} data-slot="context-panel" data-testid="admin-context-panel" className="flex min-h-0 flex-1 flex-col" />
                  )
                : (
                    <>
                      <div className="flex h-15 shrink-0 items-center px-3">
                        {shell.app.search === 'sidebar' ? <ShellSidebarSearch minWidth={1200} /> : <ShellWorkspace />}
                      </div>
                      <LumiScrollArea className="flex-1 px-3 pb-3" viewportAs="nav" viewportProps={{ 'data-testid': 'admin-sidebar' }} contentClassName="flex flex-col gap-1">
                        <ShellFilteredMenuGroups groups={menuGroups} panel collapsible />
                      </LumiScrollArea>
                      {sidebarFooter ? <div data-slot="sidebar-footer" className="shrink-0 p-2">{sidebarFooter}</div> : null}
                    </>
                  )}
            </aside>
          )
        : null}
      <div className="lumi-shell-surface lumi-shell-workspace flex min-w-0 flex-1 flex-col overflow-clip">
        <header className="lumi-shell-header flex h-[54px] shrink-0 items-center gap-2 px-3">
          <ShellMobileButton layout="dual" />
          <ShellSidebarToggle />
          {shell.tabs.enabled && <ShellTabs />}
          {/* The query filters the context sidebar, so it leaves with it. */}
          {!shell.navigation.collapsed && shell.app.search === 'header' ? <ShellSearch className="lumi-shell-header-search lumi-shell-dual-search ml-4" shortcut minWidth={1200} /> : null}
          {!shell.tabs.enabled && <div className="flex-1" />}
          <div className="flex shrink-0 items-center gap-0.5">
            <ShellHeaderEnd theme={false} />
            <ShellAssistantDivider />
            <ShellAssistantToggle />
          </div>
        </header>
        {shell.auth.error ? <span role="alert" className="sr-only">{translate('lumi.admin.authError', undefined, 'Session unavailable')}</span> : null}
        <ShellMain>{children}</ShellMain>
      </div>
      <ShellAssistantPanel />
      <ShellMobileNavigation />
    </div>
  )
}
