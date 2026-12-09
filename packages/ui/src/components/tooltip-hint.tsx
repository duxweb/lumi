import type { ReactElement } from 'react'
import { Tooltip as TooltipPrimitive } from 'radix-ui'
import { createContext, useContext } from 'react'
import { TOOLTIP_LAYER } from '../internal/layers.js'
import { cn } from '../internal/utils.js'

/** The floating hint surface, shared with the field error tooltip. */
export const TOOLTIP_CLASS = 'max-w-64 rounded-control px-2.5 py-1.5 text-[length:var(--lumi-fs-caption)] text-popover-foreground shadow-md ring-1 ring-foreground/10'

/** Prevents nested tooltips when an icon-only LumiButton sits inside an explicit LumiTooltip. */
export const InsideTooltipContext = createContext(false)

export function useInsideTooltip(): boolean {
  return useContext(InsideTooltipContext)
}

/** Tracks whether an ancestor already provides a Radix Tooltip.Provider. */
export const HasTooltipProviderContext = createContext(false)

export function useHasTooltipProvider(): boolean {
  return useContext(HasTooltipProviderContext)
}

export function IconButtonTooltip({ label, children }: { label: string, children: ReactElement }): ReactElement {
  const hasProvider = useHasTooltipProvider()
  const root = (
    <TooltipPrimitive.Root>
      <TooltipPrimitive.Trigger asChild>
        {children}
      </TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content
          data-slot="tooltip"
          side="top"
          sideOffset={6}
          style={TOOLTIP_LAYER}
          className={cn(TOOLTIP_CLASS)}
        >
          {label}
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  )
  return hasProvider
    ? root
    : <TooltipPrimitive.Provider delayDuration={200}>{root}</TooltipPrimitive.Provider>
}
