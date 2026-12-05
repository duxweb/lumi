import type { AuthProvider } from '@duxweb/lumi'
import type { ReactElement } from 'react'
import type { DataRouter, RouteObject } from 'react-router'
import { useTranslate } from '@duxweb/lumi'
import { Outlet, redirect } from 'react-router'

export const LOGIN_ROUTE_NAME = 'login'
export const LOGIN_ROUTE_PATH = '/login'
/** The account pages beside sign-in, each offered when the auth provider implements its method. */
export const ACCOUNT_ROUTES = { 'register': 'register', 'forgot-password': 'forgotPassword', 'reset-password': 'updatePassword' } as const
export type AccountRouteName = keyof typeof ACCOUNT_ROUTES
export const accountPath = (name: AccountRouteName): string => `/${name}`

export function supportedAccountRoutes(provider: AuthProvider): AccountRouteName[] {
  return (Object.keys(ACCOUNT_ROUTES) as AccountRouteName[]).filter(name => typeof provider[ACCOUNT_ROUTES[name]] === 'function')
}

export const FALLBACK_ROUTE_NAME = 'lumi-admin-fallback'
export const FALLBACK_ROUTE_PATH = '*'
const TRAILING_SLASH_RE = /\/$/
const URL_SUFFIX_RE = /[?#]/
export const ADMIN_ROUTE_HANDLE = 'lumiAdminRoute'
export const ABORTED = Symbol('aborted')

export function isAdminRouteHandle(
  handle: unknown,
): handle is { [ADMIN_ROUTE_HANDLE]: true, public: boolean } {
  return (
    typeof handle === 'object'
    && handle !== null
    && (handle as Record<string, unknown>)[ADMIN_ROUTE_HANDLE] === true
    && typeof (handle as Record<string, unknown>).public === 'boolean'
  )
}

// eslint-disable-next-line no-control-regex
const REDIRECT_CONTROL_RE = /[\u0000-\u001F\u007F]/

/** Accepts only relative in-app paths (`/…`, not `//…` or `/\…`) so `?redirect=` cannot open-redirect or throw `SecurityError`. */
export function safeRedirectTarget(value: string | null | undefined): string | undefined {
  if (!value)
    return undefined
  if (!value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\') || REDIRECT_CONTROL_RE.test(value))
    return undefined
  return value
}

export function NotFound(): ReactElement {
  const translate = useTranslate()
  return (
    <div role="alert">
      {translate('lumi.admin.notFound', undefined, 'Page not found')}
    </div>
  )
}

export function appendRedirect(target: string, redirectTarget: string): string {
  const hashIndex = target.indexOf('#')
  const path = hashIndex === -1 ? target : target.slice(0, hashIndex)
  const hash = hashIndex === -1 ? '' : target.slice(hashIndex)
  return `${path}${path.includes('?') ? '&' : '?'}redirect=${encodeURIComponent(redirectTarget)}${hash}`
}

export function stripRouterBasename(path: string, basename: string | undefined): string {
  const base = basename?.replace(TRAILING_SLASH_RE, '')
  if (!base)
    return path
  if (path === base)
    return '/'
  return path.startsWith(`${base}/`) ? path.slice(base.length) || '/' : path
}

export function samePathname(left: string, right: string): boolean {
  return left.split(URL_SUFFIX_RE, 1)[0] === right.split(URL_SUFFIX_RE, 1)[0]
}

export async function raceWithAbort<T>(
  promise: Promise<T>,
  signal: AbortSignal,
): Promise<T | typeof ABORTED> {
  const observed = promise.then(
    value => ({ status: 'fulfilled', value }) as const,
    error => ({ status: 'rejected', error }) as const,
  )
  if (signal.aborted)
    return ABORTED
  let abort: (() => void) | undefined
  const aborted = new Promise<typeof ABORTED>((resolve) => {
    abort = () => resolve(ABORTED)
    signal.addEventListener('abort', abort, { once: true })
  })
  try {
    const result = await Promise.race([observed, aborted])
    if (result === ABORTED)
      return ABORTED
    if (result.status === 'rejected')
      throw result.error
    return result.value
  }
  finally {
    if (abort)
      signal.removeEventListener('abort', abort)
  }
}

export function collectHostRoutes(
  routes: RouteObject[],
  parent = '/',
): { names: Set<string>, paths: Set<string> } {
  const names = new Set<string>()
  const paths = new Set<string>()
  for (const route of routes) {
    if (route.id)
      names.add(route.id)
    const path = route.path ? joinHostRoutePath(parent, route.path) : parent
    if (route.path)
      paths.add(path)
    if (route.children) {
      const children = collectHostRoutes(route.children, path)
      children.names.forEach(name => names.add(name))
      children.paths.forEach(childPath => paths.add(childPath))
    }
  }
  return { names, paths }
}

function joinHostRoutePath(parent: string, path: string): string {
  if (path.startsWith('/'))
    return path
  return `${parent === '/' ? '' : parent.replace(TRAILING_SLASH_RE, '')}/${path}`
}

export function protectHostRoutes(
  routes: RouteObject[],
  loginPath: string,
): RouteObject[] {
  const requireAuthentication = ({
    request,
  }: {
    request: Request
  }): Response => {
    const url = new URL(request.url)
    return redirect(
      appendRedirect(loginPath, `${url.pathname}${url.search}${url.hash}`),
    )
  }
  return routes.map((route): RouteObject => {
    const protectedElement = <Outlet />
    if (route.index) {
      return {
        index: true,
        action: requireAuthentication,
        element: protectedElement,
      }
    }
    return {
      path: route.path,
      caseSensitive: route.caseSensitive,
      action: requireAuthentication,
      element: protectedElement,
      children: route.children
        ? protectHostRoutes(route.children, loginPath)
        : undefined,
    }
  })
}

export function routerPath(router: DataRouter, basename: string | undefined): string {
  const { pathname, search, hash } = router.state.location
  return stripRouterBasename(`${pathname}${search}${hash}`, basename)
}

export function routerTargetPath(router: DataRouter, basename: string | undefined): string {
  const location = router.state.navigation.location ?? router.state.location
  return stripRouterBasename(`${location.pathname}${location.search}${location.hash}`, basename)
}

async function navigateCandidate(
  router: DataRouter,
  path: string,
  signal: AbortSignal,
): Promise<boolean> {
  const result = await raceWithAbort(
    router.navigate(path, { replace: true }),
    signal,
  )
  return result !== ABORTED
}

export async function synchronizeCandidate(
  router: DataRouter,
  source: DataRouter | undefined,
  basename: string | undefined,
  signal: AbortSignal,
): Promise<boolean> {
  if (!source)
    return !signal.aborted
  for (;;) {
    const sourcePath = routerTargetPath(source, basename)
    if (
      routerPath(router, basename) !== sourcePath
      && !(await navigateCandidate(router, sourcePath, signal))
    ) {
      return false
    }
    if (signal.aborted)
      return false
    if (routerTargetPath(source, basename) === sourcePath)
      return true
  }
}

export async function redirectCandidate(
  router: DataRouter,
  source: DataRouter | undefined,
  redirectTo: string,
  basename: string | undefined,
  signal: AbortSignal,
): Promise<boolean> {
  for (;;) {
    const sourcePath = source ? routerTargetPath(source, basename) : routerPath(router, basename)
    const target = samePathname(sourcePath, redirectTo)
      ? sourcePath
      : appendRedirect(redirectTo, sourcePath || '/')
    if (
      routerPath(router, basename) !== target
      && !(await navigateCandidate(router, target, signal))
    ) {
      return false
    }
    if (signal.aborted)
      return false
    if (!source || routerTargetPath(source, basename) === sourcePath)
      return true
  }
}
