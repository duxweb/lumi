import type { ReactElement } from 'react'

const paper = 'var(--card)'
const cover = 'color-mix(in oklab, var(--lumi-info) 24%, var(--card))'
const binding = 'color-mix(in oklab, var(--lumi-info) 46%, var(--card))'
const rim = 'color-mix(in oklab, var(--lumi-info) 78%, var(--card))'
const rule = 'color-mix(in oklab, var(--muted-foreground) 32%, var(--card))'

export function SearchIllustration(): ReactElement {
  return (
    <svg
      aria-hidden
      focusable="false"
      width="136"
      height="93"
      viewBox="0 0 136 93"
      style={{ display: 'block', pointerEvents: 'none' }}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <ellipse cx="67" cy="81" rx="48" ry="5" fill="var(--muted-foreground)" opacity="0.1" />
      <g transform="rotate(-9 50 42)">
        <path d="M26 15a6 6 0 0 1 6-6h40a3 3 0 0 1 3 3v62a2 2 0 0 1-2 2H32a6 6 0 0 1-6-6Z" fill={binding} />
        <path d="M32 66h41v8H32a4 4 0 0 1 0-8Z" fill={paper} />
        <path d="M32 70h37" stroke={rule} />
        <path d="M26 15a6 6 0 0 1 6-6h40a3 3 0 0 1 3 3v51a2 2 0 0 1-2 2H32a6 6 0 0 0-6 6Z" fill={cover} />
        <path d="M32 9v56a6 6 0 0 0-6 6V15a6 6 0 0 1 6-6Z" fill={binding} />
        <path d="M34 11v52" stroke={paper} opacity="0.55" />
      </g>
      <rect x="43" y="20" width="50" height="62" rx="5" fill="var(--foreground)" opacity="0.05" />
      <rect x="45" y="17" width="50" height="63" rx="5" fill={paper} stroke="var(--border)" />
      <path d="M55 29h15" stroke="var(--muted-foreground)" strokeOpacity="0.47" strokeWidth="4" />
      <path d="M55 39h30M55 47h26M55 55h30M55 63h18" stroke={rule} strokeWidth="3" />
      <g transform="translate(90 55) rotate(45)">
        <path d="M18 0h9" stroke={binding} strokeWidth="5" />
        <path d="M25 0h14" stroke={rim} strokeWidth="9" />
        <path d="M25 -1.5h13" stroke={paper} strokeWidth="2" opacity="0.35" />
        <circle r="18" fill="var(--lumi-info)" fillOpacity="0.14" stroke={rim} strokeWidth="4.5" />
        <circle r="15" stroke={binding} />
        <path d="M-11 5a12 12 0 0 1 0-10" stroke={paper} strokeWidth="2.5" />
      </g>
    </svg>
  )
}
