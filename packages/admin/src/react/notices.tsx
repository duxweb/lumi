import type { LiveEvent } from '@duxweb/lumi'
import type { ReactElement, ReactNode } from 'react'
import { useCustomMutation, useList, useSubscription } from '@duxweb/lumi'
import { LumiButton, LumiPagination, LumiPopover, LumiScrollArea, LumiSwitch, LumiTabs, useUiText } from '@duxweb/lumi-ui'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { requestAssistantSession } from './assistant-session.js'
import { useShellChrome } from './components/ShellContext.js'
import { ShellIcon } from './components/ShellIcon.js'
import { LumiPage, LumiPageHeader } from './pages/LumiPage.js'
import { LumiEmptyState } from './pages/state.js'

/** The manifest's `app.notices`: the reader's notices resource and the page listing them all. */
export interface AdminNoticesConfig {
  resource: string
  page?: string
}

/** One notice as the backend sends it. */
export interface AdminNotice {
  id: number | string
  module?: string
  kind: 'info' | 'success' | 'warning' | 'action'
  title: string
  title_key?: string
  body?: string
  body_key?: string
  params?: Record<string, string>
  link?: string
  read: boolean
  created_at: string
}

/** A notice change on the notices' resource channel, with the unread count. */
interface NoticePayload {
  notice?: AdminNotice
  ids?: Array<number | string>
  unread?: number
}

const KIND_ICON: Record<AdminNotice['kind'], string> = { info: 'info', success: 'check-circle', warning: 'alert', action: 'bell' }

/** Kinds that may reach the desktop while the admin is in another tab: they ask for something. */
const DESKTOP_KINDS = new Set<AdminNotice['kind']>(['action', 'warning'])
const DESKTOP_KEY = 'lumi:notices:desktop'

/** A notice's link: an admin path, or `assistant:<conversation>` to open that conversation in the assistant panel. */
export function useOpenNoticeLink(): (link: string | undefined) => void {
  const shell = useShellChrome()
  return useCallback((link) => {
    if (!link)
      return
    if (link.startsWith('assistant:')) {
      requestAssistantSession(link.slice('assistant:'.length))
      return
    }
    shell.navigation.navigate(link)
  }, [shell])
}

function useNoticeText(): { title: (notice: AdminNotice) => string, body: (notice: AdminNotice) => string, when: (date: string) => string } {
  const { t, locale } = useUiText()
  return useMemo(() => {
    const relative = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' })
    const steps: Array<[Intl.RelativeTimeFormatUnit, number]> = [['second', 60], ['minute', 60], ['hour', 24], ['day', 7], ['week', 4.35], ['month', 12], ['year', Number.POSITIVE_INFINITY]]
    return {
      title: notice => notice.title_key ? t(notice.title_key, notice.title, notice.params) : notice.title,
      body: notice => notice.body_key ? t(notice.body_key, notice.body ?? '', notice.params) : notice.body ?? '',
      when: (date) => {
        const parsed = new Date(date)
        if (Number.isNaN(parsed.getTime()))
          return ''
        let value = (parsed.getTime() - Date.now()) / 1000
        for (const [unit, size] of steps) {
          if (Math.abs(value) < size)
            return relative.format(Math.round(value), unit)
          value /= size
        }
        return ''
      },
    }
  }, [t, locale])
}

function readLocalStorage(key: string): string | null {
  try {
    return localStorage.getItem(key)
  }
  catch {
    return null
  }
}

function writeLocalStorage(key: string, value: string): void {
  try {
    localStorage.setItem(key, value)
  }
  catch {
    // Ignore storage errors when localStorage is unavailable or full.
  }
}

/** Whether the reader turned on desktop notices in this browser, and switches it. */
function useDesktopPreference(): { supported: boolean, enabled: boolean, toggle: (next: boolean) => void } {
  const supported = typeof window !== 'undefined' && 'Notification' in window
  const [enabled, setEnabled] = useState(() => supported && Notification.permission === 'granted' && readLocalStorage(DESKTOP_KEY) === 'on')
  const toggle = useCallback((next: boolean) => {
    if (!supported)
      return
    if (!next) {
      writeLocalStorage(DESKTOP_KEY, 'off')
      setEnabled(false)
      return
    }
    // The browser asks only now, from the reader's own click, never on load.
    void Notification.requestPermission().then((permission) => {
      const granted = permission === 'granted'
      writeLocalStorage(DESKTOP_KEY, granted ? 'on' : 'off')
      setEnabled(granted)
    })
  }, [supported])
  return { supported, enabled, toggle }
}

/**
 * Shows a new notice on the desktop while this tab is in the background, for
 * notices that ask for something. A visible tab has the bell already.
 */
function useDesktopNotices(resource: string, enabled: boolean): void {
  const text = useNoticeText()
  const open = useOpenNoticeLink()
  useSubscription({
    channel: `resources/${resource}`,
    types: ['created'],
    enabled,
    onLiveEvent: (event: LiveEvent) => {
      const notice = (event.payload as NoticePayload | undefined)?.notice
      if (!notice || !DESKTOP_KINDS.has(notice.kind) || document.visibilityState === 'visible' || Notification.permission !== 'granted')
        return
      const shown = new Notification(text.title(notice), { body: text.body(notice), tag: `lumi-notice-${notice.id}` })
      shown.onclick = () => {
        window.focus()
        open(notice.link)
        shown.close()
      }
    },
  })
}

function useMarkRead(resource: string): (ids?: Array<number | string>) => void {
  const mutation = useCustomMutation<{ unread: number }, { ids?: Array<number | string> }>({
    resource,
    build: variables => ({ url: `${resource}/read`, method: 'POST', payload: { ids: variables.ids ?? [] } }),
  })
  return useCallback((ids) => {
    mutation.mutate({ ...(ids ? { ids } : {}) })
  }, [mutation])
}

function NoticeRow({ notice, onOpen, actions }: { notice: AdminNotice, onOpen: (notice: AdminNotice) => void, actions?: ReactNode }): ReactElement {
  const text = useNoticeText()
  const body = text.body(notice)
  return (
    <li className="lumi-notice" data-kind={notice.kind} data-unread={notice.read ? undefined : ''}>
      <button type="button" className="lumi-notice__main" onClick={() => onOpen(notice)}>
        <span className="lumi-notice__icon" aria-hidden><ShellIcon name={KIND_ICON[notice.kind] ?? 'bell'} /></span>
        <span className="lumi-notice__copy">
          <span className="lumi-notice__title">{text.title(notice)}</span>
          {body && <span className="lumi-notice__body">{body}</span>}
          <time className="lumi-notice__time" dateTime={notice.created_at}>{text.when(notice.created_at)}</time>
        </span>
      </button>
      {actions}
    </li>
  )
}

/**
 * The header's bell: the unread count, and a panel of the latest notices that
 * opens a notice's link and marks it read. It refetches when the backend
 * pushes a change on the notices' channel, and may show notices that ask for
 * something on the desktop while the tab is in the background.
 */
export function LumiNoticeBell({ config }: { config: AdminNoticesConfig }): ReactElement {
  const { t } = useUiText()
  const shell = useShellChrome()
  const [open, setOpen] = useState(false)
  const desktop = useDesktopPreference()
  useDesktopNotices(config.resource, desktop.enabled)
  const list = useList<AdminNotice>({ resource: config.resource, pagination: { page: 1, pageSize: 8 } })
  const markRead = useMarkRead(config.resource)
  const openLink = useOpenNoticeLink()
  const notices = list.data?.data ?? []
  const unread = Number((list.data?.raw as { meta?: { unread?: number } } | undefined)?.meta?.unread ?? notices.filter(notice => !notice.read).length)
  const label = unread > 0 ? t('lumi.notices.unread', '{count} unread notices', { count: unread }) : t('lumi.notices.title', 'Notices')
  const onOpen = (notice: AdminNotice): void => {
    if (!notice.read)
      markRead([notice.id])
    setOpen(false)
    openLink(notice.link)
  }
  return (
    <LumiPopover
      open={open}
      onOpenChange={setOpen}
      side="bottom"
      align="end"
      width="lg"
      title={t('lumi.notices.title', 'Notices')}
      aria-label={label}
      className="lumi-notice-bell__panel"
      trigger={(
        <button type="button" className="lumi-shell-icon-button lumi-notice-bell relative inline-grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label={label} title={label} data-testid="admin-header-notices">
          <ShellIcon name="bell" className="size-4" />
          {unread > 0 && <span className="lumi-notice-bell__count" aria-hidden>{unread > 99 ? '99+' : unread}</span>}
        </button>
      )}
      footer={(
        <div className="lumi-notice-bell__foot">
          {desktop.supported && (
            <label className="lumi-notice-bell__desktop">
              <LumiSwitch size="sm" value={desktop.enabled} onChange={next => desktop.toggle(Boolean(next))} ariaLabel={t('lumi.notices.desktop', 'Desktop notices')} />
              <span>{t('lumi.notices.desktop', 'Desktop notices')}</span>
            </label>
          )}
          <span className="lumi-notice-bell__links">
            {unread > 0 && <LumiButton size="sm" appearance="ghost" label={t('lumi.notices.readAll', 'Mark all read')} onClick={() => markRead()} />}
            {config.page && (
              <LumiButton
                size="sm"
                appearance="ghost"
                label={t('lumi.notices.viewAll', 'View all')}
                onClick={() => {
                  setOpen(false)
                  shell.navigation.navigate(config.page!)
                }}
              />
            )}
          </span>
        </div>
      )}
    >
      {notices.length
        ? (
            <LumiScrollArea className="lumi-notice-bell__list" maxHeight={360} viewportAs="ul">
              {notices.map(notice => <NoticeRow key={notice.id} notice={notice} onOpen={onOpen} />)}
            </LumiScrollArea>
          )
        : <LumiEmptyState kind="empty" title={t('lumi.notices.empty', 'No notices')} reason={t('lumi.notices.emptyHint', 'What needs your attention shows up here')} nextStep="" />}
    </LumiPopover>
  )
}

/** Every notice of the signed-in administrator, newest first, all or unread only. */
export function LumiNoticesPage({ resource = 'system/notices' }: { resource?: string }): ReactElement {
  const { t } = useUiText()
  const [view, setView] = useState('all')
  const [page, setPage] = useState(1)
  useEffect(() => setPage(1), [view])
  const list = useList<AdminNotice>({ resource, pagination: { page, pageSize: 20 }, filters: view === 'unread' ? [{ field: 'status', operator: 'eq', value: 'unread' }] : [] })
  const markRead = useMarkRead(resource)
  const remove = useCustomMutation<unknown, { id: number | string }>({ resource, build: variables => ({ url: `${resource}/${variables.id}`, method: 'DELETE' }) })
  const openLink = useOpenNoticeLink()
  const notices = list.data?.data ?? []
  const total = list.data?.total ?? 0
  const unread = Number((list.data?.raw as { meta?: { unread?: number } } | undefined)?.meta?.unread ?? 0)
  return (
    <LumiPage className="lumi-notices-page">
      <LumiPageHeader
        title={t('lumi.notices.title', 'Notices')}
        actions={unread > 0 ? <LumiButton appearance="outline" icon="check" label={t('lumi.notices.readAll', 'Mark all read')} onClick={() => markRead()} /> : undefined}
      />
      <LumiTabs
        value={view}
        onChange={next => setView(String(next))}
        items={[
          { value: 'all', label: t('lumi.notices.all', 'All') },
          { value: 'unread', label: unread > 0 ? `${t('lumi.notices.unreadTab', 'Unread')} ${unread}` : t('lumi.notices.unreadTab', 'Unread') },
        ]}
      />
      <section className="lumi-notices-page__list">
        {notices.length
          ? (
              <ul>
                {notices.map(notice => (
                  <NoticeRow
                    key={notice.id}
                    notice={notice}
                    onOpen={(item) => {
                      if (!item.read)
                        markRead([item.id])
                      openLink(item.link)
                    }}
                    actions={(
                      <span className="lumi-notice__actions">
                        {!notice.read && <LumiButton size="sm" appearance="ghost" shape="square" icon="check" label={t('lumi.notices.markRead', 'Mark read')} onClick={() => markRead([notice.id])} />}
                        <LumiButton size="sm" appearance="ghost" shape="square" icon="delete-02" label={t('lumi.notices.delete', 'Delete')} onClick={() => remove.mutate({ id: notice.id })} />
                      </span>
                    )}
                  />
                ))}
              </ul>
            )
          : list.isLoading
            ? null
            : <LumiEmptyState kind="empty" title={view === 'unread' ? t('lumi.notices.noneUnread', 'Nothing unread') : t('lumi.notices.empty', 'No notices')} reason={t('lumi.notices.emptyHint', 'What needs your attention shows up here')} nextStep="" />}
        {total > 20 && (
          <div className="lumi-notices-page__pager">
            <LumiPagination page={page} pageSize={20} total={total} showTotal onPageChange={setPage} ariaLabel={t('lumi.notices.title', 'Notices')} />
          </div>
        )}
      </section>
    </LumiPage>
  )
}
