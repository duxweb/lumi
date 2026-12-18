import type { ReactElement, ReactNode } from 'react'
import { ChevronDownIcon, createOutlineIcon, LumiTag, useUiText } from '@duxweb/lumi-ui'
import { SortDescendingIcon } from '@hugeicons/core-free-icons'
import { useId, useState } from 'react'
import { ShellIcon } from '../components/ShellIcon.js'

export interface LumiSearchHit {
  id: string | number
  title: string
  content: string
  /** Bleve excerpt, not the full content. */
  highlight?: string
  answer?: string
  heading?: string
  tags?: readonly string[]
  source?: string
  sourceColor?: string
  /** Localized by the host. */
  position?: string
  score?: number
}

export interface LumiSearchResultsProps {
  items: readonly LumiSearchHit[]
  total?: number
  /** The first one-based rank when the server only knows this page. */
  firstRank?: number
  topScore?: number
  documentCount?: number
  durationMs?: number
}

const SortIcon = createOutlineIcon(SortDescendingIcon, 'SortDescendingIcon')
const ENTITY = /&(amp|lt|gt|quot|apos|nbsp|#\d+|#[xX][\da-fA-F]+);/g
const MARK = /<mark>([^<]*)<\/mark>/g
const entities: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: '\'', nbsp: '\u00A0' }

function decodeText(text: string): string {
  return text.replace(ENTITY, (match, entity: string) => {
    if (!entity.startsWith('#'))
      return entities[entity]!
    const value = entity[1] === 'x' || entity[1] === 'X' ? Number.parseInt(entity.slice(2), 16) : Number(entity.slice(1))
    return value > 0 && value <= 0x10FFFF && (value < 0xD800 || value > 0xDFFF) ? String.fromCodePoint(value) : match
  })
}

// Split before decoding so escaped tags can never become markup.
function snippet({ highlight, content }: LumiSearchHit): ReactNode {
  if (!highlight?.trim())
    return content
  return highlight.split(MARK).map((part, index) =>
    index % 2 ? <mark key={index}>{decodeText(part)}</mark> : decodeText(part),
  )
}

function SearchScore({ score, maximum }: { score: number, maximum: number }): ReactElement {
  const { t } = useUiText()
  const value = score.toFixed(2)
  const active = score > 0 ? Math.max(1, Math.round(score / maximum * 6)) : 0
  return (
    <span className="lumi-search-results__score" role="img" aria-label={t('lumi.searchResults.score', 'Relevance score: {score}', { score: value })}>
      <span className="lumi-search-results__scale" aria-hidden>
        {[1, 2, 3, 4, 5, 6].map(tick => <span key={tick} data-active={tick <= active || undefined} />)}
      </span>
      {value}
    </span>
  )
}

function SearchResult({ item, maximum }: { item: LumiSearchHit, maximum: number }): ReactElement {
  const { t } = useUiText()
  const [expanded, setExpanded] = useState(false)
  const bodyId = useId()
  const control = {
    'aria-controls': bodyId,
    'aria-expanded': expanded,
    'onClick': () => setExpanded(open => !open),
  }
  const { title, content, answer, heading, tags, source, sourceColor, position, score } = item
  return (
    <article className="lumi-search-results__item" aria-label={title}>
      <div className="lumi-search-results__header">
        <button type="button" className="lumi-search-results__title" {...control}>{title}</button>
        {score !== undefined && Number.isFinite(score) && <SearchScore score={score} maximum={maximum} />}
      </div>
      <div id={bodyId} className={expanded ? 'lumi-search-results__full' : 'lumi-search-results__snippet'}>
        {expanded
          ? (
              <>
                <div>{content}</div>
                {answer && (
                  <div>
                    <span className="lumi-search-results__label">{t('lumi.searchResults.answer', 'Answer')}</span>
                    {answer}
                  </div>
                )}
                {heading && (
                  <div>
                    <span className="lumi-search-results__label">{t('lumi.searchResults.heading', 'Section')}</span>
                    {heading}
                  </div>
                )}
                {tags && tags.length > 0 && (
                  <div className="lumi-search-results__tags" role="group" aria-label={t('lumi.article.tags', 'Tags')}>
                    {tags.map((tag, index) => <LumiTag key={index} label={tag} />)}
                  </div>
                )}
              </>
            )
          : snippet(item)}
      </div>
      <div className="lumi-search-results__footer">
        {(source || position) && (
          <div className="lumi-search-results__source">
            {source && (
              <span className="lumi-search-results__book">
                <span style={{ color: sourceColor }}><ShellIcon name="book-open" /></span>
                {source}
              </span>
            )}
            {position && <span>{position}</span>}
          </div>
        )}
        <button type="button" className="lumi-search-results__toggle" {...control}>
          {expanded ? t('lumi.common.collapse', 'Collapse') : t('lumi.common.expand', 'Expand')}
          <ChevronDownIcon aria-hidden />
        </button>
      </div>
    </article>
  )
}

/** Display the server's ordering. The host owns request states and keys each new search. */
export function LumiSearchResults({ items, total = items.length, firstRank, topScore, documentCount, durationMs }: LumiSearchResultsProps): ReactElement | null {
  const { t } = useUiText()
  if (!items.length)
    return null
  const maximum = items.reduce((max, { score }) => score !== undefined && Number.isFinite(score) ? Math.max(max, score) : max, topScore ?? 0)
  return (
    <div className="lumi-search-results">
      <div className="lumi-search-results__summary">
        <div className="lumi-search-results__stats">
          <span>
            {firstRank !== undefined
              ? `${firstRank}–${firstRank + items.length - 1}`
              : total === 1
                ? t('lumi.searchResults.hit', '{count} matching passage', { count: total })
                : t('lumi.searchResults.hits', '{count} matching passages', { count: total })}
          </span>
          {documentCount !== undefined && (
            <span>
              {documentCount === 1
                ? t('lumi.searchResults.document', 'from {count} document', { count: documentCount })
                : t('lumi.searchResults.documents', 'from {count} documents', { count: documentCount })}
            </span>
          )}
          {durationMs !== undefined && <span>{t('lumi.searchResults.duration', '{duration} ms', { duration: durationMs })}</span>}
        </div>
        <span className="lumi-search-results__order">
          <SortIcon aria-hidden />
          {t('lumi.searchResults.order', 'Sorted by relevance')}
        </span>
      </div>
      <div className="lumi-search-results__panel">
        {items.map(item => <SearchResult key={`${typeof item.id}:${item.id}`} item={item} maximum={maximum} />)}
      </div>
    </div>
  )
}
