import type { ReactElement, ReactNode } from 'react'
import type { AvatarGroupProps, AvatarProps } from '../catalog/types-public.js'
import BoringAvatar from 'boring-avatars'
import { useMemo } from 'react'
import { cn } from '../internal/utils.js'
import { useUiText } from './text.js'

interface HostProps { 'className'?: string, 'children'?: ReactNode, 'data-testid'?: string, 'role'?: string }

// Avatars line up with the control beside them: sm/md/lg match the control heights.
// xl leads a profile header, two control rows tall.
const avatarSize = { sm: 'size-control-sm text-xs', md: 'size-control-md text-xs', lg: 'size-control-lg text-label', xl: 'size-[calc(var(--lumi-control-md)*2)] text-(length:--lumi-fs-page)' } as const

// The drawings a picker offers; each reads well at control size.
const VARIANTS = ['beam', 'marble', 'bauhaus', 'sunset'] as const
type AvatarVariant = typeof VARIANTS[number]
// One calm OKLCH palette for every drawn avatar, balanced across light and dark surfaces.
const PALETTE = [
  'oklch(0.62 0.16 260)',
  'oklch(0.60 0.16 295)',
  'oklch(0.66 0.12 180)',
  'oklch(0.75 0.14 75)',
  'oklch(0.64 0.16 10)',
]

/** A drawn avatar as stored in an avatar value: a style and the text it is drawn from. */
export interface LumiAvatarConfig { variant: AvatarVariant, seed: string }

/**
 * An avatar value is one string: an image URL, or the JSON of a drawn avatar
 * (`{"variant":"beam","seed":"k3x9"}`) as AvatarPicker writes it.
 */
export function readAvatar(value: string | null | undefined): { image: string } | { config: LumiAvatarConfig } | null {
  const text = value?.trim()
  if (!text)
    return null
  if (text.startsWith('{')) {
    try {
      const config = JSON.parse(text) as Partial<LumiAvatarConfig> | null
      if (config && typeof config.seed === 'string' && config.seed)
        return { config: { variant: VARIANTS.includes(config.variant as AvatarVariant) ? config.variant! : 'beam', seed: config.seed } }
    }
    catch {}
    // Anything else, such as a drawing from an older format, falls back to the name.
    return null
  }
  return { image: text }
}

/**
 * A drawn avatar: the same one every time for a seed such as a name, or a new
 * one in a random style without it.
 */
export function avatarConfig(seed?: string): LumiAvatarConfig {
  if (seed !== undefined)
    return { variant: 'beam', seed }
  return { variant: VARIANTS[Math.floor(Math.random() * VARIANTS.length)]!, seed: Math.random().toString(36).slice(2, 10) }
}

/** The drawing, filling the box it is given. */
export function LumiAvatarDrawing({ config, className }: { config: LumiAvatarConfig, className?: string }): ReactElement {
  return <BoringAvatar variant={config.variant} name={config.seed} colors={PALETTE} size="100%" className={className} aria-hidden="true" />
}

export function LumiAvatar(props: AvatarProps & HostProps): ReactElement {
  const { name, src, description, showName, size: sizeProp, className, children: _children, role: _role, ...rest } = props
  const size = sizeProp ?? 'md'
  const value = readAvatar(src)
  // Without an image a person still gets a face: the stored one, or one drawn
  // from the name, so the same person looks the same on every page.
  const drawn = useMemo(() => (value && 'image' in value ? null : value?.config ?? avatarConfig(name.trim() || '?')), [src, name])
  const mark = value && 'image' in value
    ? <img src={value.image} alt={showName ? '' : name} className={cn('shrink-0 rounded-full object-cover', avatarSize[size])} data-slot="avatar" />
    : (
        <span role={showName ? undefined : 'img'} aria-label={showName ? undefined : name} aria-hidden={showName || undefined} className={cn('block shrink-0 overflow-hidden rounded-full', avatarSize[size])} data-slot="avatar" data-drawn="">
          <LumiAvatarDrawing config={drawn!} />
        </span>
      )
  if (!showName)
    return <span {...rest} className={cn('inline-flex', className)}>{mark}</span>
  return (
    <span {...rest} className={cn('inline-flex min-w-0 items-center gap-2.5', className)} data-slot="avatar-persona">
      {mark}
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-sm font-medium text-foreground">{name}</span>
        {description && <span className="truncate text-[length:var(--lumi-fs-caption)] text-muted-foreground">{description}</span>}
      </span>
    </span>
  )
}

export function LumiAvatarGroup(props: AvatarGroupProps & HostProps): ReactElement {
  const { t } = useUiText()
  const { items, max, size: sizeProp, label, className, children: _children, role: _role, ...rest } = props
  const size = sizeProp ?? 'md'
  const shown = max && items.length > max ? items.slice(0, max - 1) : items
  const hidden = items.length - shown.length
  return (
    <span
      {...rest}
      role="group"
      aria-label={label ?? items.map(item => item.name).join(', ')}
      className={cn('inline-flex items-center', className)}
      data-slot="avatar-group"
      data-size={size}
    >
      {shown.map(item => <LumiAvatar key={item.name} name={item.name} src={item.src} size={size} />)}
      {hidden > 0 && (
        <span role="img" aria-label={t('lumi.avatar.more', '+{count}', { count: hidden })} className={cn('grid shrink-0 place-items-center rounded-full bg-muted font-medium text-foreground tabular-nums', avatarSize[size])} data-slot="avatar" data-overflow="">
          +
          {hidden}
        </span>
      )}
    </span>
  )
}
