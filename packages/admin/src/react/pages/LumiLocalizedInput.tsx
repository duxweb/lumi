import type { ReactElement } from 'react'
import { useLocale } from '@duxweb/lumi'
import { LumiInput, LumiPopover, useUiText } from '@duxweb/lumi-ui'
import { useId } from 'react'
import { useShellLocales } from '../components/ShellContext.js'

/** A record's translated fields by locale, e.g. `{ "zh-CN": { "title": "仪表盘" } }`. */
export type LumiTranslations = Record<string, Record<string, unknown>>

export interface LumiLocalizedInputLocale {
  value: string
  label: string
}

export interface LumiLocalizedInputProps {
  /** The record's translations. Other fields and locales in it are kept as they are. */
  value?: LumiTranslations | null
  /** The translated field this input edits, e.g. `title`. */
  field: string
  onChange?: (value: LumiTranslations) => void
  /** Languages offered; defaults to the languages of the admin. */
  locales?: readonly LumiLocalizedInputLocale[]
  /** The language edited in place; defaults to the interface language. */
  locale?: string
  /** What each language shows while it is empty, e.g. an inherited default. */
  placeholders?: Record<string, string | undefined>
  placeholder?: string
  disabled?: boolean
  invalid?: boolean
  ariaLabel?: string
  className?: string
}

const text = (value: unknown): string => typeof value === 'string' ? value : ''

/**
 * One text in several languages, without a field per language: the interface
 * language is edited in place and the others in a panel behind a button that
 * counts how many are filled in. The form stays the same height however many
 * languages the admin has.
 *
 * It reads and writes `{ locale: { field: text } }`, the shape of a record's
 * `translations`, so several localized inputs can share one object. Clearing
 * a language removes its entry for this field.
 */
export function LumiLocalizedInput(props: LumiLocalizedInputProps): ReactElement {
  const { value, field, onChange, placeholders, placeholder, disabled, invalid, ariaLabel, className } = props
  const { t } = useUiText()
  const current = useLocale()
  const shellLocales = useShellLocales()
  const titleId = useId()
  const offered = props.locales?.length ? props.locales : shellLocales
  const active = props.locale ?? (offered.some(item => item.value === current) ? current : offered[0]?.value ?? current)
  // The language edited in place leads; the rest keep the admin's order.
  const locales = offered.length ? offered : [{ value: active, label: active }]
  const others = locales.filter(item => item.value !== active)
  const translations = value ?? {}
  const read = (locale: string): string => text(translations[locale]?.[field])
  const filled = locales.filter(item => read(item.value).trim() !== '').length
  const write = (locale: string, next: string): void => {
    const { [field]: _removed, ...rest } = translations[locale] ?? {}
    const row = next === '' ? rest : { ...rest, [field]: next }
    const { [locale]: _row, ...remaining } = translations
    onChange?.(Object.keys(row).length ? { ...remaining, [locale]: row } : remaining)
  }
  // An empty language shows what readers see instead: the first language that
  // has the text, as lists fall back to it. The in-place language leads.
  const fallback = [active, ...others.map(item => item.value)].map(read).find(entry => entry.trim() !== '')
  const name = (locale: string): string => locales.find(item => item.value === locale)?.label ?? locale
  const input = (locale: string, label: string): ReactElement => (
    <LumiInput
      value={read(locale)}
      placeholder={placeholders?.[locale] || fallback || placeholder}
      disabled={disabled}
      invalid={invalid && locale === active}
      clearable
      ariaLabel={label}
      onChange={next => write(locale, text(next))}
    />
  )
  return (
    <div className={['lumi-localized-input', className].filter(Boolean).join(' ')} data-slot="localized-input">
      <div className="lumi-localized-input__main">
        {input(active, ariaLabel ? `${ariaLabel} (${name(active)})` : name(active))}
      </div>
      {others.length > 0 && (
        <LumiPopover
          label={`${filled}/${locales.length}`}
          icon="translate"
          appearance="outline"
          align="end"
          width="md"
          aria-label={t('lumi.localized.translations', 'Translations, {filled} of {total} languages filled in', { filled, total: locales.length })}
        >
          <p id={titleId} className="lumi-localized-input__title">{t('lumi.localized.other', 'Other languages')}</p>
          <div className="lumi-localized-input__list" role="group" aria-labelledby={titleId}>
            {others.map(item => (
              <label key={item.value} className="lumi-localized-input__row">
                <span>{item.label}</span>
                {input(item.value, item.label)}
              </label>
            ))}
          </div>
        </LumiPopover>
      )}
    </div>
  )
}
