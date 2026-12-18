import type { ReactElement } from 'react'
import { LumiButton, LumiIcon, LumiInput, LumiNumberInput, LumiSelect, LumiTag, useUiText } from '@duxweb/lumi-ui'
import { useLayoutEffect, useRef } from 'react'
import { SearchIllustration } from './SearchIllustration.js'

export interface LumiSearchBarProps {
  value: string
  onChange: (value: string) => void
  onSearch: (value: string) => void
  /** Pass only before first submission. Keeps the same input mounted when docking. */
  landing?: { title: string, suggestionLabel: string, suggestions: readonly string[] }
  minimumScore?: { label: string, value: number | null, onChange: (score: number | null) => void }
  placeholder?: string
  submitLabel?: string
  loading?: boolean
  disabled?: boolean
  scope?: {
    icon?: string
    label: string
    placeholder: string
    value: string
    options: { value: string, label: string }[]
    onChange: (value: string) => void
  }
  onFilter?: () => void
  filterLabel?: string
  filters?: readonly { key: string, label: string, onRemove: () => void }[]
  onReset?: () => void
  resetLabel?: string
}

/** A controlled, explicit search. Scope and filter changes belong to the host. */
export function LumiSearchBar({ value, onChange, onSearch, landing, minimumScore, placeholder, submitLabel, loading, disabled, scope, onFilter, filterLabel, filters, onReset, resetLabel }: LumiSearchBarProps): ReactElement {
  const { t } = useUiText()
  const search = submitLabel ?? t('lumi.list.search', 'Search')
  const active = Boolean(filters?.length)
  const form = useRef<HTMLFormElement>(null)
  const previous = useRef<DOMRect | null>(null)
  const home = Boolean(landing)

  function rememberPosition(): void {
    previous.current = form.current?.getBoundingClientRect() ?? null
  }

  useLayoutEffect(() => {
    const node = form.current
    const from = previous.current
    previous.current = null
    if (!node?.animate || !from || window.matchMedia('(prefers-reduced-motion: reduce)').matches)
      return
    const to = node.getBoundingClientRect()
    const motion = node.animate([
      { transform: `translate(${from.x - to.x}px, ${from.y - to.y}px)`, width: `${from.width}px` },
      { transform: 'none', width: `${to.width}px` },
    ], { duration: 270, easing: 'cubic-bezier(.18,.75,.3,1)' })
    return () => motion.cancel()
  }, [home])

  function submit(text: string): void {
    if (disabled || loading)
      return
    if (!text.trim()) {
      form.current?.querySelector<HTMLInputElement>('.lumi-search-bar__query input')?.focus()
      return
    }
    if (home)
      rememberPosition()
    onSearch(text.trim())
  }

  function change(text: string): void {
    if (!home && !text.trim())
      rememberPosition()
    onChange(text)
  }

  return (
    <div className="lumi-search-bar" data-landing={home || undefined}>
      {landing && (
        <div className="lumi-search-bar__intro">
          <SearchIllustration />
          <h1>{landing.title}</h1>
        </div>
      )}
      <form
        ref={form}
        role="search"
        aria-label={search}
        className="lumi-search-bar__form"
        onSubmit={(event) => {
          event.preventDefault()
          submit(value)
        }}
      >
        <div className="lumi-search-bar__field">
          {scope && (
            <div className="lumi-search-bar__scope">
              {scope.icon && <span aria-hidden className="lumi-search-bar__scope-icon"><LumiIcon name={scope.icon} size={18} /></span>}
              <LumiSelect
                size="lg"
                ariaLabel={scope.label}
                placeholder={scope.placeholder}
                value={scope.value || null}
                options={scope.options}
                disabled={disabled}
                clearable
                filterable
                onChange={next => scope.onChange(String(next ?? ''))}
              />
            </div>
          )}
          {minimumScore && (
            <div className="lumi-search-bar__score">
              <span>{minimumScore.label}</span>
              <LumiNumberInput
                ariaLabel={minimumScore.label}
                value={minimumScore.value}
                onChange={minimumScore.onChange}
                min={0}
                max={100}
                step={0.1}
                disabled={disabled}
              />
            </div>
          )}
          <div
            className="lumi-search-bar__query"
            onKeyDown={(event) => {
              if (event.key === 'Escape' && !event.nativeEvent.isComposing && value) {
                event.preventDefault()
                change('')
              }
            }}
          >
            <LumiInput
              size="lg"
              value={value}
              ariaLabel={placeholder ?? search}
              placeholder={placeholder ?? search}
              prefix={home ? undefined : <LumiIcon name="search" size={18} />}
              clearable
              disabled={disabled}
              onChange={next => change(String(next ?? ''))}
            />
          </div>
        </div>
        {onFilter && (
          <LumiButton
            type="button"
            size="lg"
            icon="sliders-horizontal"
            label={filterLabel ?? t('lumi.filter.filters', 'Filters')}
            appearance="outline"
            disabled={disabled}
            className={active ? 'lumi-search-bar__active' : undefined}
            onClick={onFilter}
          />
        )}
        <LumiButton type="submit" size="lg" appearance="solid" icon="search" label={search} loading={loading} disabled={disabled || (!home && !value.trim())} />
      </form>
      {landing && landing.suggestions.length > 0 && (
        <div className="lumi-search-bar__suggestions">
          <span>{landing.suggestionLabel}</span>
          {landing.suggestions.map(text => (
            <LumiButton
              key={text}
              type="button"
              appearance="soft"
              shape="pill"
              label={text}
              disabled={disabled || loading}
              onClick={() => {
                onChange(text)
                submit(text)
              }}
            />
          ))}
        </div>
      )}
      {active && (
        <div className="lumi-search-bar__chips">
          {filters?.map(item => <LumiTag key={item.key} label={item.label} closable onClose={item.onRemove} />)}
          {onReset && <LumiButton type="button" appearance="outline" label={resetLabel ?? t('lumi.filter.reset', 'Reset')} onClick={onReset} />}
        </div>
      )}
    </div>
  )
}
