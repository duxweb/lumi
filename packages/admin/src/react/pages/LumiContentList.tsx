import type { ComponentProps, ReactElement, ReactNode } from 'react'
import type { CollectionAction } from './CollectionControls.js'
import type { LumiListPagePager } from './LumiListPage.js'
import type { LumiRecoverablePageState } from './state.js'
import { LumiBadge, LumiButton, LumiIcon, LumiInput, LumiPagination, useUiText } from '@duxweb/lumi-ui'
import { useEffect, useRef, useState } from 'react'
import { CollectionMenu, CollectionStatus } from './CollectionControls.js'
import { gridPageSizes } from './LumiDataGrid.js'
import { LumiEmptyState, LumiLoadingState } from './state.js'

type ContentRow = Record<string, unknown>

export interface LumiContentListProps<Row extends ContentRow = ContentRow> {
  rows: readonly Row[]
  rowKey?: string
  titleField: string
  descriptionField?: string
  metaField?: string
  timeField?: string
  iconField?: string
  /** Omit for a local list. Pass the pager here instead of to the surrounding ListPage. */
  pager?: LumiListPagePager
  state?: LumiRecoverablePageState
  activeRow?: Row
  onActiveRowChange?: (row: Row | undefined) => void
  onRowClick?: (row: Row) => void
  search?: { value: string, placeholder: string, onChange: (value: string) => void }
  getStatus?: (row: Row) => { label: string, tone?: ComponentProps<typeof LumiBadge>['tone'] }
  getAvailability?: (row: Row) => { label: string, active: boolean }
  sourceField?: string
  sizeField?: string
  getActions?: (row: Row) => CollectionAction[]
  /** Only the article body; the title, metadata and menu belong to the reader. */
  renderBody?: (row: Row, index: number) => ReactNode
}

function text(row: ContentRow, field?: string): string {
  const value = field ? row[field] : undefined
  return typeof value === 'string' || typeof value === 'number' ? String(value) : ''
}

/** A single page of summaries and a reading pane. Only a page boundary asks the host for data. */
export function LumiContentList<Row extends ContentRow>(props: LumiContentListProps<Row>): ReactElement {
  const { rows, rowKey = 'id', titleField, descriptionField, metaField, timeField, iconField, pager, state, activeRow, onActiveRowChange, onRowClick } = props
  const { search, getStatus, getAvailability, sourceField, sizeField, getActions, renderBody } = props
  const controlled = 'activeRow' in props
  const { t } = useUiText()
  const { page = 1, pageSize = rows.length, total = rows.length, loading, disabled } = pager ?? {}
  const [reading, setReading] = useState(false)
  const [localRow, setLocalRow] = useState<Row>()
  const [lastOnPage, setLastOnPage] = useState<number>()
  const list = useRef<HTMLDivElement>(null)
  const detail = useRef<HTMLElement>(null)
  const current = controlled ? activeRow : localRow
  const index = lastOnPage === page
    ? rows.length - 1
    : Math.max(0, rows.findIndex(item => item === current || (current?.[rowKey] != null && item[rowKey] === current[rowKey])))
  const selected = loading || state ? undefined : rows[index]
  const title = selected ? text(selected, titleField).trim() || '—' : ''
  const status = selected && getStatus?.(selected)
  const availability = selected && getAvailability?.(selected)
  const source = selected && text(selected, sourceField).trim()
  const size = selected && text(selected, sizeField).trim()
  const hasStatus = Boolean(status?.label.trim() || availability?.label.trim())
  const position = (page - 1) * pageSize + index + 1
  const busy = Boolean(loading || disabled)
  const hasNext = index + 1 < rows.length || page * pageSize < total

  // Never resolve a boundary against placeholder rows. When going backwards,
  // use the actual last row, not an assumed full page.
  useEffect(() => {
    if (loading)
      return
    if (lastOnPage === page && !state)
      setLastOnPage(undefined)
    if (selected !== current) {
      if (!controlled)
        setLocalRow(selected)
      onActiveRowChange?.(selected)
    }
  }, [selected, current, loading, lastOnPage, page, state, controlled, onActiveRowChange])

  const identity = selected?.[rowKey] ?? index
  useEffect(() => {
    const item = list.current?.querySelector<HTMLElement>('[aria-current="true"]')
    if (detail.current)
      detail.current.scrollTop = 0
    if (!item || !list.current)
      return
    const { offsetTop, offsetHeight } = item
    const { scrollTop, clientHeight } = list.current
    if (offsetTop < scrollTop || offsetTop + offsetHeight > scrollTop + clientHeight)
      list.current.scrollTop = Math.max(0, offsetTop - (clientHeight - offsetHeight) / 2)
  }, [identity, page, reading])

  function choose(item: Row): void {
    if (!controlled)
      setLocalRow(item)
    if (item !== current)
      onActiveRowChange?.(item)
    setReading(true)
  }

  function step(delta: -1 | 1): void {
    const item = rows[index + delta]
    if (item) {
      choose(item)
      return
    }
    setReading(true)
    setLastOnPage(delta < 0 ? page - 1 : undefined)
    pager?.onPageChange(page + delta)
  }

  return (
    <div className="lumi-content-list" data-reading={reading && selected ? '' : undefined} aria-busy={busy}>
      <div className="lumi-content-list__panes">
        {search && (
          <div className="lumi-content-list__search">
            <div className="lumi-list-page__search">
              <LumiIcon name="search" aria-hidden />
              <LumiInput
                type="search"
                clearable
                value={search.value}
                placeholder={search.placeholder}
                ariaLabel={search.placeholder}
                onChange={(value) => {
                  setLastOnPage(undefined)
                  setReading(false)
                  search.onChange(String(value ?? ''))
                }}
              />
            </div>
          </div>
        )}
        {selected
          ? (
              <>
                <div ref={list} className="lumi-content-list__list">
                  {rows.map((item, i) => {
                    const icon = text(item, iconField)
                    const description = text(item, descriptionField)
                    const meta = text(item, metaField)
                    const time = text(item, timeField)
                    return (
                      <button
                        type="button"
                        className="lumi-content-list__item"
                        key={String(item[rowKey] ?? i)}
                        aria-current={i === index || undefined}
                        disabled={busy}
                        onClick={() => {
                          choose(item)
                          onRowClick?.(item)
                          requestAnimationFrame(() => detail.current?.focus({ preventScroll: true }))
                        }}
                      >
                        <span className="lumi-content-list__title">
                          {icon && <LumiIcon name={icon} aria-hidden />}
                          <span>{text(item, titleField) || '—'}</span>
                        </span>
                        {description && <span className="lumi-content-list__description">{description}</span>}
                        {(meta || time) && (
                          <span className="lumi-content-list__meta">
                            <span>{meta}</span>
                            <span>{time}</span>
                          </span>
                        )}
                      </button>
                    )
                  })}
                </div>
                <article ref={detail} className="lumi-content-list__detail" tabIndex={-1} aria-label={title}>
                  <div className="lumi-content-list__back">
                    <LumiButton
                      appearance="outline"
                      icon="chevron-left"
                      label={t('lumi.list.backToList', 'Back to list')}
                      onClick={() => {
                        setReading(false)
                        requestAnimationFrame(() => list.current?.querySelector<HTMLElement>('[aria-current="true"]')?.focus())
                      }}
                    />
                  </div>
                  <div key={String(identity)} className="lumi-content-list__reader">
                    <header className="lumi-content-list__header">
                      <div className="lumi-content-list__headline">
                        <h2>{title}</h2>
                        <CollectionMenu actions={getActions?.(selected)} title={title} />
                      </div>
                      {(hasStatus || source || size) && (
                        <div className="lumi-content-list__metadata">
                          {status?.label.trim() && <LumiBadge label={status.label} tone={status.tone} />}
                          {availability?.label.trim() && <CollectionStatus label={availability.label} active={availability.active} />}
                          {hasStatus && (source || size) && <span className="lumi-content-list__divider" aria-hidden />}
                          {source && <span className="lumi-content-list__source" title={source}>{source}</span>}
                          {size && <span className="lumi-content-list__size" title={size}>{size}</span>}
                        </div>
                      )}
                    </header>
                    <div className="lumi-content-list__body">
                      {renderBody ? renderBody(selected, index) : text(selected, descriptionField)}
                    </div>
                  </div>
                </article>
              </>
            )
          : (
              <div className="lumi-content-list__state">
                {loading
                  ? <LumiLoadingState />
                  : (
                      <LumiEmptyState
                        compact
                        kind="empty"
                        title={t('lumi.list.noResults', 'No results')}
                        reason={t('lumi.list.noRecords', 'No matching records')}
                        nextStep={t('lumi.list.adjustFilters', 'Adjust the filters and try again')}
                        {...state}
                      />
                    )}
              </div>
            )}
      </div>
      {(pager || (selected && rows.length > 1)) && (
        <div className="lumi-content-list__footer">
          {pager && (
            <div className="lumi-content-list__pagination">
              <LumiPagination
                page={page}
                pageSize={pageSize}
                total={total}
                disabled={busy}
                ariaLabel={t('lumi.list.pagination', 'Results pagination')}
                pageSizeOptions={gridPageSizes(pageSize, pager.pageSizeOptions, pager.onPageSizeChange)}
                onPageChange={(next) => {
                  setLastOnPage(undefined)
                  pager.onPageChange(next)
                }}
                onPageSizeChange={pager.onPageSizeChange}
              />
            </div>
          )}
          {selected && (
            <div className="lumi-content-list__steps">
              <LumiButton appearance="outline" icon="chevron-left" label={t('lumi.list.previousItem', 'Previous item')} disabled={busy || position <= 1} onClick={() => step(-1)} />
              <span aria-live="polite">{`${position} / ${total}`}</span>
              <LumiButton appearance="outline" icon="chevron-right" iconPosition="right" label={t('lumi.list.nextItem', 'Next item')} disabled={busy || !hasNext} onClick={() => step(1)} />
            </div>
          )}
        </div>
      )}
    </div>
  )
}
