import type {
  CheckResponse,
  LumiContext,
  LumiJsonLoader,
} from '@duxweb/lumi'
import type { AgentCommand, LumiNotifier, LumiToaster, ThemeConfig } from '@duxweb/lumi-ui'
import type { ActionHandler, Catalog, Spec } from '@json-render/core'
import type { ComponentRegistry } from '@json-render/react'
import type {
  ComponentType,
  PropsWithChildren,
  ReactElement,
  ReactNode,
} from 'react'
import type { DataRouter, RouteObject } from 'react-router'
import type {
  AdminApp,
  AdminEventHandler,
  AdminLoginConfig,
  AdminManifest,
  AdminPagesSource,
  AdminRoute,
} from '../catalog.js'
import type { AdminPromptMentions } from './agent-mention.js'
import type { ShellMenuBadge } from './components/ShellContext.js'
import type { AdminPageModuleLoader } from './modulePage.js'
import type { AdminRealtimeListener } from './realtime.js'
import type { AdminDrawerLayer, AdminRoutedDrawerRegistry } from './routedDrawer.js'
import type { LumiAdminMenuItem } from './types.js'
import {
  createOverlayController,
  LumiDataProviderScope,
  LumiSpecPage,
} from '@duxweb/lumi'
import { LumiIframe, notifier, toaster } from '@duxweb/lumi-ui'
import { QueryClient } from '@tanstack/react-query'
import { useSyncExternalStore } from 'react'
import {
  createBrowserRouter,
  Navigate,
  Outlet,
} from 'react-router'
import {
  adminActionDefinitions,
  assertAdminRoutesAvailable,
  createAdminI18nProvider,
  createAdminMenu,
  filterAdminMenuByAccess,
  flattenAdminRoutes,
  resolveAdminSource,
  withAdminMenuRoutes,
} from '../catalog.js'
import { createAuthRoutes } from './admin/authRoutes.js'
import {
  AccessBoundary,
  AdminDrawerPage,
  AdminErrorBoundary,
  AdminIncludedPage,
  AdminPageErrorBoundary,
  AdminSpecRoute,
  ManifestAuthBoundary,
} from './admin/boundaries.js'
import { AdminThemeRoot, createAdminRouterProxy } from './admin/providers.js'
import {
  ABORTED,
  accountPath,
  ADMIN_ROUTE_HANDLE,
  collectHostRoutes,
  FALLBACK_ROUTE_NAME,
  FALLBACK_ROUTE_PATH,
  LOGIN_ROUTE_NAME,
  LOGIN_ROUTE_PATH,
  NotFound,
  protectHostRoutes,
  raceWithAbort,
  redirectCandidate,
  routerPath,
  routerTargetPath,
  supportedAccountRoutes,
  synchronizeCandidate,
} from './admin/routing.js'
import { AssistantContextProvider, createAssistantContextRegistry } from './assistant-context.js'
import { adoptBootstrapColorMode } from './colorMode.js'
import { LumiAdminShell } from './components/LumiAdminShell.js'
import { LumiAuthForm } from './components/LumiAuthLayout.js'
import {
  AdminRouteLabelsContext,
  clearShellTabs,
  LumiAdminShellProvider,
} from './components/ShellContext.js'
import { createAdminDocuments } from './documents.js'
import { AdminIncludeProvider } from './include.js'
import { AdminManifestAssistant } from './manifest-assistant.js'
import { AdminModulePage, createPageModuleCache, importPageModule } from './modulePage.js'
import { LumiNoticeBell } from './notices.js'
import { AdminOverlayHost } from './overlay.js'
import { LumiPage } from './pages/LumiPage.js'
import { LumiUnsavedChangesProvider } from './pages/useUnsavedChangesGuard.js'
import { AdminRealtime } from './realtime.js'
import { adminCatalog, adminRegistry } from './registry.js'
import { AdminRoutedDrawerProvider } from './routedDrawer.js'
import { findAdminRouteMatch } from './routeMatch.js'

export { safeRedirectTarget } from './admin/routing.js'

export interface CreateAdminOptions {
  /** Router prefix used by a host-mounted Admin, e.g. `/admin`. */
  basename?: string
  context: LumiContext
  manifest: string | AdminManifest
  cacheKey?: string
  manifestAuth?: 'public' | 'protected'
  catalog?: Catalog
  registry?: ComponentRegistry
  handlers?: Record<string, ActionHandler>
  onEvent?: AdminEventHandler
  /** / commands added to the manifest's `app.assistant`. */
  assistantCommands?: AgentCommand[]
  /** @ tabs (and their `sources`) added to the manifest's `app.assistant`. */
  assistantMentions?: AdminPromptMentions
  /** Called when the user picks another workspace in the sidebar switcher (`app.workspaces`). */
  onWorkspaceChange?: (value: string) => void
  /** Listeners for realtime messages on channels of the app's own, beside the resources' refetching. */
  realtime?: AdminRealtimeListener[]
  manifestLoader?: LumiJsonLoader<AdminManifest>
  specLoader?: LumiJsonLoader<Spec>
  /**
   * Loads page JSON through the backend instead of as files: each page `src`
   * that is not a full URL is sent as `path` to `endpoint` through the data
   * provider, so it is signed and unwrapped like any other request. A
   * `specLoader` you pass loads pages its own way.
   */
  pages?: AdminPagesSource
  /**
   * Key of packed manifests, pages and themes, when the backend masks them
   * with one. A backend may answer `{ "packed": "…" }` instead of readable
   * JSON (see `packDocument` in `@duxweb/lumi/catalog`); it is unpacked either
   * way, and this is only needed when a key was used.
   */
  packKey?: string
  /**
   * Loads a `page.module` route's component; defaults to `import()` and the
   * module's default export. Each URL loads once.
   */
  loadPageModule?: AdminPageModuleLoader
  /** Sites `Iframe` elements and `page.iframe` routes may show; this site always may. Without it any https site may. */
  frameOrigins?: string[]
  /** Override the theme's brand on both public and authenticated pages. */
  brand?: string
  theme?: string | ThemeConfig
  themeLoader?: LumiJsonLoader<ThemeConfig>
  routes?: RouteObject[]
  drawers?: AdminRoutedDrawerRegistry
  shell?: ComponentType<PropsWithChildren>
  /**
   * Rendered on the header's trailing edge — the design's notifications bell
   * and anything else app-wide the shell cannot supply the feature for.
   */
  headerEnd?: ReactNode
  /**
   * A panel beside the page, such as an AI assistant. The shell renders its
   * frame and a header toggle; the content is entirely the host's.
   */
  assistant?: ReactNode
  /** Rendered at the foot of the navigation sidebar, below the menu. */
  sidebarFooter?: ReactNode
  /** Live counts beside menu items, keyed by route name. */
  menuBadges?: Readonly<Record<string, ShellMenuBadge>>
  shellStorageKey?: string
  /**
   * Whether the assistant panel starts open for a reader who has not toggled
   * it yet; defaults to open. The reader's own choice is remembered.
   */
  assistantDefaultOpen?: boolean
  createRouter?: (routes: RouteObject[]) => DataRouter
  /** Copy, demo account and links of the sign-in page; see `AdminLoginConfig`. */
  login?: AdminLoginConfig
}

interface AdminSnapshot {
  router?: DataRouter
  manifest?: AdminManifest
  menu: LumiAdminMenuItem[]
  theme?: ThemeConfig
  auth?: CheckResponse & { error?: unknown }
  error?: unknown
  disposed?: boolean
}

export interface LumiAdminReact {
  App: ComponentType
  context: LumiContext
  catalog: Catalog
  registry: ComponentRegistry
  getMenu: () => LumiAdminMenuItem[]
  getRouter: () => DataRouter | undefined
  ready: () => Promise<void>
  refresh: () => Promise<void>
  clear: () => void
  dispose: () => void
}

/** Creates an Admin from a manifest and a Lumi context: routes, menu, account pages, shell and page loading. Render its `App`. */
export function createAdmin(options: CreateAdminOptions): LumiAdminReact {
  if (options.manifestAuth === 'protected' && !options.context.authProvider) {
    throw new Error(
      '[lumi-admin] manifestAuth "protected" requires an authProvider',
    )
  }
  const catalog = options.catalog ?? adminCatalog
  const registry = options.registry ?? adminRegistry
  // Refused here, with the name, rather than by every page when it renders.
  for (const name of Object.keys(options.handlers ?? {})) {
    if (Object.hasOwn(adminActionDefinitions, name))
      throw new Error(`[lumi-admin] "${name}" is a built-in Admin action; a handler cannot replace it`)
  }
  const assistantContext = createAssistantContextRegistry()
  const assistantAdditions = {
    ...(options.assistantCommands ? { commands: options.assistantCommands } : {}),
    ...(options.assistantMentions ? { mentions: options.assistantMentions } : {}),
  }
  // Toasts and notices show in the shell's viewports: the context's own queue
  // when it is a Lumi UI one, otherwise the shared one.
  const isQueue = (value: unknown): boolean => typeof (value as Partial<LumiToaster> | undefined)?.subscribe === 'function' && typeof (value as Partial<LumiToaster> | undefined)?.getSnapshot === 'function'
  const toastQueue = isQueue(options.context.toastProvider) ? options.context.toastProvider as LumiToaster : toaster
  const noticeQueue = isQueue(options.context.notificationProvider) ? options.context.notificationProvider as LumiNotifier : notifier
  const loadPageModule = createPageModuleCache(options.loadPageModule ?? importPageModule)
  const documents = createAdminDocuments(options, catalog)
  const { pageAddress, manifestLoader, specLoader, themeLoader } = documents
  const overlays = createOverlayController()
  const queryClient = new QueryClient()
  const listeners = new Set<() => void>()
  let snapshot: AdminSnapshot = { menu: [] }
  let disposed = false
  let generation = 0
  let loadController: AbortController | undefined
  let loadPromise: Promise<void> | undefined
  let loadIdentity = options.context.session.getSnapshot()
  let warnedOpenAccess = false

  const routerProxy = createAdminRouterProxy(() => snapshot.router, listeners)
  const i18nProvider = createAdminI18nProvider(options.context.i18nProvider)
  const context: LumiContext = {
    ...options.context,
    i18nProvider,
    routerProvider: routerProxy,
    config: {
      ...options.context.config,
      i18nProvider,
      routerProvider: routerProxy,
    },
  }
  const pageRenderEnv = {
    context,
    catalog,
    registry,
    handlers: options.handlers,
    queryClient,
    pageAddress,
    specLoader,
    cacheKey: options.cacheKey,
  }
  const providersEnv = {
    context,
    i18nProvider,
    registry,
    handlers: options.handlers,
    queryClient,
    frameOrigins: options.frameOrigins,
    overlays,
    noticeQueue,
    toastQueue,
  }

  // Signing out drops the manifest, but the sign-in page that follows still
  // belongs to the same app: its storage, languages and theme seeds stay.
  let lastLoaded: { app: AdminApp, theme?: ThemeConfig } | undefined
  const emit = (next: AdminSnapshot): void => {
    const previousRouter = snapshot.router
    snapshot = next
    if (next.manifest)
      lastLoaded = { app: next.manifest.app, theme: next.theme }
    listeners.forEach(listener => listener())
    if (previousRouter && previousRouter !== next.router)
      void previousRouter.dispose()
  }
  const subscribe = (listener: () => void): (() => void) => {
    listeners.add(listener)
    return () => listeners.delete(listener)
  }

  const renderDrawerPage = (layer: AdminDrawerLayer): ReactNode => <AdminDrawerPage layer={layer} env={pageRenderEnv} />
  const renderInclude = (src: string, params: Record<string, unknown>): ReactNode => <AdminIncludedPage src={src} params={params} env={pageRenderEnv} />

  const compileRoute = (route: AdminRoute): RouteObject => {
    const children = route.children?.map(compileRoute)
    const Content = route.redirect
      ? () => <Navigate to={route.redirect!} replace />
      : route.page?.iframe
        ? () => (
            <LumiPage width="full" className="lumi-admin-page--embed">
              <LumiIframe src={resolveAdminSource(route.page!.iframe!, options.manifest)} title={route.menu?.label ?? route.name ?? route.page!.iframe!} height="fill" />
            </LumiPage>
          )
        : route.page?.module
          ? () => (
              <AdminErrorBoundary>
                <LumiPage>
                  <AdminModulePage url={resolveAdminSource(route.page!.module!, options.manifest)} load={loadPageModule} />
                </LumiPage>
              </AdminErrorBoundary>
            )
          : route.page
            ? () => (
                <AdminErrorBoundary>
                  <AdminSpecRoute page={route.page!} env={pageRenderEnv} />
                </AdminErrorBoundary>
              )
            : Outlet
    const Guarded = route.access?.resource
      ? () => (
          <AccessBoundary context={context} route={route}>
            <Content />
          </AccessBoundary>
        )
      : Content
    return {
      id: route.name,
      path: route.path,
      handle: { [ADMIN_ROUTE_HANDLE]: true, public: route.public === true },
      // A route's data provider holds for its page and every route below it.
      Component: route.dataProvider
        ? () => (
            <LumiDataProviderScope name={route.dataProvider}>
              <Guarded />
            </LumiDataProviderScope>
          )
        : Guarded,
      children,
    }
  }

  const createRouter = (routes: RouteObject[]): DataRouter =>
    (
      options.createRouter
      ?? (routeObjects => createBrowserRouter(routeObjects))
    )(routes)

  const authRoutes = createAuthRoutes({
    context,
    manifest: options.manifest,
    login: options.login,
    renderLayout: page => (
      <AdminPageErrorBoundary resetKey={'module' in page ? page.module : page.src} fallback={() => <LumiAuthForm />}>
        {'module' in page
          ? <AdminModulePage url={resolveAdminSource(page.module, options.manifest)} load={loadPageModule} fallback={<LumiAuthForm />} />
          : (
              <LumiSpecPage
                context={context}
                catalog={catalog}
                registry={registry}
                handlers={options.handlers}
                queryClient={queryClient}
                src={pageAddress(page.src)}
                loader={specLoader}
                cacheKey={options.cacheKey}
                agent={false}
                errorFallback={() => <LumiAuthForm />}
              />
            )}
      </AdminPageErrorBoundary>
    ),
    routerProxy,
    refresh,
  })

  const createBootstrapRouter = (): DataRouter =>
    createRouter([
      ...authRoutes(),
      {
        id: FALLBACK_ROUTE_NAME,
        path: FALLBACK_ROUTE_PATH,
        Component: NotFound,
      },
    ])

  const createRoutes = (
    manifest: AdminManifest,
    menu: LumiAdminMenuItem[],
    _theme: ThemeConfig | undefined,
    auth: CheckResponse & { error?: unknown },
  ): DataRouter => {
    const app = {
      ...manifest.app,
      logo: manifest.app.logo
        ? resolveAdminSource(manifest.app.logo, options.manifest)
        : undefined,
    }
    const manifestRoutes = manifest.routes.map(compileRoute)
    const hostRoutes = auth.authenticated
      ? (options.routes ?? [])
      : protectHostRoutes(
          options.routes ?? [],
          auth.redirectTo ?? LOGIN_ROUTE_PATH,
        )
    const ShellComponent = options.shell ?? LumiAdminShell
    const routeSources = flattenAdminRoutes(manifest.routes)
      .filter(({ route }) => !route.redirect)
      .map(({ route, path }) => ({
        name: route.name,
        path,
        menu: route.menu,
        source: route.page?.src
          ? pageAddress(route.page.src)
          : undefined,
      }))
    const hostRoutePaths = [...collectHostRoutes(options.routes ?? []).paths]

    function ShellRoot(): ReactElement {
      return (
        <AssistantContextProvider registry={assistantContext}>
          <LumiUnsavedChangesProvider>
            <AdminIncludeProvider render={renderInclude}>
              <AdminRoutedDrawerProvider drawers={options.drawers} renderPage={renderDrawerPage}>
                <AdminRealtime handlers={options.handlers} listeners={options.realtime} />
                <AdminRouteLabelsContext value={routeSources}>
                  <LumiAdminShellProvider
                    app={app}
                    menu={menu}
                    context={context}
                    headerEnd={app.notices
                      ? (
                          <>
                            <LumiNoticeBell config={app.notices} />
                            {options.headerEnd}
                          </>
                        )
                      : options.headerEnd}
                    assistant={options.assistant ?? (app.assistant ? <AdminManifestAssistant config={app.assistant} additions={assistantAdditions} /> : undefined)}
                    sidebarFooter={options.sidebarFooter}
                    menuBadges={options.menuBadges}
                    onEvent={options.onEvent}
                    onWorkspaceChange={options.onWorkspaceChange}
                    shellStorageKey={options.shellStorageKey}
                    assistantDefaultOpen={options.assistantDefaultOpen ?? app.assistant?.defaultOpen}
                    routePatterns={[
                      ...routeSources.map(route => route.path),
                      ...hostRoutePaths,
                    ]}
                    authError={auth.error}
                    onLogout={clear}
                    onReloadTab={(key, active) => {
                      const source = findAdminRouteMatch(routeSources, key)?.source
                      if (source)
                        specLoader.invalidate(source, documents.cacheKey())
                      else if (active)
                        void snapshot.router?.revalidate()
                    }}
                  >
                    <ShellComponent>
                      <Outlet />
                    </ShellComponent>
                  </LumiAdminShellProvider>
                </AdminRouteLabelsContext>
                <AdminOverlayHost />
              </AdminRoutedDrawerProvider>
            </AdminIncludeProvider>
          </LumiUnsavedChangesProvider>
        </AssistantContextProvider>
      )
    }
    const routes: RouteObject[] = [
      {
        Component: context.authProvider
          ? () => <ManifestAuthBoundary auth={auth} />
          : Outlet,
        children: [
          {
            Component: ShellRoot,
            children: [...manifestRoutes, ...hostRoutes],
          },
        ],
      },
      ...authRoutes(),
      {
        id: FALLBACK_ROUTE_NAME,
        path: FALLBACK_ROUTE_PATH,
        Component: NotFound,
      },
    ]
    return createRouter(routes)
  }

  const isActiveLoad = (loadGeneration: number, signal: AbortSignal): boolean =>
    !disposed && loadGeneration === generation && !signal.aborted && loadIdentity === context.session.getSnapshot()

  /** Drops what was loaded for the reader; `signedOut` also forgets their open tabs, which a plain teardown keeps for the next mount. */
  const invalidateLoadedState = (signedOut = true): void => {
    // Every page the reader opened, drawers and included pages too: the next
    // reader must not get a page the backend served for this one.
    documents.invalidate()
    const shellStorage = options.shellStorageKey ?? (snapshot.manifest ? `lumi:${snapshot.manifest.app.id}:shell` : undefined)
    if (signedOut && shellStorage && typeof window !== 'undefined')
      clearShellTabs(shellStorage)
  }

  const applyUnauthenticated = async (
    redirectTo: string | undefined,
    loadGeneration: number,
    signal: AbortSignal,
  ): Promise<void> => {
    const source = snapshot.router
    const router = createBootstrapRouter()
    let committed = false
    try {
      if (
        !(await redirectCandidate(
          router,
          source,
          redirectTo ?? LOGIN_ROUTE_PATH,
          options.basename,
          signal,
        ))
      ) {
        return
      }
      if (!isActiveLoad(loadGeneration, signal))
        return
      invalidateLoadedState()
      emit({ menu: [], router })
      committed = true
    }
    finally {
      if (!committed)
        void router.dispose()
    }
  }

  const applyManifest = async (
    loaded: AdminManifest,
    loadGeneration: number,
    signal: AbortSignal,
    bootstrapAuth?: CheckResponse,
  ): Promise<void> => {
    if (!isActiveLoad(loadGeneration, signal))
      return
    // An `iframe` menu entry is its own route from here on.
    const manifest = withAdminMenuRoutes(loaded)
    const accountRoutes = context.authProvider ? supportedAccountRoutes(context.authProvider) : []
    const reservedNames = context.authProvider
      ? [LOGIN_ROUTE_NAME, ...accountRoutes, FALLBACK_ROUTE_NAME]
      : [FALLBACK_ROUTE_NAME]
    const reservedPaths = context.authProvider
      ? [LOGIN_ROUTE_PATH, ...accountRoutes.map(accountPath), FALLBACK_ROUTE_PATH]
      : [FALLBACK_ROUTE_PATH]
    const hostRoutes = collectHostRoutes(options.routes ?? [])
    assertAdminRoutesAvailable(manifest, {
      packageName: 'lumi-admin',
      reservedNames,
      reservedPaths,
      hostRouteNames: hostRoutes.names,
      hostRoutePaths: hostRoutes.paths,
    })
    // Without an access provider every route is open; say so once when the
    // manifest expects checks, e.g. after an extension replaced the sign-in
    // but supplied no `accessProviders`.
    if (!context.accessProvider && !warnedOpenAccess && flattenAdminRoutes(manifest.routes).some(({ route }) => route.access)) {
      warnedOpenAccess = true
      console.warn('[lumi-admin] the manifest sets `access` on routes, but there is no access provider: every route and menu item is shown to every reader.')
    }
    let auth: CheckResponse & { error?: unknown } = bootstrapAuth ?? {
      authenticated: true,
    }
    if (!bootstrapAuth && context.authProvider) {
      try {
        const result = await raceWithAbort(
          context.authProvider.check(),
          signal,
        )
        if (result === ABORTED)
          return
        auth = result
      }
      catch (error) {
        auth = {
          authenticated: false,
          error: error instanceof Error ? error : new Error(String(error)),
        }
      }
      if (!isActiveLoad(loadGeneration, signal))
        return
    }
    const menu = await raceWithAbort(
      filterAdminMenuByAccess(context, createAdminMenu(manifest)),
      signal,
    )
    if (menu === ABORTED)
      return
    if (!isActiveLoad(loadGeneration, signal))
      return
    const theme = options.theme
      ? await raceWithAbort(
          themeLoader.load(options.theme, {
            cacheKey: documents.cacheKey(),
            signal,
          }),
          signal,
        )
      : undefined
    if (theme === ABORTED)
      return
    if (!isActiveLoad(loadGeneration, signal))
      return
    const source = snapshot.router
    const router = createRoutes(manifest, menu, theme, auth)
    let committed = false
    try {
      for (;;) {
        if (!(await synchronizeCandidate(router, source, options.basename, signal)))
          return
        if (!isActiveLoad(loadGeneration, signal))
          return
        if (source && routerPath(router, options.basename) !== routerTargetPath(source, options.basename))
          continue
        emit({ manifest, menu, router, theme, auth })
        committed = true
        break
      }
    }
    finally {
      if (!committed)
        void router.dispose()
    }
  }

  const load = async (reload: boolean): Promise<void> => {
    const loadGeneration = ++generation
    loadIdentity = context.session.getSnapshot()
    loadController?.abort()
    const controller = new AbortController()
    loadController = controller
    try {
      let bootstrapAuth: CheckResponse | undefined
      if ((options.manifestAuth ?? 'public') === 'protected') {
        const check = context.authProvider
          ? await raceWithAbort(context.authProvider.check(), controller.signal)
          : undefined
        if (check === ABORTED)
          return
        if (!isActiveLoad(loadGeneration, controller.signal))
          return
        if (check && !check.authenticated) {
          await applyUnauthenticated(
            check.redirectTo,
            loadGeneration,
            controller.signal,
          )
          return
        }
        bootstrapAuth = check
      }
      const manifest = await raceWithAbort(
        manifestLoader.load(options.manifest, {
          cache: reload ? 'reload' : 'default',
          cacheKey: documents.cacheKey(),
          signal: controller.signal,
        }),
        controller.signal,
      )
      if (manifest === ABORTED)
        return
      await applyManifest(
        manifest,
        loadGeneration,
        controller.signal,
        bootstrapAuth,
      )
    }
    catch (error) {
      if (isActiveLoad(loadGeneration, controller.signal)) {
        if ((options.manifestAuth ?? 'public') === 'protected') {
          invalidateLoadedState()
          emit({ menu: [], error })
        }
        else {
          emit({ ...snapshot, error })
        }
        throw error
      }
    }
    finally {
      if (loadController === controller)
        loadController = undefined
    }
  }
  const track = (promise: Promise<void>): Promise<void> => {
    const tracked = promise.finally(() => {
      if (loadPromise === tracked)
        loadPromise = undefined
    })
    loadPromise = tracked
    signalLoadChange()
    return tracked
  }
  const createLoadChange = (): {
    promise: Promise<void>
    resolve: () => void
  } => {
    let resolve!: () => void
    const promise = new Promise<void>((done) => {
      resolve = done
    })
    return { promise, resolve }
  }
  let loadChange = createLoadChange()
  function signalLoadChange(): void {
    const current = loadChange
    loadChange = createLoadChange()
    current.resolve()
  }
  const ensureRouter = async (): Promise<void> => {
    if (snapshot.manifest)
      return
    if (!loadPromise)
      track(load(false))
    for (;;) {
      const pendingLoad = loadPromise
      if (!pendingLoad)
        return
      await Promise.race([pendingLoad, loadChange.promise])
      if (disposed || snapshot.manifest)
        return
      if (loadPromise === pendingLoad)
        return
    }
  }
  function ready(): Promise<void> {
    if (disposed) {
      return Promise.reject(
        new Error('[lumi-admin] admin instance is disposed'),
      )
    }
    return ensureRouter()
  }
  function refresh(): Promise<void> {
    return disposed
      ? Promise.reject(new Error('[lumi-admin] admin instance is disposed'))
      : track(load(true))
  }
  function clear(): void {
    if (disposed)
      return
    generation += 1
    loadController?.abort()
    loadController = undefined
    loadPromise = undefined
    signalLoadChange()
    invalidateLoadedState()
    emit({
      menu: [],
      router: context.authProvider ? createBootstrapRouter() : undefined,
    })
  }

  function App(): ReactElement {
    const current = useSyncExternalStore(
      subscribe,
      () => snapshot,
      () => snapshot,
    )
    if (current.disposed)
      return <></>
    if (current.error) {
      return (
        <div role="alert">
          {current.error instanceof Error
            ? current.error.message
            : i18nProvider.translate('lumi.admin.loadFailed', undefined, 'Failed to load Admin')}
        </div>
      )
    }
    if (!current.router) {
      void ready().catch(() => undefined)
      return (
        <div
          className="lumi-admin-bootstrap-skeleton"
          aria-label={i18nProvider.translate('lumi.admin.loading', undefined, 'Loading Admin')}
        />
      )
    }
    const app = current.manifest?.app ?? lastLoaded?.app
    // Inline seeds are public. The protected manifest and theme URLs stay private.
    const theme = current.theme ?? lastLoaded?.theme ?? (typeof options.theme === 'object' ? options.theme : undefined)
    const storageBase
      = options.shellStorageKey
        ?? `lumi:${app?.id ?? 'admin-bootstrap'}:shell`
    // A colour mode picked on the sign-in page, before the manifest (and its
    // app id) was known, follows the reader into the app.
    if (app && !options.shellStorageKey && typeof window !== 'undefined')
      adoptBootstrapColorMode(storageBase)
    return (
      <AdminThemeRoot
        key={storageBase}
        router={current.router}
        theme={options.brand ? { ...theme, brand: options.brand } : theme}
        loginLocales={options.login?.locales}
        app={app}
        storageBase={storageBase}
        env={providersEnv}
      />
    )
  }

  const unsubscribeIdentity = context.session.subscribe(() => {
    if (loadController && !disposed)
      void refresh().catch(() => {})
  })

  const dispose = (): void => {
    if (disposed)
      return
    disposed = true
    unsubscribeIdentity()
    overlays.dispose()
    queryClient.clear()
    generation += 1
    loadController?.abort()
    loadController = undefined
    loadPromise = undefined
    signalLoadChange()
    invalidateLoadedState(false)
    emit({ menu: [], disposed: true })
    listeners.clear()
  }

  return {
    App,
    context,
    catalog,
    registry,
    getMenu: () => snapshot.menu,
    getRouter: () => snapshot.router,
    ready,
    refresh,
    clear,
    dispose,
  }
}
