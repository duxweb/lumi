import type { LumiContext } from '@duxweb/lumi'
import type { SelectionExtra, TableSelection } from '@duxweb/lumi-ui'
import type { PropsWithChildren, ReactElement, MouseEvent as ReactMouseEvent, ReactNode } from 'react'
import type { AdminApp, AdminEventHandler, AdminRoute } from '../../catalog.js'
import type { AdminMenuPageItem } from '../../menu.js'
import type { AdminColorModeValue } from '../colorMode.js'
import type {
  AdminIdentity,
  LumiAdminMenuItem,
  ShellColorModePreference,
  ShellContextValue,
  ShellDisplay,
} from '../types.js'
import { executeAuthAction, useChangeLocale, useClient, useIdentity, useLocale, useLumi, useTranslate } from '@duxweb/lumi'
import { LumiSelectionExtras } from '@duxweb/lumi-ui'
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState, useSyncExternalStore } from 'react'
import { matchPath, useHref, useLocation, useNavigate } from 'react-router'
import { flattenAdminMenuPages, resolveAdminLabel } from '../../menu.js'
import { useAssistantSessionRequests } from '../assistant-session.js'
import { AdminColorModeProvider, readStoredColorMode, useAdminColorMode, writeStoredLocale } from '../colorMode.js'
import { buildModules, groupMenu } from '../menu.js'
import { findAdminRouteMatch, findBestAdminPath } from '../routeMatch.js'
import { AdminDocumentTitle } from './DocumentTitle.js'
import { ShellContextPanelProvider } from './ShellContextPanel.js'

const STORAGE_WARNING_PREFIX = '[lumi-admin] shell storage:'
const MULTI_SLASHES_RE = /\/{2,}/g
const TRAILING_SLASHES_RE = /\/+$/
const LUMI_QUERY_KEY = ['lumi'] as const
const PATH_SUFFIX_RE = /[?#]/

interface PersistedTab {
  locked?: boolean
  key: string
  path: string
}

interface ShellPreferences extends Partial<Omit<ShellDisplay, 'tabsFollowMenu'>> {
  collapsed: boolean
  colorMode: ShellColorModePreference
  assistant?: boolean
}

interface ShellState extends ShellDisplay {
  collapsed: boolean
  assistantOpen: boolean
  mobileOpen: boolean
  tabs: PersistedTab[]
  reloads: Record<string, number>
  logoutPending: boolean
  logoutError?: unknown
}

type ShellAction
  = | { type: 'toggle-collapsed' }
    | { type: 'display', patch: Partial<ShellDisplay> }
    | { type: 'toggle-assistant' }
    | { type: 'open-mobile' }
    | { type: 'close-mobile' }
    | { type: 'visit', key: string, path: string, homePath: string }
    | { type: 'tabs', tabs: PersistedTab[] }
    | { type: 'reload', key: string }
    | { type: 'logout-start' }
    | { type: 'logout-success' }
    | { type: 'logout-error', error: unknown }

/** Fast-changing sidebar navigation search state, isolated from static shell chrome. */
export interface ShellSearchContextValue {
  query: string
  setQuery: (value: string) => void
}

/** Stable shell chrome state without the fast-changing sidebar search query. */
export type ShellChromeContextValue = Omit<ShellContextValue, 'navigation'> & {
  navigation: Omit<ShellContextValue['navigation'], 'query' | 'setQuery'>
}

interface ShellSlotsContextValue {
  headerEnd?: ReactNode
  assistant?: ReactNode
  sidebarFooter?: ReactNode
  menuBadges?: Readonly<Record<string, ShellMenuBadge>>
  onEvent?: AdminEventHandler
  setMobileTrigger: (element: HTMLButtonElement | null) => void
}

export interface LumiAdminShellProviderProps extends PropsWithChildren {
  app: AdminApp
  menu: LumiAdminMenuItem[]
  context?: LumiContext
  shellStorageKey?: string
  /** Whether the assistant panel starts open before the reader toggles it; defaults to open. */
  assistantDefaultOpen?: boolean
  routePatterns?: readonly string[]
  authPending?: boolean
  authError?: unknown
  onLogout?: () => Promise<void> | void
  onReloadTab?: (key: string, active: boolean) => void
  /**
   * Host slot for the header's trailing edge — the design puts app-wide chrome
   * there (a notifications bell), and the shell cannot invent the feature
   * behind it. Account controls stay on the rail's avatar menu.
   */
  headerEnd?: ReactNode
  /**
   * Host slot for a panel beside the page, such as an AI assistant. The shell
   * owns its frame, toggle and persisted open state; the host owns everything
   * inside it.
   */
  assistant?: ReactNode
  /** Host slot at the foot of the navigation sidebar, below the menu. */
  sidebarFooter?: ReactNode
  /**
   * Live counts beside menu items, keyed by route name. The manifest is static,
   * so the host supplies what changes with its data.
   */
  menuBadges?: Readonly<Record<string, ShellMenuBadge>>
  /** Receives events emitted by manifest header actions. */
  onEvent?: AdminEventHandler
  /** Called when the user picks another workspace in the sidebar switcher. */
  onWorkspaceChange?: (value: string) => void
}

/** A count beside a menu item; `warning` marks one that needs attention. */
export interface ShellMenuBadge {
  label: string | number
  tone?: 'neutral' | 'warning'
}

const ShellChromeContext = createContext<ShellChromeContextValue | null>(null)
const ShellSlotsContext = createContext<ShellSlotsContextValue | null>(null)
const ShellReloadContext = createContext<Readonly<Record<string, number>> | null>(null)
const ShellSearchContext = createContext<ShellSearchContextValue | null>(null)

function ShellSearchProvider({ children }: PropsWithChildren): ReactElement {
  const [query, setQuery] = useState('')
  const value = useMemo<ShellSearchContextValue>(() => ({ query, setQuery }), [query])
  return <ShellSearchContext.Provider value={value}>{children}</ShellSearchContext.Provider>
}

// Hidden routes still provide labels for open pages without becoming menu items.
export const AdminRouteLabelsContext = createContext<readonly Pick<AdminRoute, 'name' | 'path' | 'menu'>[]>([])

function isColorMode(value: unknown): value is ShellColorModePreference {
  return value === 'light' || value === 'dark' || value === 'system'
}

function warnStorage(operation: string, error: unknown): void {
  console.warn(`${STORAGE_WARNING_PREFIX} ${operation}`, error)
}

function readJson<T>(kind: 'localStorage' | 'sessionStorage', key: string, validate: (value: unknown) => value is T): T | undefined {
  try {
    const raw = window[kind].getItem(key)
    if (raw === null)
      return undefined
    const value: unknown = JSON.parse(raw)
    if (!validate(value))
      throw new Error(`Invalid persisted value for ${key}`)
    return value
  }
  catch (error) {
    warnStorage(`could not read ${key}; using memory state.`, error)
    return undefined
  }
}

function writeJson(kind: 'localStorage' | 'sessionStorage', key: string, value: unknown): void {
  try {
    if (value === undefined)
      window[kind].removeItem(key)
    else
      window[kind].setItem(key, JSON.stringify(value))
  }
  catch (error) {
    warnStorage(`could not write ${key}; using memory state.`, error)
  }
}

/**
 * Forgets the open tabs kept under a shell storage namespace. The Admin calls
 * it when the reader signs out or the session ends, so the next reader in the
 * same browser tab does not get this one's pages and record addresses.
 */
export function clearShellTabs(storageBase: string): void {
  try {
    window.sessionStorage.removeItem(`${storageBase}:tabs`)
  }
  catch (error) {
    warnStorage(`could not clear ${storageBase}:tabs.`, error)
  }
}

function isPersistedTabs(value: unknown): value is PersistedTab[] {
  return Array.isArray(value) && value.every(tab => typeof tab === 'object'
    && tab !== null
    && Object.keys(tab).every(key => key === 'key' || key === 'path' || key === 'locked')
    && (!('locked' in tab) || typeof tab.locked === 'boolean')
    && typeof (tab as PersistedTab).key === 'string'
    && typeof (tab as PersistedTab).path === 'string')
}

function isPreferences(value: unknown): value is ShellPreferences {
  return typeof value === 'object'
    && value !== null
    && Object.keys(value).every(key => ['collapsed', 'colorMode', 'assistant', 'fullWidth', 'moduleLabels'].includes(key))
    && typeof (value as ShellPreferences).collapsed === 'boolean'
    && isColorMode((value as ShellPreferences).colorMode)
    && (['assistant', 'fullWidth', 'moduleLabels'] as const).every(key => !Object.hasOwn(value, key) || typeof (value as ShellPreferences)[key] === 'boolean')
}

function initialState(options: { tabsKey: string, tabsScopeKey: string, preferencesKey: string, assistantDefaultOpen: boolean }): ShellState {
  const preferences = typeof window === 'undefined'
    ? undefined
    : readJson('localStorage', options.preferencesKey, isPreferences)
  const tabs = typeof window === 'undefined'
    ? undefined
    : readJson('sessionStorage', options.tabsKey, isPersistedTabs)
  return {
    collapsed: preferences?.collapsed ?? false,
    fullWidth: preferences?.fullWidth ?? true,
    moduleLabels: preferences?.moduleLabels ?? false,
    tabsFollowMenu: typeof window !== 'undefined' && readJson('localStorage', options.tabsScopeKey, (value): value is boolean => typeof value === 'boolean') === true,
    assistantOpen: preferences?.assistant ?? options.assistantDefaultOpen,
    mobileOpen: false,
    tabs: tabs ?? [],
    reloads: {},
    logoutPending: false,
  }
}

function reducer(state: ShellState, action: ShellAction): ShellState {
  switch (action.type) {
    case 'display':
      return { ...state, ...action.patch }
    case 'toggle-collapsed':
      return { ...state, collapsed: !state.collapsed }
    case 'toggle-assistant':
      return { ...state, assistantOpen: !state.assistantOpen }
    case 'open-mobile':
      return { ...state, mobileOpen: true }
    case 'close-mobile':
      return { ...state, mobileOpen: false }
    case 'visit': {
      const homeKey = normalizePathname(action.homePath)
      const visitKey = normalizePathname(action.key)
      const visitPath = normalizeTabPath(action.path)
      const withHome = state.tabs.some(tab => normalizePathname(tab.key) === homeKey)
        ? state.tabs
        : [{ key: homeKey, path: homeKey }, ...state.tabs]
      const exists = withHome.some(tab => normalizePathname(tab.key) === visitKey)
      const tabs = exists
        ? withHome.map(tab => normalizePathname(tab.key) === visitKey ? { ...tab, key: visitKey, path: visitPath } : tab)
        : [...withHome, { key: visitKey, path: visitPath }]
      return { ...state, tabs }
    }
    case 'tabs':
      return { ...state, tabs: action.tabs.map(tab => ({ ...tab })) }
    case 'reload':
      return { ...state, reloads: { ...state.reloads, [action.key]: (state.reloads[action.key] ?? 0) + 1 } }
    case 'logout-start':
      return { ...state, logoutPending: true, logoutError: undefined }
    case 'logout-success':
      return { ...state, logoutPending: false, logoutError: undefined }
    case 'logout-error':
      return { ...state, logoutPending: false, logoutError: action.error }
  }
}

function findLongestMenuItem(
  items: readonly LumiAdminMenuItem[],
  pathname: string,
  routeName?: string,
): AdminMenuPageItem | undefined {
  return findBestAdminPath(flattenAdminMenuPages(items), pathname, routeName ? { routeName } : undefined)
}

function firstMenuPagePath(
  items: readonly LumiAdminMenuItem[],
): string | undefined {
  return flattenAdminMenuPages(items)[0]?.path
}

function findMenuDirectoryAncestors(
  items: readonly LumiAdminMenuItem[],
  pageName: string,
): Extract<LumiAdminMenuItem, { type: 'directory' }>[] {
  for (const item of items) {
    if (item.type !== 'directory')
      continue
    if (
      flattenAdminMenuPages(item.children).some(
        page => page.name === pageName,
      )
    ) {
      const nested = findMenuDirectoryAncestors(item.children, pageName)
      return [item, ...nested]
    }
  }
  return []
}

function pathnameOf(path: string): string {
  return path.split(PATH_SUFFIX_RE, 1)[0] ?? path
}

function normalizePathname(path: string): string {
  const raw = pathnameOf(path).trim()
  if (!raw || raw === '/')
    return '/'
  const collapsed = raw.replace(MULTI_SLASHES_RE, '/')
  const prefixed = collapsed.startsWith('/') ? collapsed : `/${collapsed}`
  const trimmed = prefixed.replace(TRAILING_SLASHES_RE, '')
  return trimmed || '/'
}

function normalizeTabPath(path: string): string {
  const match = PATH_SUFFIX_RE.exec(path)
  const suffix = match ? path.slice(match.index) : ''
  return `${normalizePathname(path)}${suffix}`
}

function sanitizeTabs(tabs: readonly PersistedTab[], routePatterns: readonly { path: string }[], homePath: string): PersistedTab[] {
  const normalizedHome = normalizePathname(homePath)
  const keys = new Set<string>()
  return tabs.flatMap((tab) => {
    const key = normalizePathname(tab.key)
    const path = normalizeTabPath(tab.path)
    const routeExists = key === normalizedHome || findAdminRouteMatch(routePatterns, key) !== undefined
    if (!routeExists || pathnameOf(path) !== key || keys.has(key))
      return []
    keys.add(key)
    return [{ key, path, ...(key !== normalizedHome && tab.locked ? { locked: true } : {}) }]
  })
}

function sameTabs(left: readonly PersistedTab[], right: readonly PersistedTab[]): boolean {
  return left.length === right.length && left.every((tab, index) => tab.key === right[index]?.key && tab.path === right[index]?.path && tab.locked === right[index]?.locked)
}

/** Lets a page hide the assistant while it is mounted; see `useHideShellAssistant`. */
const AssistantHideContext = createContext<(() => () => void) | null>(null)
/** Holds the shell's state (menu, tabs, preferences, workspace) for the shell components and `useShell`. */
export function LumiAdminShellProvider(props: LumiAdminShellProviderProps): ReactElement {
  const colorMode = useAdminColorMode()
  if (colorMode)
    return <LumiAdminShellProviderContent {...props} colorMode={colorMode} />

  const storageBase = props.shellStorageKey ?? `lumi:${props.app.id}:shell`
  const initialPreference = typeof window === 'undefined' ? 'system' : readStoredColorMode(storageBase, 'system')
  return (
    <AdminColorModeProvider initialPreference={initialPreference}>
      <LumiAdminShellProviderWithColorMode {...props} />
    </AdminColorModeProvider>
  )
}

function LumiAdminShellProviderWithColorMode(props: LumiAdminShellProviderProps): ReactElement {
  const colorMode = useAdminColorMode()
  if (!colorMode)
    throw new Error('[lumi-admin] missing Admin color mode root')
  return <LumiAdminShellProviderContent {...props} colorMode={colorMode} />
}

function LumiAdminShellProviderContent(props: LumiAdminShellProviderProps & { colorMode: AdminColorModeValue }): ReactElement {
  const inheritedContext = useLumi()
  const context = props.context ?? inheritedContext
  const { colorMode } = props
  const translate = useTranslate()
  const locale = useLocale()
  const changeLocale = useChangeLocale()
  const identity = useIdentity<AdminIdentity>()
  const queryClient = useClient()
  const location = useLocation()
  const navigateRouter = useNavigate()
  // The router's basename: `/` at the root, `/admin` for a panel below it.
  const basename = useHref('/')
  const routeLabels = useContext(AdminRouteLabelsContext)
  const layout = props.app.layout ?? 'dual'
  const title = props.app.titleKey ? translate(props.app.titleKey, undefined, props.app.title) : props.app.title ?? translate('lumi.admin.title', undefined, 'Lumi Admin')
  const subtitle = props.app.subtitleKey ? translate(props.app.subtitleKey, undefined, props.app.subtitle) : props.app.subtitle
  const search = props.app.search ?? 'sidebar'
  const workspaceOptions = useMemo(() => props.app.workspaces ?? [], [props.app.workspaces])
  // With a Lumi tenant provider the workspace is the tenant every request
  // carries; the Shell only shows and switches it. A stored tenant missing
  // from the menu falls back to `app.workspace` or the first entry, set before
  // any page queries so nothing is fetched for the wrong one: layout effects
  // run before the pages' queries subscribe and fetch in passive effects.
  const tenants = context.tenantProvider
  const fallbackWorkspace = props.app.workspace ?? workspaceOptions[0]?.value
  const [localWorkspace, setLocalWorkspace] = useState(fallbackWorkspace)
  const workspaceValues = workspaceOptions.map(option => option.value).join('\n')
  useLayoutEffect(() => {
    const stored = tenants?.get()
    if (tenants && workspaceValues && fallbackWorkspace && !workspaceValues.split('\n').includes(stored ?? ''))
      tenants.set(fallbackWorkspace)
  }, [tenants, workspaceValues, fallbackWorkspace])
  const subscribeTenant = useCallback((listener: () => void) => tenants?.subscribe(listener) ?? (() => {}), [tenants])
  const tenantValue = useSyncExternalStore(subscribeTenant, () => tenants?.get(), () => tenants?.get())
  const workspaceValue = tenants && workspaceOptions.length ? tenantValue : localWorkspace
  const currentWorkspace = workspaceOptions.find(option => option.value === workspaceValue) ?? workspaceOptions[0]
  const onWorkspaceChange = props.onWorkspaceChange
  const selectWorkspace = useCallback((value: string) => {
    setLocalWorkspace(value)
    tenants?.set(value)
    onWorkspaceChange?.(value)
  }, [onWorkspaceChange, tenants])
  const storageBase = props.shellStorageKey ?? `lumi:${props.app.id}:shell`
  const tabsKey = `${storageBase}:tabs`
  const tabsScopeKey = `${storageBase}:tabsScope`
  const preferencesKey = `${storageBase}:preferences`
  const [state, dispatch] = useReducer(reducer, { tabsKey, tabsScopeKey, preferencesKey, assistantDefaultOpen: props.assistantDefaultOpen ?? true }, initialState)
  // Share only the preference across windows, never their open pages.
  useEffect(() => {
    const sync = (event: StorageEvent): void => {
      if (event.key === tabsScopeKey || event.key === null)
        dispatch({ type: 'display', patch: { tabsFollowMenu: event.newValue === 'true' } })
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [tabsScopeKey])
  const menu = useMemo(() => {
    // Items without a group or module share one, named in the reader's language.
    const workspace = {
      name: 'workspace',
      label: translate('lumi.admin.workspace', undefined, 'Workspace'),
      icon: 'layout-grid',
    }
    // Text entered for the reader's language wins over the message key; see resolveAdminLabel.
    const localize = (item: LumiAdminMenuItem): LumiAdminMenuItem => ({
      ...item,
      label: resolveAdminLabel(item, locale, translate),
      group: item.group
        ? { ...item.group, label: resolveAdminLabel(item.group, locale, translate) }
        : workspace,
      module: item.module
        ? { ...item.module, label: resolveAdminLabel(item.module, locale, translate) }
        : workspace,
      ...(item.type === 'directory'
        ? { children: item.children.map(localize) }
        : {}),
    })
    return props.menu.map(localize)
  }, [props.menu, translate, locale])
  const groups = useMemo(() => groupMenu(menu), [menu])
  const modules = useMemo(() => buildModules(menu), [menu])
  const allItems = useMemo(
    () => groups.flatMap(group => group.items),
    [groups],
  )
  const pageItems = useMemo(() => flattenAdminMenuPages(allItems), [allItems])
  // A nested page belongs to the menu entry that contains it, not necessarily
  // to its own module metadata. External links never produce shell tabs.
  const { tabSections, canFollowMenu } = useMemo(() => {
    const sections = new Map<AdminMenuPageItem, string>()
    for (const entry of menu) {
      const section = layout === 'dual' && entry.module ? entry.module.name : entry.name
      for (const page of flattenAdminMenuPages([entry]))
        sections.set(page, section)
    }
    return { tabSections: sections, canFollowMenu: new Set(sections.values()).size > 1 }
  }, [layout, menu])
  const routePatterns = useMemo(
    () =>
      (props.routePatterns ?? pageItems.map(item => item.path)).map(
        path => ({ path }),
      ),
    [pageItems, props.routePatterns],
  )
  const activeRoute = useMemo(
    () => findAdminRouteMatch(routeLabels, location.pathname),
    [routeLabels, location.pathname],
  )
  const profile = props.app.profile && routePatterns.some(route => route.path === props.app.profile) ? props.app.profile : undefined
  const menuMatch = useMemo(
    () => findLongestMenuItem(allItems, location.pathname, activeRoute?.name),
    [allItems, location.pathname, activeRoute?.name],
  )
  // The account menu and bell open personal pages outside the sidebar.
  const notices = props.app.notices?.page
  const activeItem = useMemo<AdminMenuPageItem | undefined>(() => {
    const path = activeRoute?.path
    if (!path || (path !== profile && path !== notices) || menuMatch?.path === path)
      return menuMatch
    const label = activeRoute.menu
      ? resolveAdminLabel(activeRoute.menu, locale, translate)
      : path === notices ? translate('lumi.notices.title', undefined, 'Notices') : translate('lumi.admin.profile', undefined, 'Profile')
    return { name: activeRoute.name ?? path, path, label }
  }, [activeRoute, locale, menuMatch, notices, profile, translate])
  const activeModule = useMemo(
    () => menuMatch
      ? modules.find(module =>
          module.groups.some(group =>
            flattenAdminMenuPages(group.items).some(
              item => item.path === menuMatch.path,
            ),
          ),
        )
      : undefined,
    [menuMatch, modules],
  )
  const activeGroup = useMemo(
    () => activeItem
      ? (activeModule?.groups.find(group =>
          flattenAdminMenuPages(group.items).some(
            item => item.path === activeItem.path,
          ),
        )
        ?? groups.find(group =>
          flattenAdminMenuPages(group.items).some(
            item => item.path === activeItem.path,
          ),
        ))
      : undefined,
    [activeItem, activeModule, groups],
  )
  const currentKey = normalizePathname(location.pathname)
  const configuredHome = props.app.home && findAdminRouteMatch(routePatterns, normalizePathname(props.app.home))
    ? normalizePathname(props.app.home)
    : undefined
  const homePath = configuredHome ?? (pageItems[0]?.path ? normalizePathname(pageItems[0].path) : '/')
  const activeDirectories = useMemo(
    () => (activeItem ? findMenuDirectoryAncestors(allItems, activeItem.name) : []),
    [allItems, activeItem],
  )
  const sanitizedTabs = useMemo(() => sanitizeTabs(state.tabs, routePatterns, homePath), [homePath, routePatterns, state.tabs])
  const mobileTrigger = useRef<HTMLButtonElement | null>(null)
  const mobileFocusTarget = useRef<'main' | 'trigger' | undefined>(undefined)
  const logoutPending = useRef(false)

  // Closing the open tab leaves its page first: the tab goes once the reader
  // is on the next one, so "keep editing" on unsaved changes keeps the tab too.
  const closing = useRef<{ id: number, tabs: PersistedTab[] } | undefined>(undefined)
  const closeSequence = useRef(0)
  const leaveThenClose = useCallback((tabs: PersistedTab[], target: PersistedTab): void => {
    const id = ++closeSequence.current
    closing.current = { id, tabs }
    void navigateRouter(target.path, { state: { lumiTabClose: id } })
  }, [navigateRouter])
  useEffect(() => {
    const pending = closing.current
    closing.current = undefined
    // Cancelling a dirty-form prompt must not close tabs on a later visit to the same URL.
    if (pending && location.state?.lumiTabClose === pending.id)
      dispatch({ type: 'tabs', tabs: pending.tabs })
  }, [location.key, location.state])

  useEffect(() => {
    if (props.app.tabs === false)
      return
    const routeExists = currentKey === homePath || findAdminRouteMatch(routePatterns, currentKey) !== undefined
    if (!routeExists)
      return
    const fullPath = `${currentKey}${location.search}${location.hash}`
    dispatch({ type: 'visit', key: currentKey, path: fullPath, homePath })
  }, [currentKey, homePath, location.hash, location.search, props.app.tabs, routePatterns])

  useEffect(() => {
    if (!sameTabs(state.tabs, sanitizedTabs))
      dispatch({ type: 'tabs', tabs: sanitizedTabs })
    if (typeof window !== 'undefined')
      writeJson('sessionStorage', tabsKey, sanitizedTabs)
  }, [sanitizedTabs, state.tabs, tabsKey])

  const assistantConfigured = props.assistant !== undefined && props.assistant !== null
  // A page that is itself a conversation hides the assistant while it is mounted.
  const [assistantHides, setAssistantHides] = useState(0)
  const hideAssistant = useCallback(() => {
    setAssistantHides(count => count + 1)
    return () => setAssistantHides(count => count - 1)
  }, [])
  const assistantAvailable = assistantConfigured && assistantHides === 0
  // A conversation asked for from elsewhere (a notice) opens the closed panel;
  // the panel itself then switches to it.
  const assistantShownRef = useRef(state.assistantOpen)
  assistantShownRef.current = state.assistantOpen
  useAssistantSessionRequests(useCallback(() => {
    if (assistantConfigured && !assistantShownRef.current)
      dispatch({ type: 'toggle-assistant' })
  }, [assistantConfigured]))
  useEffect(() => {
    if (typeof window !== 'undefined') {
      writeJson('localStorage', preferencesKey, {
        collapsed: state.collapsed,
        colorMode: colorMode.preference,
        fullWidth: state.fullWidth,
        ...(state.moduleLabels && { moduleLabels: true }),
        ...(assistantConfigured ? { assistant: state.assistantOpen } : {}),
      } satisfies ShellPreferences)
    }
  }, [assistantConfigured, colorMode.preference, preferencesKey, state.assistantOpen, state.collapsed, state.fullWidth, state.moduleLabels])

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function')
      return
    const breakpoint = window.matchMedia(layout === 'dual' ? '(min-width: 1200px)' : '(min-width: 768px)')
    const closeAcrossBreakpoint = (): void => {
      if (!breakpoint.matches)
        return
      mobileFocusTarget.current = undefined
      dispatch({ type: 'close-mobile' })
    }
    closeAcrossBreakpoint()
    breakpoint.addEventListener('change', closeAcrossBreakpoint)
    return () => breakpoint.removeEventListener('change', closeAcrossBreakpoint)
  }, [layout])

  useEffect(() => {
    if (state.mobileOpen || !mobileFocusTarget.current)
      return
    const target = mobileFocusTarget.current
    mobileFocusTarget.current = undefined
    if (target === 'main')
      document.querySelector<HTMLElement>('[data-lumi-shell-main]')?.focus()
    else
      mobileTrigger.current?.focus()
  }, [state.mobileOpen])

  const collapsible = layout === 'dual' || props.app.sidebar?.collapsible !== false
  const toggleCollapsed = useCallback((): void => {
    if (collapsible)
      dispatch({ type: 'toggle-collapsed' })
  }, [collapsible])
  const toggleAssistant = useCallback((): void => dispatch({ type: 'toggle-assistant' }), [])
  const openMobile = useCallback((): void => {
    mobileFocusTarget.current = 'trigger'
    dispatch({ type: 'open-mobile' })
  }, [])
  const closeMobile = useCallback((): void => {
    mobileFocusTarget.current = 'trigger'
    dispatch({ type: 'close-mobile' })
  }, [])
  const go = useCallback((path: string): void => {
    if (state.mobileOpen) {
      mobileFocusTarget.current = 'main'
      dispatch({ type: 'close-mobile' })
    }
    void navigateRouter(path)
  }, [navigateRouter, state.mobileOpen])

  // The agent bridge reads where the reader is and the pages the menu offers,
  // and opens them through the Shell, so nothing is declared per route.
  const agentRoutes = useRef({ items: pageItems, active: activeItem, pathname: location.pathname, go, workspace: currentWorkspace })
  agentRoutes.current = { items: pageItems, active: activeItem, pathname: location.pathname, go, workspace: currentWorkspace }
  const bridge = context.agentBridge
  useEffect(() => bridge?.registerNavigation({
    current: () => {
      const { active, pathname } = agentRoutes.current
      return { path: pathname, ...(active ? { title: String(active.label) } : {}) }
    },
    routes: () => agentRoutes.current.items.map(item => ({ path: item.path, title: String(item.label), ...(item.group?.label ? { group: String(item.group.label) } : {}) })),
    navigate: path => agentRoutes.current.go(path),
    workspace: () => {
      const { workspace } = agentRoutes.current
      return workspace ? { value: workspace.value, label: String(workspace.label) } : undefined
    },
  }), [bridge])

  // Selected table rows can go into the assistant's conversation: every
  // selection bar below gets the command while an assistant panel is there.
  const assistantOpenRef = useRef(state.assistantOpen)
  assistantOpenRef.current = state.assistantOpen
  const referenceRows = useCallback((selection: TableSelection): void => {
    if (!bridge)
      return
    const { active, pathname } = agentRoutes.current
    bridge.reference(selection.keys.map((key, index) => {
      const row = selection.rows[index]
      return {
        id: `row:${pathname}:${String(key)}`,
        label: row ? recordLabel(row, key) : `#${String(key)}`,
        kind: 'record',
        ...(active ? { description: String(active.label) } : {}),
        ...(row ? { data: row } : {}),
      }
    }))
    if (!assistantOpenRef.current)
      dispatch({ type: 'toggle-assistant' })
  }, [bridge])

  // Library links (Button `href`, Card `href`, Markdown) are plain anchors so a
  // Spec can carry them. A same-origin left click inside the Shell routes
  // client-side instead of reloading the app; new-tab, modified, download and
  // external clicks keep the browser default, and a handler that already
  // called preventDefault wins. The listener sits on the Shell's React tree,
  // not the document, so portaled overlays count while links of a host page
  // that embeds the Shell (a site header beside a live demo) stay untouched.
  // Below a basename a link may be written either way: `/admin/users` (the
  // address itself) loses the basename the router adds back, and `/users`
  // (the route) is taken as it is.
  const routeLinkClick = useCallback((event: ReactMouseEvent): void => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
      return
    const anchor = event.target instanceof Element ? event.target.closest('a[href]') : null
    if (!(anchor instanceof HTMLAnchorElement) || (anchor.target && anchor.target !== '_self') || anchor.hasAttribute('download'))
      return
    const url = new URL(anchor.href)
    if (url.origin !== window.location.origin)
      return
    if (url.hash && url.pathname === window.location.pathname && url.search === window.location.search)
      return
    event.preventDefault()
    const root = basename === '/' ? '' : basename.replace(TRAILING_SLASHES_RE, '')
    const inside = root !== '' && (url.pathname === root || url.pathname.startsWith(`${root}/`))
    const pathname = inside ? url.pathname.slice(root.length) || '/' : url.pathname
    go(`${pathname}${url.search}${url.hash}`)
  }, [basename, go])

  // A path's name, as its tab and the browser title show it: the route's or
  // menu item's label, followed by the route parameters it was opened with.
  function tabFor(path: string, route: typeof activeRoute, item: AdminMenuPageItem | undefined): { label: string, icon?: string } {
    // A menu entry on this very route names it (its text may be entered per language); a route
    // below one, such as an edit page, keeps its own name.
    const source = item && route && item.path === route.path ? item : route?.menu ?? item
    const label = source
      ? resolveAdminLabel(source, locale, translate)
      : (path === '/' ? translate('lumi.admin.dashboard', undefined, 'Dashboard') : path.slice(1))
    const params = route ? Object.values(matchPath(route.path, path)?.params ?? {}).filter(Boolean) : []
    return { icon: source?.icon, label: params.length > 0 ? `${label} · ${params.join(' / ')}` : label }
  }

  // A root fallback highlights the sidebar but does not own unrelated pages.
  const sectionFor = useCallback((path: string, item?: AdminMenuPageItem) => {
    if (!item || (item.path !== path && (item.path === '/' || path === profile || path === notices)))
      return undefined
    return tabSections.get(item)
  }, [notices, profile, tabSections])
  const currentSection = props.app.tabs !== false && state.tabsFollowMenu && canFollowMenu ? sectionFor(currentKey, menuMatch) : undefined

  // The strip, overflow menu and close operations use the same subset. Keep
  // the full session list for persistence, navigation and restoring other menus.
  const tabItems = useMemo(() => sanitizedTabs.flatMap((tab) => {
    const route = findAdminRouteMatch(routeLabels, tab.key)
    const item = findLongestMenuItem(allItems, tab.key, route?.name)
    if (currentSection !== undefined && tab.key !== homePath && tab.key !== currentKey) {
      const section = sectionFor(tab.key, item)
      if (section !== undefined && section !== currentSection)
        return []
    }
    return [{ ...tab, ...tabFor(tab.key, route, item), closable: tab.key !== homePath && !tab.locked }]
  }), [sanitizedTabs, allItems, routeLabels, locale, translate, homePath, currentKey, currentSection, sectionFor])
  const visibleKeys = useMemo(() => new Set(tabItems.map(tab => tab.key)), [tabItems])

  const closeTabs = useCallback((key: string, range: 'left' | 'right' | 'others' | 'all'): void => {
    const normalized = normalizePathname(key)
    const index = sanitizedTabs.findIndex(tab => tab.key === normalized)
    const target = sanitizedTabs[index]
    if (!target || !visibleKeys.has(target.key))
      return
    const next = sanitizedTabs.filter((tab, position) => {
      if (tab.key === homePath || tab.locked || !visibleKeys.has(tab.key))
        return true
      if (range === 'left')
        return position >= index
      if (range === 'right')
        return position <= index
      return range === 'others' && position === index
    })
    if (next.some(tab => tab.key === currentKey))
      dispatch({ type: 'tabs', tabs: next })
    else
      leaveThenClose(next, target)
  }, [currentKey, homePath, leaveThenClose, sanitizedTabs, visibleKeys])

  const logout = useCallback(async (): Promise<void> => {
    if (!context.authProvider)
      return
    if (logoutPending.current)
      return
    logoutPending.current = true
    dispatch({ type: 'logout-start' })
    try {
      const result = await executeAuthAction(context, queryClient, 'logout')
      if (result?.success === false)
        throw result.error ?? new Error('Logout failed')
      await props.onLogout?.()
      await context.routerProvider?.go({ to: result?.redirectTo ?? '/login', replace: true })
      dispatch({ type: 'logout-success' })
    }
    catch (error) {
      dispatch({ type: 'logout-error', error })
    }
    finally {
      logoutPending.current = false
    }
  }, [context, queryClient, props.onLogout])

  const facade = useMemo<ShellChromeContextValue>(() => ({
    app: { id: props.app.id, title, subtitle, logo: props.app.logo, profile, layout, sidebar: props.app.sidebar, header: props.app.header, search },
    workspace: { options: workspaceOptions, current: currentWorkspace, select: selectWorkspace },
    menu,
    groups,
    modules,
    active: {
      pathname: location.pathname,
      item: activeItem,
      group: activeGroup,
      module: activeModule,
      breadcrumbs: [
        activeModule
          ? {
              key: `module:${activeModule.name}`,
              label: activeModule.label,
              path: firstMenuPagePath(activeModule.groups[0]?.items ?? []),
            }
          : undefined,
        activeGroup
          ? {
              key: `group:${activeGroup.name}`,
              label: activeGroup.label,
              path: firstMenuPagePath(activeGroup.items),
            }
          : undefined,
        ...activeDirectories.map(item => ({
          key: `directory:${item.name}`,
          label: item.label,
        })),
        activeItem
          ? {
              key: `item:${activeItem.name}`,
              label: activeItem.label,
              path: activeItem.path,
            }
          : undefined,
      ].filter(breadcrumb => breadcrumb !== undefined),
    },
    navigation: {
      collapsed: collapsible && state.collapsed,
      mobileOpen: state.mobileOpen,
      toggleCollapsed,
      openMobile,
      closeMobile,
      navigate: go,
    },
    assistant: {
      available: assistantAvailable,
      open: assistantAvailable && state.assistantOpen,
      toggle: toggleAssistant,
    },
    tabs: {
      enabled: props.app.tabs !== false,
      canFollowMenu,
      items: tabItems,
      activeKey: props.app.tabs === false ? undefined : currentKey,
      activate: (key) => {
        const normalized = normalizePathname(key)
        const tab = sanitizedTabs.find(item => item.key === normalized)
        if (tab)
          go(tab.path)
      },
      close: (key) => {
        const normalized = normalizePathname(key)
        if (normalized === homePath)
          return
        const index = tabItems.findIndex(item => item.key === normalized)
        if (index < 0 || tabItems[index]?.locked)
          return
        const next = sanitizedTabs.filter(item => item.key !== normalized)
        if (normalized === currentKey)
          leaveThenClose(next, tabItems[index - 1] ?? tabItems[index + 1] ?? { key: homePath, path: homePath })
        else
          dispatch({ type: 'tabs', tabs: next })
      },
      setLocked: (key, locked) => {
        const normalized = normalizePathname(key)
        if (normalized === homePath)
          return
        dispatch({ type: 'tabs', tabs: sanitizedTabs.map(tab => tab.key === normalized ? { ...tab, locked } : tab) })
      },
      closeLeft: key => closeTabs(key, 'left'),
      closeRight: key => closeTabs(key, 'right'),
      closeOthers: key => closeTabs(key, 'others'),
      closeAll: () => closeTabs(homePath, 'all'),
      reload: (key) => {
        const normalized = normalizePathname(key)
        if (!sanitizedTabs.some(tab => tab.key === normalized))
          return
        const active = normalized === currentKey
        props.onReloadTab?.(normalized, active)
        void queryClient.invalidateQueries({ queryKey: LUMI_QUERY_KEY, refetchType: active ? 'active' : 'none' })
        if (active)
          dispatch({ type: 'reload', key: normalized })
      },
    },
    identity: { value: identity.data ?? undefined, pending: identity.isPending, error: identity.error ?? undefined },
    colorMode,
    display: {
      fullWidth: state.fullWidth,
      moduleLabels: state.moduleLabels,
      tabsFollowMenu: state.tabsFollowMenu,
      set: (patch) => {
        if (patch.tabsFollowMenu !== undefined)
          writeJson('localStorage', tabsScopeKey, patch.tabsFollowMenu || undefined)
        dispatch({ type: 'display', patch })
      },
    },
    locale: {
      value: locale,
      options: props.app.locales ?? [],
      set: (next: string) => {
        writeStoredLocale(storageBase, next)
        void changeLocale(next)
      },
    },
    auth: {
      available: context.authProvider !== undefined,
      pending: (props.authPending ?? false) || state.logoutPending,
      error: state.logoutError ?? props.authError,
      logout,
    },
  }), [
    activeDirectories,
    activeGroup,
    activeItem,
    activeModule,
    assistantAvailable,
    canFollowMenu,
    closeMobile,
    changeLocale,
    closeTabs,
    currentKey,
    currentWorkspace,
    search,
    selectWorkspace,
    workspaceOptions,
    colorMode,
    collapsible,
    go,
    groups,
    homePath,
    leaveThenClose,
    identity.data,
    identity.error,
    identity.isPending,
    layout,
    location.pathname,
    logout,
    modules,
    navigateRouter,
    openMobile,
    profile,
    props.app,
    props.authError,
    props.authPending,
    props.menu,
    props.onReloadTab,
    queryClient,
    sanitizedTabs,
    state.assistantOpen,
    state.collapsed,
    state.fullWidth,
    state.moduleLabels,
    state.tabsFollowMenu,
    state.logoutError,
    state.logoutPending,
    state.mobileOpen,
    subtitle,
    tabItems,
    tabsScopeKey,
    title,
    toggleAssistant,
    toggleCollapsed,
    translate,
  ])

  const setMobileTrigger = useCallback((element: HTMLButtonElement | null): void => {
    mobileTrigger.current = element
  }, [])

  const slotsValue = useMemo<ShellSlotsContextValue>(() => ({
    headerEnd: props.headerEnd,
    assistant: props.assistant,
    sidebarFooter: props.sidebarFooter,
    menuBadges: props.menuBadges,
    onEvent: props.onEvent,
    setMobileTrigger,
  }), [props.assistant, props.headerEnd, props.menuBadges, props.onEvent, props.sidebarFooter, setMobileTrigger])

  const referenceLabel = translate('lumi.agent.referenceRows', undefined, 'Reference in chat')
  const selectionExtras = useMemo<readonly SelectionExtra[]>(
    () => bridge && assistantAvailable ? [{ value: 'agent-reference', label: referenceLabel, icon: 'bubble-chat', onSelect: referenceRows }] : [],
    [assistantAvailable, bridge, referenceLabel, referenceRows],
  )

  return (
    <ShellChromeContext.Provider value={facade}>
      <ShellSlotsContext.Provider value={slotsValue}>
        <ShellReloadContext.Provider value={state.reloads}>
          <ShellSearchProvider>
            <AssistantHideContext.Provider value={hideAssistant}>
              <LumiSelectionExtras extras={selectionExtras}>
                <AdminDocumentTitle page={tabFor(location.pathname, activeRoute, menuMatch).label} app={title} template={props.app.documentTitle}>
                  <ShellContextPanelProvider>
                    <div style={{ display: 'contents' }} onClick={routeLinkClick}>{props.children}</div>
                  </ShellContextPanelProvider>
                </AdminDocumentTitle>
              </LumiSelectionExtras>
            </AssistantHideContext.Provider>
          </ShellSearchProvider>
        </ShellReloadContext.Provider>
      </ShellSlotsContext.Provider>
    </ShellChromeContext.Provider>
  )
}

const LABEL_FIELDS = ['title', 'name', 'label', 'no', 'number', 'orderNo', 'code', 'sku', 'email']

/** A readable name for a referenced row: its title-like field, else its key. */
function recordLabel(row: Record<string, unknown>, key: string | number): string {
  const field = LABEL_FIELDS.find(name => typeof row[name] === 'string' || typeof row[name] === 'number')
  return field ? String(row[field]) : `#${String(key)}`
}

/** Stable shell chrome state without subscribing to sidebar search keystrokes. */
export function useShellChrome(): ShellChromeContextValue {
  const context = useContext(ShellChromeContext)
  if (!context)
    throw new Error('[lumi-admin] useShellChrome must be used within LumiAdminShellProvider')
  return context
}

/** Fast-changing sidebar navigation search state and setter. */
export function useShellSearch(): ShellSearchContextValue {
  const context = useContext(ShellSearchContext)
  if (!context)
    throw new Error('[lumi-admin] useShellSearch must be used within LumiAdminShellProvider')
  return context
}

/** The shell's state and actions; throws outside `LumiAdminShellProvider`. */
export function useShell(): ShellContextValue {
  const chrome = useContext(ShellChromeContext)
  const search = useContext(ShellSearchContext)
  if (!chrome || !search)
    throw new Error('[lumi-admin] useShell must be used within LumiAdminShellProvider')
  return useMemo(
    () => ({
      ...chrome,
      navigation: {
        query: search.query,
        collapsed: chrome.navigation.collapsed,
        mobileOpen: chrome.navigation.mobileOpen,
        setQuery: search.setQuery,
        toggleCollapsed: chrome.navigation.toggleCollapsed,
        openMobile: chrome.navigation.openMobile,
        closeMobile: chrome.navigation.closeMobile,
        navigate: chrome.navigation.navigate,
      },
    }),
    [chrome, search.query, search.setQuery],
  )
}

const NO_LOCALES: readonly { value: string, label: string }[] = []

/** The languages the admin offers, or none outside a shell. */
export function useShellLocales(): readonly { value: string, label: string }[] {
  return useContext(ShellChromeContext)?.locale.options ?? NO_LOCALES
}

export function useShellHeaderEnd(): ReactNode {
  return useContext(ShellSlotsContext)?.headerEnd
}

/** Hides the shell's assistant panel and its toggle while the calling page is mounted, e.g. a page that is itself a conversation. */
export function useHideShellAssistant(): void {
  const hide = useContext(AssistantHideContext)
  useEffect(() => hide?.(), [hide])
}

export function useShellAssistant(): ReactNode {
  return useContext(ShellSlotsContext)?.assistant
}

export function useShellSidebarFooter(): ReactNode {
  return useContext(ShellSlotsContext)?.sidebarFooter
}

export function useShellMenuBadge(name: string): ShellMenuBadge | undefined {
  return useContext(ShellSlotsContext)?.menuBadges?.[name]
}

export function useShellEventEmitter(): AdminEventHandler | undefined {
  return useContext(ShellSlotsContext)?.onEvent
}

export function useShellReloadKey(path: string): number {
  const reloads = useContext(ShellReloadContext)
  if (!reloads)
    throw new Error('[lumi-admin] schema routes require LumiAdminShellProvider')
  return reloads[path] ?? 0
}

export function useShellMobileTrigger(): (element: HTMLButtonElement | null) => void {
  const slots = useContext(ShellSlotsContext)
  if (!slots)
    throw new Error('[lumi-admin] shell layout requires LumiAdminShellProvider')
  return slots.setMobileTrigger
}
