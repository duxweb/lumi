import type { LumiContext } from '../core/index.js'
import { createContext, useContext } from 'react'

/** The React context carrying the `LumiContext`; read it with `useLumi`. */
export const LumiContextReact = createContext<LumiContext | null>(null)

/** The `LumiContext` of the nearest Lumi provider: the data providers, the request client and every other service. */
export function useLumi(): LumiContext {
  const context = useContext(LumiContextReact)
  if (!context) {
    throw new Error(
      '[lumi] Data services require LumiServicesProvider or LumiProvider.',
    )
  }
  return context
}
