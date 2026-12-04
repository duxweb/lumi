import type { FormValidationIssue } from '@duxweb/lumi'
import type { uiComponentDefinitions } from '@duxweb/lumi-ui/catalog'
import type { ValidationCheck } from '@json-render/core'
import type { BaseComponentProps } from '@json-render/react'
import type { ComponentProps, ReactElement } from 'react'
import type { z } from 'zod'
import { LumiFormField } from '@duxweb/lumi-ui'
import { useBoundProp, useFieldValidation } from '@json-render/react'
import { Children, createContext, useContext, useMemo } from 'react'

/** Each form owns its server errors, including forms in separate overlay layers. */
export const FormFieldErrors = createContext<{
  valuesPath: string
  errors: readonly FormValidationIssue[]
} | undefined>(undefined)

/** Adds business errors to the UI field's existing binding and native checks. */
export function AdminFormField(input: BaseComponentProps<z.input<typeof uiComponentDefinitions.FormField.props>>): ReactElement {
  const form = useContext(FormFieldErrors)
  const { checks, ...props } = input.props
  const [value, setValue] = useBoundProp(input.props.value, input.bindings?.value)
  const config = useMemo(() => checks ? { checks: checks as ValidationCheck[] } : undefined, [checks])
  const validation = useFieldValidation(input.bindings?.value ?? '', config)
  const binding = input.bindings?.value
  const path = form && binding?.startsWith(`${form.valuesPath}/`)
    ? binding.slice(form.valuesPath.length + 1).split('/').map(part => part.replaceAll('~1', '/').replaceAll('~0', '~')).join('.')
    : input.props.name
  const error = input.props.error ?? form?.errors.find(issue => issue.path === path)?.message ?? validation.errors[0]
  const controlled = input.bindings?.value !== undefined || input.props.value !== undefined
  return (
    <LumiFormField
      {...props as ComponentProps<typeof LumiFormField>}
      {...input.slots}
      {...(controlled ? { value } : {})}
      error={typeof error === 'string' ? error : undefined}
      invalid={Boolean(input.props.invalid) || !validation.isValid}
      onChange={(next: unknown) => {
        setValue(next)
        input.emit('change')
      }}
    >
      {Children.count(input.children) ? input.children : undefined}
    </LumiFormField>
  )
}
