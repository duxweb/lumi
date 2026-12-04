import type { ReactElement } from 'react'
import type { AvatarPickerProps } from '../catalog/types-public.js'
import type { LumiAvatarConfig } from './avatar.js'
import { useMemo, useState } from 'react'
import { RefreshIcon } from '../icons.js'
import { cn } from '../internal/utils.js'
import { avatarConfig, LumiAvatar, LumiAvatarDrawing } from './avatar.js'
import { useControllableValue } from './control.js'
import { useUiText } from './text.js'

interface HostProps {
  'className'?: string
  'id'?: string
  'aria-describedby'?: string
  'data-testid'?: string
}

const CHOICES = 7

function draw(): LumiAvatarConfig[] {
  const items: LumiAvatarConfig[] = []
  for (let index = 0; index < CHOICES; index += 1)
    items.push(avatarConfig())
  return items
}

/**
 * A person's avatar as one string: pick a drawn avatar from a row of choices
 * or draw another row. The value is the JSON Avatar `src` reads; empty shows
 * the avatar drawn from `seed`, as every Avatar without a value does.
 */
export function LumiAvatarPicker(props: AvatarPickerProps & HostProps): ReactElement {
  const { t } = useUiText()
  const { value, defaultValue = '', onChange, seed, disabled, readonly, invalid, ariaLabel, className, id } = props
  const [current, setCurrent] = useControllableValue<string>(value ?? undefined, defaultValue, next => onChange?.(next || null))
  const [choices, setChoices] = useState(draw)
  const locked = disabled || readonly
  const keys = useMemo(() => choices.map(choice => JSON.stringify(choice)), [choices])
  const label = ariaLabel ?? props['aria-label'] ?? t('lumi.avatarPicker.name', 'Avatar')
  return (
    <div id={id} className={cn('flex items-center gap-4', className)} data-slot="avatar-picker" data-invalid={invalid || undefined} data-testid={props['data-testid']}>
      <LumiAvatar name={seed ?? label} src={current || undefined} size="xl" />
      <div className="flex min-w-0 flex-wrap gap-2">
        <div className="contents" role="radiogroup" aria-label={label} aria-describedby={props['aria-describedby']} aria-invalid={invalid || undefined}>
          {choices.map((choice, index) => {
            const checked = keys[index] === current
            return (
              <button
                key={keys[index]}
                type="button"
                role="radio"
                aria-checked={checked}
                aria-label={t('lumi.avatarPicker.choice', 'Avatar {index}', { index: index + 1 })}
                disabled={locked}
                className="size-control-lg shrink-0 cursor-pointer overflow-hidden rounded-full outline-offset-2 transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-default disabled:opacity-50 disabled:hover:scale-100 aria-checked:outline-2 aria-checked:outline-primary"
                data-slot="avatar-picker-choice"
                onClick={() => setCurrent(keys[index]!)}
              >
                <LumiAvatarDrawing config={choice} />
              </button>
            )
          })}
        </div>
        <button
          type="button"
          aria-label={t('lumi.avatarPicker.more', 'More')}
          title={t('lumi.avatarPicker.more', 'More')}
          disabled={locked}
          className="grid size-control-lg shrink-0 cursor-pointer place-items-center rounded-full border border-dashed border-border text-muted-foreground outline-offset-2 transition-colors hover:border-foreground/40 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-default disabled:opacity-50"
          data-slot="avatar-picker-more"
          onClick={() => setChoices(draw())}
        >
          <RefreshIcon className="size-4" />
        </button>
      </div>
    </div>
  )
}
