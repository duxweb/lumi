import type { IconPickerProps } from '../catalog/types-public.js'
import { lazyComponent } from '../react/lazy.js'

interface HostProps {
  'className'?: string
  'id'?: string
  'aria-describedby'?: string
  'data-testid'?: string
}

/**
 * Pick a HugeIcons icon by name from a searchable grid. Loaded lazily on first
 * mount.
 */
export const LumiIconPicker = lazyComponent<IconPickerProps & HostProps>(() => import('./heavy-ui.js').then(module => module.LumiIconPicker))
