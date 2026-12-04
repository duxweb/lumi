import type { SignaturePadProps } from '../catalog/types-public.js'
import { lazyComponent } from '../react/lazy.js'

interface HostProps {
  'className'?: string
  'id'?: string
  'aria-describedby'?: string
  'data-testid'?: string
}

/**
 * Draw a signature with mouse, pen or touch. The value is a PNG data URL (empty
 * when cleared). Loaded lazily on first mount.
 */
export const LumiSignaturePad = lazyComponent<SignaturePadProps & HostProps>(() => import('./heavy-ui.js').then(module => module.LumiSignaturePad))
