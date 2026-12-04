import { createContext, useContext } from 'react'
import { useUiText } from './text.js'

/** The label of the FormField a control sits in; its default placeholder names it. */
export const FieldLabelContext = createContext<string | undefined>(undefined)

const CAPITALIZED_WORD = /^[A-Z][a-z]/

/**
 * A control inside a labelled FormField and without its own placeholder gets
 * "Enter {label}" (typed values) or "Select {label}" (picked values). Outside a
 * field, or with a placeholder of its own, the props are returned as given.
 */
export function useFieldPlaceholder<T extends { placeholder?: string | undefined }>(props: T, kind: 'enter' | 'select'): T {
  const label = useContext(FieldLabelContext)
  const { t } = useUiText()
  if (props.placeholder !== undefined || !label)
    return props
  // "Site name" reads "Enter site name"; an acronym such as "TPM" keeps its case.
  const name = CAPITALIZED_WORD.test(label) ? label[0]!.toLowerCase() + label.slice(1) : label
  const placeholder = kind === 'enter'
    ? t('lumi.form.enterPlaceholder', 'Enter {label}', { label: name })
    : t('lumi.form.selectPlaceholder', 'Select {label}', { label: name })
  return { ...props, placeholder }
}
