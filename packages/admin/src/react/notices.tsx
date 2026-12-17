import type { LiveEvent } from '@duxweb/lumi'
import type { ReactElement, ReactNode } from 'react'
import { sessionVersion, useCustomMutation, useDelete, useList, useLumi, useNotify, useSubscription } from '@duxweb/lumi'
import { LumiButton, LumiDialog, LumiPagination, LumiPopover, LumiScrollArea, LumiSwitch, useUiText } from '@duxweb/lumi-ui'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { requestAssistantSession } from './assistant-session.js'
import { useShellChrome } from './components/ShellContext.js'
import { ShellIcon } from './components/ShellIcon.js'
import { LumiPage } from './pages/LumiPage.js'
import { LumiEmptyState, LumiLoadingState } from './pages/state.js'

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

const KIND_ICON: Record<AdminNotice['kind'], string> = { info: 'mail', success: 'circle-check', warning: 'shield', action: 'sparkles' }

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

function useMarkRead(resource: string, showUndo?: (undo: () => void) => void): { pending: boolean, one: (notice: AdminNotice) => void, all: () => void } {
  const lumi = useLumi()
  const notify = useNotify()
  const { t } = useUiText()
  interface Selection { ids: Array<number | string>, unread?: boolean }
  const mutation = useCustomMutation<{ unread: number, changed?: number[] }, Selection>({
    resource,
    build: payload => ({ url: `${resource}/read`, method: 'POST', payload }),
  })
  return {
    pending: mutation.isPending,
    one: (notice: AdminNotice) => {
      if (!notice.read)
        mutation.mutate({ ids: [notice.id] })
    },
    all: () => {
      const version = sessionVersion(lumi)
      mutation.mutate({ ids: [] }, {
        onSuccess: ({ data }) => {
          const ids = data?.changed
          if (!ids?.length || version !== sessionVersion(lumi))
            return
          const undo = (): void => {
            if (version === sessionVersion(lumi))
              mutation.mutate({ ids, unread: true })
          }
          if (showUndo) {
            showUndo(undo)
            return
          }
          notify.open({
            title: t('lumi.notices.done', 'All notices read'),
            duration: 5000,
            actions: [{ label: t('lumi.mutation.undo', 'Undo'), onPress: undo }],
          })
        },
      })
    },
  }
}

function NoticeRow({ notice, onOpen, actions, timestamp }: { notice: AdminNotice, timestamp?: string, onOpen: (notice: AdminNotice) => void, actions?: ReactNode }): ReactElement {
  const text = useNoticeText()
  const body = text.body(notice)
  return (
    <li className="lumi-notice" data-kind={notice.kind} data-unread={notice.read ? undefined : ''}>
      <button type="button" className="lumi-notice__main" onClick={() => onOpen(notice)}>
        <span className="lumi-notice__icon" aria-hidden><ShellIcon name={KIND_ICON[notice.kind] ?? 'bell'} /></span>
        <span className="lumi-notice__copy">
          <span className="lumi-notice__title">{text.title(notice)}</span>
          {body && <span className="lumi-notice__body">{body}</span>}
        </span>
        <time className="lumi-notice__time" dateTime={notice.created_at}>{timestamp ?? text.when(notice.created_at)}</time>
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
  const [detail, setDetail] = useState<AdminNotice>()
  const desktop = useDesktopPreference()
  useDesktopNotices(config.resource, desktop.enabled)
  const list = useList<AdminNotice>({ resource: config.resource, pagination: { page: 1, pageSize: 8 } })
  // Keep undo inside the panel so a floating notification cannot cover the bell.
  const [undo, setUndo] = useState<() => void>()
  const markRead = useMarkRead(config.resource, action => setUndo(() => action))
  useEffect(() => {
    if (!undo)
      return
    const timer = window.setTimeout(setUndo, 5000, undefined)
    return () => window.clearTimeout(timer)
  }, [undo])
  const openLink = useOpenNoticeLink()
  const notices = list.data?.data ?? []
  const unread = Number((list.data?.raw as { meta?: { unread?: number } } | undefined)?.meta?.unread ?? notices.filter(notice => !notice.read).length)
  const label = unread > 0 ? t('lumi.notices.unread', '{count} unread notices', { count: unread }) : t('lumi.notices.title', 'Notices')
  const onOpen = (notice: AdminNotice): void => {
    markRead.one(notice)
    setOpen(false)
    if (notice.link)
      openLink(notice.link)
    else
      setDetail(notice)
  }
  return (
    <>
      <LumiPopover
        open={open}
        onOpenChange={setOpen}
        side="bottom"
        align="end"
        width="lg"
        aria-label={label}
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
            {config.page && (
              <button
                type="button"
                className="lumi-notice-bell__view"
                onClick={() => {
                  setOpen(false)
                  shell.navigation.navigate(config.page!)
                }}
              >
                {t('lumi.notices.viewAll', 'View all')}
                <ShellIcon name="chevron-right" className="size-3.5 rtl:rotate-180" />
              </button>
            )}
          </div>
        )}
      >
        <header className="lumi-notice-bell__head">
          <h3>{t('lumi.notices.title', 'Notices')}</h3>
          {unread > 0 && <span>{unread}</span>}
          {undo
            ? (
                <button
                  type="button"
                  disabled={markRead.pending}
                  onClick={() => {
                    setUndo(undefined)
                    undo()
                  }}
                >
                  {t('lumi.mutation.undo', 'Undo')}
                </button>
              )
            : unread > 0 && (
              <button type="button" disabled={markRead.pending} onClick={markRead.all}>
                <ShellIcon name="tick-double-02" className="size-4" />
                {t('lumi.notices.markAll', 'Mark all read')}
              </button>
            )}
        </header>
        {notices.length
          ? (
              <LumiScrollArea className="lumi-notice-bell__list" maxHeight={360} viewportAs="ul">
                {notices.map(notice => <NoticeRow key={notice.id} notice={notice} onOpen={onOpen} />)}
              </LumiScrollArea>
            )
          : list.isLoading
            ? <LumiLoadingState />
            : <LumiEmptyState compact kind={list.error ? 'error' : 'empty'} title={list.error ? t('lumi.notices.error', 'Could not load notices') : t('lumi.notices.empty', 'No notices')} reason={list.error?.message ?? t('lumi.notices.emptyHint', 'What needs your attention shows up here')} nextStep="" />}
      </LumiPopover>
      {detail && <NoticeDetail detail={detail} close={() => setDetail(undefined)} />}
    </>
  )
}

const PAGE_SIZE = 20

interface InboxDate {
  group: number
  timestamp: string
  full: string
}

function useInboxDates(): { labels: string[], format: (notice: AdminNotice) => InboxDate } {
  const { locale, t } = useUiText()
  const [today, setToday] = useState(() => new Date())
  useEffect(() => {
    const tomorrow = new Date(today)
    tomorrow.setHours(24, 0, 0, 0)
    const timer = setTimeout(() => setToday(new Date()), Math.max(0, tomorrow.getTime() - Date.now()))
    return () => clearTimeout(timer)
  }, [today])
  return useMemo(() => {
    const yesterday = new Date(today)
    yesterday.setDate(today.getDate() - 1)
    const time = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    const date = new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric' })
    const full = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' })
    const labels = [t('lumi.notices.today', 'Today'), t('lumi.notices.yesterday', 'Yesterday'), t('lumi.notices.earlier', 'Earlier')]
    const format = (notice: AdminNotice): InboxDate => {
      const at = new Date(notice.created_at)
      const group = at.toDateString() === today.toDateString() ? 0 : at.toDateString() === yesterday.toDateString() ? 1 : 2
      if (Number.isNaN(at.getTime()))
        return { group, timestamp: '', full: '' }
      return { group, timestamp: (group === 2 ? date : time).format(at), full: full.format(at) }
    }
    return { format, labels }
  }, [today, locale, t])
}

/** The signed-in reader's inbox. A host can supply separate light and dark cover images. */
export function LumiNoticesPage({ resource = 'system/notices', cover, coverDark }: { resource?: string, cover?: string, coverDark?: string }): ReactElement {
  const { t } = useUiText()
  const dates = useInboxDates()
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [page, setPage] = useState(1)
  const [detail, setDetail] = useState<AdminNotice>()
  const list = useList<AdminNotice>({ resource, pagination: { page, pageSize: PAGE_SIZE }, filters: unreadOnly ? [{ field: 'status', operator: 'eq', value: 'unread' }] : [] })
  const markRead = useMarkRead(resource)
  const remove = useDelete({ resource, mutationMode: 'undoable' })
  const total = list.data?.total ?? 0
  const unread = Number((list.data?.raw as { meta?: { unread?: number } } | undefined)?.meta?.unread ?? 0)
  const title = t('lumi.notices.center', 'Notification center')
  const groups = dates.labels.map(label => ({ label, rows: [] as Array<{ notice: AdminNotice, timestamp: string }> }))
  for (const notice of list.data?.data ?? []) {
    const { group, timestamp } = dates.format(notice)
    groups[group]!.rows.push({ notice, timestamp })
  }
  useEffect(() => {
    if (list.data && !list.isPlaceholderData)
      setPage(current => Math.min(current, Math.max(1, Math.ceil(total / PAGE_SIZE))))
  }, [list.data, list.isPlaceholderData, total])
  const filter = (next: boolean): void => {
    setPage(1)
    setUnreadOnly(next)
  }
  const open = (notice: AdminNotice): void => {
    markRead.one(notice)
    setDetail(notice)
  }
  return (
    <LumiPage ariaLabel={title}>
      <div className="lumi-notices-page">
        <header className="lumi-notices-page__cover">
          {cover && <img src={cover} alt="" />}
          {coverDark && <img src={coverDark} alt="" data-dark="" />}
          <h1>{title}</h1>
          <p role="status">{list.data && (unread ? t('lumi.notices.summary', 'You have {count} unread notices', { count: unread }) : t('lumi.notices.done', 'All notices read'))}</p>
        </header>
        <section className="lumi-notices-page__list">
          <div className="lumi-notices-page__filters">
            <button type="button" aria-pressed={!unreadOnly} onClick={() => filter(false)}>{t('lumi.notices.all', 'All')}</button>
            <button type="button" aria-pressed={unreadOnly} onClick={() => filter(true)}>
              {t('lumi.notices.unreadTab', 'Unread')}
              {unread > 0 && <span>{unread}</span>}
            </button>
            <button type="button" disabled={!unread || markRead.pending} onClick={markRead.all}>
              <ShellIcon name="tick-double-02" className="size-4" />
              {t('lumi.notices.markAll', 'Mark all read')}
            </button>
          </div>
          {list.isLoading && <LumiLoadingState />}
          {list.error && <LumiEmptyState kind="error" title={t('lumi.notices.error', 'Could not load notices')} reason={list.error.message} nextStep="" />}
          {!list.isLoading && !list.error && !total && (
            <LumiEmptyState
              kind="empty"
              title={unreadOnly ? t('lumi.notices.noneUnread', 'Nothing unread') : t('lumi.notices.empty', 'No notices')}
              reason={t('lumi.notices.emptyHint', 'What needs your attention shows up here')}
              nextStep=""
              actions={unreadOnly && <LumiButton appearance="ghost" label={t('lumi.notices.viewAll', 'View all')} onClick={() => filter(false)} />}
            />
          )}
          {groups.map(({ label, rows }) => rows.length > 0 && (
            <section key={label}>
              <h2>{label}</h2>
              <ul>
                {rows.map(({ notice, timestamp }) => (
                  <NoticeRow
                    key={notice.id}
                    notice={notice}
                    timestamp={timestamp}
                    onOpen={open}
                    actions={<LumiButton className="lumi-notice__delete" size="sm" appearance="ghost" shape="square" icon="delete-02" label={t('lumi.notices.delete', 'Delete')} onClick={() => remove.mutate({ id: notice.id })} />}
                  />
                ))}
              </ul>
            </section>
          ))}
          {total > PAGE_SIZE && (
            <div className="lumi-notices-page__pager">
              <LumiPagination page={page} pageSize={PAGE_SIZE} total={total} showTotal onPageChange={setPage} ariaLabel={title} />
            </div>
          )}
        </section>
        {detail && <NoticeDetail detail={detail} close={() => setDetail(undefined)} />}
      </div>
    </LumiPage>
  )
}

function NoticeDetail({ detail, close }: { detail: AdminNotice, close: () => void }): ReactElement {
  const { t } = useUiText()
  const dates = useInboxDates()
  const text = useNoticeText()
  const openLink = useOpenNoticeLink()
  return (
    <LumiDialog
      data-testid="notice-detail"
      open
      size="sm"
      title={text.title(detail)}
      description={dates.format(detail).full}
      onOpenChange={next => !next && close()}
      confirmText={detail.link ? t('lumi.notices.open', 'Open related item') : undefined}
      onConfirm={() => {
        close()
        openLink(detail.link)
      }}
    >
      {text.body(detail) && <p className="whitespace-pre-wrap wrap-anywhere">{text.body(detail)}</p>}
    </LumiDialog>
  )
}
