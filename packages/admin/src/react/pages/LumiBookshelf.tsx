import type { CSSProperties, Key, ReactElement } from 'react'
import type { CollectionAction } from './CollectionControls.js'
import type { LumiCardListProps } from './LumiCardList.js'
import { LumiIcon } from '@duxweb/lumi-ui'
import { CollectionMenu, CollectionStatus } from './CollectionControls.js'
import { LumiCardList } from './LumiCardList.js'

export interface LumiBookshelfProps<T> extends Omit<LumiCardListProps<T>, 'layout' | 'renderItem'> {
  /** Full name used by assistive technology, tooltips and the menu. */
  getTitle: (item: T) => string
  /** Printed name when the series is already included in the imprint. */
  getCoverTitle?: (item: T) => string
  /** Short series or collection name printed above the title. */
  getImprint?: (item: T) => string
  /** Optional six-digit hex accent. Other values fall back to the brand. */
  getAccent?: (item: T) => string | undefined
  getIcon?: (item: T) => string
  getCountLabel: (item: T) => string
  getStatus: (item: T) => { label: string, active: boolean }
  getActions?: (item: T) => CollectionAction[]
  /** Omit for a non-interactive shelf. */
  onOpen?: (item: T) => void
}

const hexAccent = /^#[0-9a-f]{6}$/i

// Keep the same jacket when filtering or reordering a collection.
function jacketFor(key: Key): number {
  let hash = 0
  for (const char of String(key))
    hash = (hash * 31 + char.charCodeAt(0)) | 0
  return hash & 3
}

function JacketArt({ variant }: { variant: number }): ReactElement {
  const ink = 'var(--lumi-book-ink)'
  const foil = 'var(--lumi-book-foil)'
  const paper = 'var(--lumi-book-paper)'
  const lines = Array.from({ length: 8 }, (_, i) => i)
  return (
    <svg className="lumi-bookshelf__art" viewBox="0 0 152 96" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      {variant === 0 && (
        <>
          <circle cx="99" cy="40" r="30" fill={foil} />
          <path fill={ink} d="M0 6Q52 10 80 61Q106 23 152 24V96H0Z" />
          {lines.map(i => <path key={i} fill="none" stroke={paper} d={`M0 ${13 + i * 10}Q52 ${17 + i * 9} 80 ${68 + i * 4}Q106 ${30 + i * 8} 152 ${31 + i * 9}`} />)}
        </>
      )}
      {variant === 1 && (
        <>
          <path fill={ink} d="M0 96V88a84 84 0 0 1 168 0v8Z" />
          {lines.map(i => <path key={i} fill="none" stroke={paper} d={`M${7 + i * 7} 96V88a${77 - i * 7} ${77 - i * 7} 0 0 1 ${154 - i * 14} 0v8`} />)}
          <path fill={foil} d="M63 96V88a21 21 0 0 1 42 0v8Z" />
        </>
      )}
      {variant === 2 && (
        <>
          <path fill={ink} d="M0 96V58L56 25V96ZM56 96V64L152 8V96Z" />
          <path fill={foil} d="M56 25L104 53V96H56Z" />
          {lines.map(i => <path key={i} fill="none" stroke={paper} d={`M${106 + i * 6} 96v${-53 - i * 3.5}`} />)}
        </>
      )}
      {variant === 3 && (
        <>
          <circle cx="44" cy="42" r="27" fill={foil} />
          {lines.map(i => <path key={i} fill="none" stroke={ink} strokeWidth="3" d={`M0 ${36 + i * 8}C65 ${142 - i * 4} 97 ${-28 + i * 8} 152 ${25 + i * 10}`} />)}
        </>
      )}
    </svg>
  )
}

/** A presentational collection. The host owns navigation, permissions and actions. */
export function LumiBookshelf<T>({
  getTitle,
  getCoverTitle,
  getImprint,
  getAccent,
  getIcon,
  getCountLabel,
  getStatus,
  getActions,
  onOpen,
  minItemWidth = 198,
  ...list
}: LumiBookshelfProps<T>): ReactElement {
  return (
    <LumiCardList
      {...list}
      minItemWidth={minItemWidth}
      renderItem={(item) => {
        const title = getTitle(item)
        const imprint = getImprint?.(item)
        const accent = getAccent?.(item)
        const icon = getIcon?.(item)
        const status = getStatus(item)
        const count = getCountLabel(item)
        const variant = jacketFor(list.getKey(item))
        const style = accent && hexAccent.test(accent) ? { '--lumi-book-accent': accent } as CSSProperties : undefined
        const cover = (
          <span className="lumi-bookshelf__cover" data-jacket={variant} style={style} title={title}>
            <span className="lumi-bookshelf__print">
              {(imprint || icon) && (
                <span className="lumi-bookshelf__imprint">
                  {icon && <span aria-hidden="true"><LumiIcon name={icon} size={16} /></span>}
                  {imprint && <span>{imprint}</span>}
                </span>
              )}
              <span className="lumi-bookshelf__title">{getCoverTitle?.(item) || title}</span>
            </span>
            <JacketArt variant={variant} />
          </span>
        )
        return (
          <article className="lumi-bookshelf" aria-label={title}>
            {onOpen
              ? <button type="button" className="lumi-bookshelf__open" aria-label={title} onClick={() => onOpen(item)}>{cover}</button>
              : cover}
            <footer className="lumi-bookshelf__footer">
              <span className="lumi-bookshelf__count" title={count}>{count}</span>
              <CollectionStatus label={status.label} active={status.active} />
              <CollectionMenu inline actions={getActions?.(item)} title={title} />
            </footer>
          </article>
        )
      }}
    />
  )
}
