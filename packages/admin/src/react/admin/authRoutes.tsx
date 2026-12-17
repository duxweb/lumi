import type { AuthActionResponse, LumiContext, RouterProvider } from '@duxweb/lumi'
import type { ReactElement } from 'react'
import type { RouteObject } from 'react-router'
import type { AdminApp, AdminLoginConfig, AdminManifest } from '../../catalog.js'
import type { LumiAuthBrandProps } from '../components/LumiAuthLayout.js'
import type { AccountRouteName } from './routing.js'
import { useTranslate } from '@duxweb/lumi'
import { createContext, useContext, useEffect } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { resolveAdminSource } from '../../catalog.js'
import { DEFAULT_DOCUMENT_TITLE, formatDocumentTitle } from '../components/DocumentTitle.js'
import { LumiAdminForgotPassword, LumiAdminRegister, LumiAdminResetPassword } from '../components/LumiAdminAccount.js'
import { LumiAdminLogin } from '../components/LumiAdminLogin.js'
import {
  accountPath,
  LOGIN_ROUTE_NAME,
  LOGIN_ROUTE_PATH,
  safeRedirectTarget,
  supportedAccountRoutes,
} from './routing.js'

/** What the sign-in route needs from above the router: the app and the Shell's storage namespace. */
export const AdminLoginContext = createContext<{ app?: AdminApp, storageBase?: string }>({})

export interface AuthRoutesEnv {
  context: LumiContext
  manifest: string | AdminManifest
  login?: AdminLoginConfig
  renderLayout: (page: NonNullable<AdminLoginConfig['page']>) => ReactElement
  routerProxy: RouterProvider
  refresh: () => Promise<void>
}

export function createAuthRoutes(env: AuthRoutesEnv): () => RouteObject[] {
  const { context, manifest, login: config, routerProxy, refresh } = env

  /** The brand and copy every account page shares, from `options.login` and the manifest's app. */
  function useAuthBrand(): LumiAuthBrandProps {
    const translate = useTranslate()
    const navigate = useNavigate()
    const { app, storageBase } = useContext(AdminLoginContext)
    // Configured copy doubles as its own message key, so a JSON deployment can translate it.
    const text = (value: string | undefined): string | undefined =>
      value === undefined ? undefined : translate(value, undefined, value)
    const appTitle = app?.titleKey ? translate(app.titleKey, undefined, app.title) : app?.title
    // Outside the Shell the tab names the app alone, not the page left behind.
    const documentTitle = app?.documentTitle === false || !appTitle ? undefined : formatDocumentTitle(app?.documentTitle ?? DEFAULT_DOCUMENT_TITLE, { app: appTitle })
    useEffect(() => {
      if (documentTitle)
        document.title = documentTitle
    }, [documentTitle])
    return {
      title: text(config?.title) ?? appTitle,
      logo: config?.logo ? resolveAdminSource(config.logo, manifest) : app?.logo ? resolveAdminSource(app.logo, manifest) : undefined,
      heroImage: config?.heroImage ? resolveAdminSource(config.heroImage, manifest) : undefined,
      heroImageDark: config?.heroImageDark ? resolveAdminSource(config.heroImageDark, manifest) : undefined,
      badge: text(config?.badge),
      heroTitle: text(config?.heroTitle),
      heroHighlight: text(config?.heroHighlight),
      heroDescription: text(config?.heroDescription),
      features: config?.features?.map(feature => ({ icon: feature.icon, title: text(feature.title)!, description: text(feature.description) })),
      help: config?.help && { label: text(config.help.label), linkLabel: text(config.help.linkLabel)!, href: config.help.href },
      links: config?.links?.map(link => ({ href: link.href, label: text(link.label)! })),
      copyright: text(config?.copyright),
      locales: app?.locales ?? config?.locales,
      variant: config?.variant,
      storageBase,
      navigate: to => void navigate(to),
    }
  }

  /** Signed in, a page goes where the reader was headed, or where the provider says. */
  const enter = async (redirectTarget: string | null, result: AuthActionResponse): Promise<void> => {
    await refresh()
    routerProxy.go({ to: safeRedirectTarget(redirectTarget) ?? result.redirectTo ?? '/', replace: true })
  }

  function Login(): ReactElement {
    const location = useLocation()
    const translate = useTranslate()
    const brand = useAuthBrand()
    if (!context.authProvider)
      return <Navigate to="/" replace />
    const text = (value: string | undefined): string | undefined =>
      value === undefined ? undefined : translate(value, undefined, value)
    const forgotPassword = config?.forgotPassword
    const redirectTarget = new URLSearchParams(location.search).get('redirect')
    // A provider that can reset passwords gets its own page; configuration may still point elsewhere or hide it.
    const forgot = forgotPassword === false
      ? false as const
      : forgotPassword?.href || !context.authProvider.forgotPassword
        ? forgotPassword && { href: forgotPassword.href, message: text(forgotPassword.message) }
        : { href: accountPath('forgot-password') }
    return (
      <LumiAdminLogin
        {...brand}
        layout={config?.page && env.renderLayout(config.page)}
        formTitle={text(config?.formTitle)}
        subtitle={text(config?.subtitle)}
        demo={config?.demo}
        forgotPassword={forgot}
        register={context.authProvider.register && config?.register !== false ? { href: accountPath('register') } : undefined}
        assignedNote={text(config?.assignedNote)}
        remember={config?.remember}
        onSuccess={result => enter(redirectTarget, result)}
      />
    )
  }

  function Register(): ReactElement {
    const location = useLocation()
    const brand = useAuthBrand()
    const redirectTarget = new URLSearchParams(location.search).get('redirect')
    return (
      <LumiAdminRegister
        {...brand}
        layout={config?.registerPage && env.renderLayout(config.registerPage)}
        loginHref={LOGIN_ROUTE_PATH}
        onSuccess={async (result) => {
          // A provider that does not sign the new account in sends the reader to sign in.
          if (result.redirectTo && result.redirectTo !== '/') {
            routerProxy.go({ to: result.redirectTo, replace: true })
            return
          }
          await enter(redirectTarget, result)
        }}
      />
    )
  }

  function ForgotPassword(): ReactElement {
    return <LumiAdminForgotPassword {...useAuthBrand()} loginHref={LOGIN_ROUTE_PATH} />
  }

  function ResetPassword(): ReactElement {
    const location = useLocation()
    const brand = useAuthBrand()
    return (
      <LumiAdminResetPassword
        {...brand}
        token={new URLSearchParams(location.search).get('token')}
        loginHref={LOGIN_ROUTE_PATH}
        forgotHref={context.authProvider?.forgotPassword ? accountPath('forgot-password') : LOGIN_ROUTE_PATH}
      />
    )
  }

  const ACCOUNT_PAGES: Record<AccountRouteName, () => ReactElement> = {
    'register': Register,
    'forgot-password': ForgotPassword,
    'reset-password': ResetPassword,
  }

  return (): RouteObject[] => context.authProvider
    ? [
        { id: LOGIN_ROUTE_NAME, path: LOGIN_ROUTE_PATH, element: <Login /> },
        ...supportedAccountRoutes(context.authProvider).map(name => ({ id: name, path: accountPath(name), Component: ACCOUNT_PAGES[name] })),
      ]
    : []
}
