import type { ReactElement } from 'react'
import { memo, useId, useState } from 'react'
import { PauseIcon, PlayIcon } from '../icons.js'

const LAYERS = 17

/** The two paths are Aula's original mark, shared by every sheet in the stack. */
export const SignalArtwork = memo(({ title }: { title: string }): ReactElement => {
  const id = useId()
  const ref = (name: string): string => `#${id}${name}`
  const paint = (name: string): string => `url(${ref(name)})`
  return (
    <svg className="lumi-signal__art" viewBox="0 0 800 800" fill="none" aria-hidden="true" focusable="false">
      <defs>
        <g id={`${id}letter`}>
          <path d="M32 8 C19.8 8 12 16.2 12 28.5 V54 H23.5 V29.5 C23.5 23.6 26.8 19.6 32 19.6 C37.2 19.6 40.5 23.6 40.5 29.5 V54 H52 V28.5 C52 16.2 44.2 8 32 8 Z" />
          <path d="M23.5 36.5 L40.5 31.5 V41.2 L23.5 46.2 Z" />
        </g>
        <linearGradient id={`${id}wall`} x2=".24" y2="1">
          <stop stopColor="#dce3ed" />
          <stop offset=".21" stopColor="#7d8894" />
          <stop offset=".34" stopColor="#434951" />
          <stop offset=".55" stopColor="#161a22" />
          <stop offset=".95" stopColor="#07090c" />
        </linearGradient>
        <linearGradient id={`${id}face`} x1=".55" y1="-.1" x2=".36" y2="1.1">
          <stop stopColor="#9da5ab" />
          <stop offset=".22" stopColor="#404751" />
          <stop offset=".6" stopColor="#1a1e24" />
          <stop offset="1" stopColor="#080909" />
        </linearGradient>
        <linearGradient id={`${id}edge`} x2=".75" y2="1">
          <stop stopColor="white" />
          <stop offset=".4" stopColor="#b2b9c4" />
          <stop offset=".78" stopColor="#53565b" />
          <stop offset="1" stopColor="#313638" />
        </linearGradient>
        <linearGradient id={`${id}core`} x2=".58" y2=".85">
          <stop stopColor="color-mix(in srgb, var(--brand) 30%, white)" />
          <stop offset=".4" stopColor="var(--brand)" />
          <stop offset=".8" stopColor="color-mix(in srgb, var(--brand) 84%, black)" />
          <stop offset="1" stopColor="color-mix(in srgb, var(--brand) 55%, black)" />
        </linearGradient>
        <linearGradient id={`${id}cut`} x2=".2" y2="1">
          <stop stopColor="color-mix(in srgb, var(--brand) 55%, white)" />
          <stop offset=".45" stopColor="color-mix(in srgb, var(--brand) 32%, #676970)" />
          <stop offset="1" stopColor="#202126" />
        </linearGradient>
        <pattern id={`${id}lines`} width=".28" height=".28" patternUnits="userSpaceOnUse" patternTransform="rotate(-22)">
          <path d="M0 0H.28" stroke="white" opacity=".11" strokeWidth=".053" />
        </pattern>
        <filter id={`${id}blur`} x="-60%" y="-100%" width="220%" height="300%"><feGaussianBlur stdDeviation="1.6" /></filter>
        <filter id={`${id}shade`} x="-80%" width="260%" y="-300%" height="700%"><feGaussianBlur stdDeviation="23" /></filter>
        <path id={`${id}plus`} d="M-7 0H7M0-7V7" stroke="currentColor" strokeWidth="1.4" />
      </defs>
      <g className="lumi-signal__guides" opacity=".48" stroke="currentColor">
        <path d="M12 100H788M12 691H788M100 25V765M700 25V765" strokeOpacity=".24" />
        <use href={ref('plus')} x="100" y="100" />
        <use href={ref('plus')} x="700" y="100" />
        <use href={ref('plus')} x="100" y="691" />
        <use href={ref('plus')} x="700" y="691" />
        <circle cx="400" cy="395" r="330" strokeDasharray="1 9" strokeWidth="1.6" />
        <path d="M0 330L800 615M0 45L800 330" opacity=".26" strokeDasharray="5 7" />
      </g>
      <ellipse cx="390" cy="691" rx="230" ry="22" fill="black" opacity=".6" filter={paint('shade')} />
      <g className="lumi-signal__stack">
        <g transform="matrix(10.3 3.65 0 10.9 134.8 -112.6)">
          {Array.from({ length: LAYERS }, (_, index) => {
            const depth = LAYERS - 1 - index
            const core = depth >= 5 && depth <= 7
            const cut = depth === 4 || depth === 8
            const face = core ? 'core' : cut ? 'cut' : depth ? 'wall' : 'face'
            return (
              <g key={depth} transform={`translate(${depth * -0.8} ${depth * 0.72})`}>
                {depth === 6 && <use href={ref('letter')} fill="var(--brand)" filter={paint('blur')} opacity=".85" />}
                <use href={ref('letter')} x="-.28" y=".25" fill={core ? 'color-mix(in srgb, var(--brand) 64%, black)' : '#070809'} />
                <use href={ref('letter')} fill={paint(face)} stroke={paint(core || cut ? face : 'edge')} strokeWidth={core ? 0.18 : 0.095} />
                {depth === 0 && <use href={ref('letter')} fill={paint('lines')} />}
              </g>
            )
          })}
        </g>
      </g>
      <g className="lumi-signal__guides" fill="currentColor" fontSize="11" letterSpacing="2.4" fontFamily="monospace">
        <text x="119" y="104">A — 01</text>
        {title.length <= 24 && <text x="685" y="695" textAnchor="end">{title.toUpperCase()}</text>}
      </g>
    </svg>
  )
})

export function SignalMotion({ storageBase, pause, play }: { storageBase?: string, pause: string, play: string }): ReactElement {
  const key = `${storageBase ?? 'lumi'}:art-paused`
  const [paused, setPaused] = useState(() => {
    try {
      return localStorage.getItem(key) === 'true'
    }
    catch {
      return false
    }
  })
  const toggle = (): void => {
    setPaused(!paused)
    try {
      localStorage.setItem(key, String(!paused))
    }
    catch { /* The toggle also works with storage disabled. */ }
  }
  const Icon = paused ? PlayIcon : PauseIcon
  return (
    <div className="lumi-signal__motion" data-paused={paused}>
      <button type="button" onClick={toggle} aria-label={paused ? play : pause} title={paused ? play : pause}>
        <Icon className="size-4" aria-hidden />
      </button>
      <span aria-hidden="true">
        {LAYERS}
        {' '}
        LAYERS
      </span>
    </div>
  )
}
