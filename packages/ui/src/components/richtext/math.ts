import { useEffect, useState } from 'react'

type KatexModule = typeof import('katex')

let katexPromise: Promise<KatexModule> | undefined
let katexResolved: KatexModule | undefined

function loadKatex(): Promise<KatexModule> {
  if (!katexPromise) {
    katexPromise = import('katex').then((mod) => {
      const resolved = (mod.default ?? mod) as KatexModule
      katexResolved = resolved
      return resolved
    }, (error) => {
      katexPromise = undefined
      throw error
    })
  }
  return katexPromise
}

function renderWithKatex(katex: KatexModule, latex: string, displayMode: boolean): string {
  return katex.renderToString(latex, {
    output: 'mathml',
    displayMode,
    throwOnError: false,
    strict: false,
  })
}

export async function renderMathHtml(latex: string, displayMode: boolean): Promise<string> {
  const trimmed = latex.trim()
  if (!trimmed)
    return ''
  const katex = katexResolved ?? await loadKatex()
  return renderWithKatex(katex, trimmed, displayMode)
}

export function useRenderedMath(latex: string, displayMode: boolean): string | null {
  const trimmed = latex.trim()
  const [html, setHtml] = useState<string | null>(() => {
    if (!trimmed || !katexResolved)
      return null
    return renderWithKatex(katexResolved, trimmed, displayMode)
  })

  useEffect(() => {
    if (!trimmed) {
      setHtml(null)
      return
    }
    if (katexResolved) {
      setHtml(renderWithKatex(katexResolved, trimmed, displayMode))
      return
    }
    let active = true
    void loadKatex().then((katex) => {
      if (active)
        setHtml(renderWithKatex(katex, trimmed, displayMode))
    }).catch(() => {
      if (active)
        setHtml(null)
    })
    return () => {
      active = false
    }
  }, [trimmed, displayMode])

  return html
}
