import type { CheckResponse, LumiContext, LumiJsonLoader } from '@duxweb/lumi'
import type { ActionHandler, Catalog, Spec } from '@json-render/core'
import type { ComponentRegistry } from '@json-render/react'
import type { QueryClient } from '@tanstack/react-query'
import type { ReactElement, ReactNode } from 'react'
import type { AdminPage, AdminRoute } from '../../catalog.js'
import type { AdminDrawerLayer } from '../routedDrawer.js'
import { LumiSpecPage, normalizeResource } from '@duxweb/lumi'
import { useUiText } from '@duxweb/lumi-ui'
import { useEffect, useMemo, useState } from 'react'
import { Navigate, Outlet, useLocation, useMatches, useParams } from 'react-router'
import { useAdminHandlers } from '../actions.js'
import { useShellReloadKey } from '../components/ShellContext.js'
import { LumiPage } from '../pages/LumiPage.js'
import { LumiLoadingState } from '../pages/state.js'
import { appendRedirect, isAdminRouteHandle, LOGIN_ROUTE_PATH } from './routing.js'

export interface AdminPageRenderEnv {
  context: LumiContext
  catalog: Catalog
  registry: ComponentRegistry
  handlers?: Record<string, ActionHandler>
  queryClient: QueryClient
  pageAddress: (src: string) => string
  specLoader: LumiJsonLoader<Spec>
  cacheKey?: string
}

/**
 * A JSON page on a route: the path's params (`/orders/:id`) reach it as page
 * state at `/route/params`, the way a drawer's record reaches its page at
 * `/drawer`. Another record is another page: its state starts over.
 */
export function AdminSpecRoute({ page, env }: { page: AdminPage, env: AdminPageRenderEnv }): ReactElement {
  const handlers = useAdminHandlers(env.handlers)
  const location = useLocation()
  const params = useParams()
  const reloadKey = useShellReloadKey(location.pathname)
  const paramsKey = JSON.stringify(params)
  const initialState = useMemo(() => ({ route: { params: JSON.parse(paramsKey) as Record<string, string> } }), [paramsKey])
  return (
    <LumiPage>
      <LumiSpecPage
        key={paramsKey}
        initialState={initialState}
        spec={page.spec}
        context={env.context}
        catalog={env.catalog}
        registry={env.registry}
        handlers={handlers}
        queryClient={env.queryClient}
        src={page.src ? env.pageAddress(page.src) : undefined}
        loader={env.specLoader}
        cacheKey={env.cacheKey}
        reloadKey={reloadKey}
        loadingFallback={<LumiLoadingState />}
      />
    </LumiPage>
  )
}

/**
 * A JSON page opened in a drawer layer: the document loads (and caches) by
 * its address alone; the record and params reach it as page state at
 * `/drawer`, the way props reach a component.
 */
export function AdminDrawerPage({ layer, env }: { layer: AdminDrawerLayer, env: AdminPageRenderEnv }): ReactElement {
  const handlers = useAdminHandlers(env.handlers)
  const initialState = useMemo(() => ({ drawer: { id: layer.id ?? null, params: layer.params ?? {} } }), [layer.id, layer.params])
  return (
    <LumiSpecPage
      context={env.context}
      catalog={env.catalog}
      registry={env.registry}
      handlers={handlers}
      queryClient={env.queryClient}
      src={env.pageAddress(layer.target)}
      loader={env.specLoader}
      cacheKey={env.cacheKey}
      initialState={initialState}
      agentTitle={layer.title}
      loadingFallback={<LumiLoadingState />}
    />
  )
}

/** A page an `Include` element shows: loaded like any page, its state its own, `params` at `/include/params`. */
export function AdminIncludedPage({ src, params, env }: { src: string, params: Record<string, unknown>, env: AdminPageRenderEnv }): ReactElement {
  const handlers = useAdminHandlers(env.handlers)
  const initialState = useMemo(() => ({ include: { params } }), [params])
  return (
    <LumiSpecPage
      context={env.context}
      catalog={env.catalog}
      registry={env.registry}
      handlers={handlers}
      queryClient={env.queryClient}
      src={env.pageAddress(src)}
      loader={env.specLoader}
      cacheKey={env.cacheKey}
      initialState={initialState}
      agent={false}
      loadingFallback={<LumiLoadingState />}
    />
  )
}

export function useAccess(
  context: LumiContext,
  route: AdminRoute,
): 'checking' | 'allowed' | 'denied' {
  const resource = route.access?.resource
  const action = route.access?.action ?? 'list'
  const targetKey = resource && context.accessProvider
    ? `${normalizeResource(resource)}\0${action}`
    : ''
  const [result, setResult] = useState<{ key: string, accessProvider: typeof context.accessProvider, status: 'checking' | 'allowed' | 'denied' }>(() => ({
    key: targetKey,
    accessProvider: context.accessProvider,
    status: targetKey ? 'checking' : 'allowed',
  }))
  useEffect(() => {
    if (!targetKey || !context.accessProvider)
      return
    let active = true
    void context.accessProvider
      .can({ resource: normalizeResource(resource!), action })
      .then(res => active && setResult({ key: targetKey, accessProvider: context.accessProvider, status: res.can ? 'allowed' : 'denied' }))
      .catch(() => active && setResult({ key: targetKey, accessProvider: context.accessProvider, status: 'denied' }))
    return () => {
      active = false
    }
  }, [context.accessProvider, targetKey, resource, action])
  if (!targetKey)
    return 'allowed'
  return result.key === targetKey && result.accessProvider === context.accessProvider ? result.status : 'checking'
}

export function AccessBoundary({
  context,
  route,
  children,
}: {
  context: LumiContext
  route: AdminRoute
  children: ReactNode
}): ReactElement {
  const { t } = useUiText()
  const state = useAccess(context, route)
  if (state === 'checking') {
    return (
      <LumiPage state={{ kind: 'loading', label: t('lumi.admin.checkingAccess', 'Checking page access') }} />
    )
  }
  if (state === 'denied') {
    return (
      <LumiPage
        state={{
          kind: 'permission',
          title: t('lumi.admin.permissionRequired', 'Permission required'),
          reason: t('lumi.admin.permissionReason', 'No access to this page'),
          nextStep: t('lumi.admin.permissionNext', 'Ask an administrator for access or choose another page'),
        }}
      />
    )
  }
  return <>{children}</>
}

export function AuthBoundary({
  auth,
}: {
  auth: CheckResponse & { error?: unknown }
}): ReactElement {
  const location = useLocation()
  const currentPath = `${location.pathname}${location.search}${location.hash}`
  if (!auth.authenticated) {
    return (
      <Navigate
        to={appendRedirect(auth.redirectTo ?? LOGIN_ROUTE_PATH, currentPath)}
        replace
      />
    )
  }
  return <Outlet />
}

export function ManifestAuthBoundary({
  auth,
}: {
  auth: CheckResponse & { error?: unknown }
}): ReactElement {
  const matches = useMatches()
  const activeRoute = matches
    .map(match => match.handle)
    .findLast(isAdminRouteHandle)
  return activeRoute?.public ? <Outlet /> : <AuthBoundary auth={auth} />
}
