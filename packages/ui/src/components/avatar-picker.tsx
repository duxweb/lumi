import type { AvatarPickerProps } from '../catalog/types-public.js'
import { lazyComponent } from '../react/lazy.js'

interface HostProps {
  'className'?: string
  'id'?: string
  'aria-describedby'?: string
  'data-testid'?: string
}

/**
 * A person's avatar as one string: pick a drawn avatar from a row of choices
 * or draw another row. Loaded lazily on first mount.
 */
export const LumiAvatarPicker = lazyComponent<AvatarPickerProps & HostProps>(() => import('./heavy-ui.js').then(module => module.LumiAvatarPicker))
