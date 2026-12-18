import type { I18nProvider, LumiContext, OverlayController, RouterProvider } from '@duxweb/lumi'
import type { LumiNotifier, LumiToaster, ThemeConfig } from '@duxweb/lumi-ui'
import type { ActionHandler } from '@json-render/core'
import type { ComponentRegistry } from '@json-render/react'
import type { QueryClient } from '@tanstack/react-query'
import type { ReactElement, ReactNode } from 'react'
import type { DataRouter } from 'react-router'
import type { AdminApp } from '../../catalog.js'
import { LumiOverlayProvider, LumiProvider, useLocale, useTranslate } from '@duxweb/lumi'
import { applyLumiTheme, LumiEmbedProvider, LumiNotifierViewport, LumiToasterViewport, LumiUiTextProvider } from '@duxweb/lumi-ui'
import { useEffect, useMemo, useState } from 'react'
import { RouterProvider as ReactRouterProvider } from 'react-router'
import { AdminBrandContext, AdminColorModeProvider, readStoredColorMode, readStoredLocale, useAdminColorMode, useBrandPreference } from '../colorMode.js'
import { createReactRouterProvider } from '../router.js'
import { AdminLoginContext } from './authRoutes.js'

export function createAdminRouterProxy(
  getRouter: () => DataRouter | undefined,
  listeners: Set<() => void>,
): RouterProvider {
  return {
    go(config) {
      const router = getRouter()
      if (!router)
        return
      createReactRouterProvider(router).go(config)
    },
    back() {
      void getRouter()?.navigate(-1)
    },
    parse() {
      const router = getRouter()
      return router
        ? createReactRouterProvider(router).parse()
        : { pathname: '', query: {}, params: {} }
    },
    getCurrentPath() {
      const location = getRouter()?.state.location
      return location
        ? `${location.pathname}${location.search}${location.hash}`
        : ''
    },
    subscribe(listener) {
      let disposeRouter = getRouter()?.subscribe(listener)
      const updateRouter = (): void => {
        disposeRouter?.()
        disposeRouter = getRouter()?.subscribe(listener)
        listener()
      }
      listeners.add(updateRouter)
      return () => {
        listeners.delete(updateRouter)
        disposeRouter?.()
      }
    },
  }
}

export interface AdminProvidersEnv {
  context: LumiContext
  i18nProvider: I18nProvider
  registry: ComponentRegistry
  handlers?: Record<string, ActionHandler>
  queryClient: QueryClient
  frameOrigins?: string[]
  overlays: OverlayController
  noticeQueue: LumiNotifier
  toastQueue: LumiToaster
}

/** UI components take their strings and locale from the app's i18n. */
function AdminUiText({
  i18nProvider,
  children,
}: {
  i18nProvider: I18nProvider
  children: ReactNode
}): ReactElement {
  const translate = useTranslate()
  const locale = useLocale()
  useEffect(() => {
    document.documentElement.lang = locale
    const direction = i18nProvider.getDirection?.()
    if (direction)
      document.documentElement.dir = direction
  }, [i18nProvider, locale])
  return <LumiUiTextProvider translate={translate} locale={locale}>{children}</LumiUiTextProvider>
}

function AdminProviders({
  router,
  themeConfig,
  env,
}: {
  router: DataRouter
  themeConfig?: ThemeConfig
  env: AdminProvidersEnv
}): ReactElement {
  const colorMode = useAdminColorMode()
  if (!colorMode)
    throw new Error('[lumi-admin] missing Admin color mode root')
  const theme = useMemo<ThemeConfig>(
    () => ({
      ...themeConfig,
      mode: colorMode.resolved,
    }),
    [colorMode.resolved, themeConfig],
  )
  useEffect(() => applyLumiTheme(theme).dispose, [theme])
  return (
    <LumiProvider
      context={env.context}
      registry={env.registry}
      handlers={env.handlers}
      queryClient={env.queryClient}
    >
      <AdminUiText i18nProvider={env.i18nProvider}>
        <LumiEmbedProvider origins={env.frameOrigins}>
          <LumiOverlayProvider controller={env.overlays}>
            <ReactRouterProvider router={router} />
          </LumiOverlayProvider>
        </LumiEmbedProvider>
        <LumiNotifierViewport notifier={env.noticeQueue} />
        <LumiToasterViewport toaster={env.toastQueue} />
      </AdminUiText>
    </LumiProvider>
  )
}

export function AdminThemeRoot({
  router,
  theme,
  app,
  loginLocales,
  storageBase,
  env,
}: {
  router: DataRouter
  theme?: ThemeConfig
  app?: AdminApp
  loginLocales?: AdminApp['locales']
  storageBase: string
  env: AdminProvidersEnv
}): ReactElement {
  // The saved language applies before the first paint of the app.
  useState(() => {
    const stored = readStoredLocale(storageBase, (app?.locales ?? loginLocales)?.map(item => item.value) ?? [])
    if (stored)
      void env.i18nProvider.changeLocale(stored)
    return stored
  })
  const [initialPreference] = useState(() =>
    readStoredColorMode(storageBase, theme?.mode ?? 'system'),
  )
  const brand = useBrandPreference(storageBase, theme?.brand)
  const effectiveTheme = useMemo(() => brand.value === brand.site ? theme : { ...theme, brand: brand.value }, [brand, theme])
  const login = useMemo(() => ({ app, storageBase }), [app, storageBase])
  return (
    <AdminColorModeProvider initialPreference={initialPreference} storageBase={storageBase}>
      <AdminLoginContext value={login}>
        <AdminBrandContext value={brand}>
          <AdminProviders router={router} themeConfig={effectiveTheme} env={env} />
        </AdminBrandContext>
      </AdminLoginContext>
    </AdminColorModeProvider>
  )
}
