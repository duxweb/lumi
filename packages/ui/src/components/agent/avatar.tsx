import type { AvatarDefinition, AvatarMotion } from 'open-bot-avatar'
import type { ReactElement } from 'react'
import { getExample } from 'open-bot-avatar'
import { mountAvatar } from 'open-bot-avatar/dom'
import { useEffect, useRef } from 'react'
import { cn } from '../../internal/utils.js'

export type { AvatarDefinition as LumiAgentAvatarDefinition }

/** The assistant's face when a host names none: the speech-bubble bot. */
export const DEFAULT_AGENT_AVATAR: AvatarDefinition = getExample('chat')!

export interface LumiAgentAvatarProps {
  /** The avatar's geometry (Open Bot Avatar contract v1); the default bot when left out. */
  definition?: AvatarDefinition | undefined
  /** `thinking` while a reply is on its way, `happy` once it lands. */
  mood?: AvatarMotion | undefined
  /** Width and height in CSS pixels. */
  size?: number | undefined
  /** The eyes follow the pointer anywhere on the page. */
  followPointer?: boolean | undefined
  /** One static drawing, for avatars in a list that need not move. */
  still?: boolean | undefined
  /** Accessible name; empty marks it decorative, the default. */
  label?: string | undefined
  className?: string | undefined
}

/**
 * An animated bot face from Open Bot Avatar. It draws in the theme's own
 * neutrals, foreground body and background eyes, so it reads in light and
 * dark and never in the brand colour. Where drawing is not possible (no
 * canvas, as in a test DOM) it leaves its box empty.
 */
export function LumiAgentAvatar(props: LumiAgentAvatarProps): ReactElement {
  const { definition = DEFAULT_AGENT_AVATAR, mood = 'idle', size = 32, followPointer = false, still = false, label = '', className } = props
  const host = useRef<HTMLSpanElement>(null)
  const mounted = useRef<ReturnType<typeof mountAvatar> | null>(null)

  // `still` changes how the avatar draws, so it starts over; the rest updates in place.
  useEffect(() => {
    const element = host.current
    if (!element)
      return
    try {
      mounted.current = mountAvatar(element, { definition, mood, followPointer, still, label, color: 'var(--foreground)', eyeColor: 'var(--background)' })
    }
    catch {
      mounted.current = null
    }
    return () => {
      mounted.current?.destroy()
      mounted.current = null
    }
  }, [still])

  useEffect(() => {
    mounted.current?.update({ definition, mood, followPointer, label })
  }, [definition, mood, followPointer, label])

  return <span ref={host} className={cn('lumi-agent-avatar', className)} data-slot="agent-avatar" data-mood={mood} style={{ width: size, height: size }} aria-hidden={label ? undefined : true} />
}
