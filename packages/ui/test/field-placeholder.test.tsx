import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { LumiInput } from '../src/components/controls.js'
import { LumiFormField } from '../src/components/form.js'

describe('field placeholder', () => {
  it('names the field when the control has no placeholder of its own', () => {
    expect(renderToStaticMarkup(<LumiFormField name="title" label="Site name" />)).toContain('placeholder="Enter site name"')
    expect(renderToStaticMarkup(<LumiFormField name="tpm" label="TPM" widget="NumberInput" />)).toContain('placeholder="Enter TPM"')
    expect(renderToStaticMarkup(<LumiFormField name="role" label="Role" widget="Select" options={[{ label: 'A', value: 'a' }]} />)).toContain('Select role')
  })

  it('keeps a placeholder that is set, and leaves controls outside a field alone', () => {
    expect(renderToStaticMarkup(<LumiFormField name="title" label="Site name" placeholder="Aula" />)).toContain('placeholder="Aula"')
    expect(renderToStaticMarkup(<LumiFormField name="title" label="Site name"><LumiInput /></LumiFormField>)).toContain('placeholder="Enter site name"')
    expect(renderToStaticMarkup(<LumiInput />)).not.toContain('placeholder=')
  })
})
