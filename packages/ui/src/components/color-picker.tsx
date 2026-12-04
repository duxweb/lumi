import type { ColorPickerProps } from '../catalog/types-public.js'
import { lazyComponent } from '../react/lazy.js'

export { normalizeHex } from './color-panel.js'

interface HostProps {
  'className'?: string
  'id'?: string
  'aria-describedby'?: string
  'data-testid'?: string
}

/**
 * A hex color from a saturation/brightness area, a hue strip, presets, a hex
 * field or the screen. Loaded lazily on first mount.
 */
export const LumiColorPicker = lazyComponent<ColorPickerProps & HostProps>(() => import('./heavy-ui.js').then(module => module.LumiColorPicker))
