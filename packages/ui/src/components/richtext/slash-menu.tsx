import type { Editor } from '@tiptap/react'
import type { ReactElement } from 'react'
import { useEffect, useRef } from 'react'
import { cn } from '../../internal/utils.js'
import { useUiText } from '../text.js'
import { SparklesIcon } from './ai-panel.js'

export interface SlashCommandItem {
  id: string
  group: 'ai' | 'basic' | 'insert'
  label: string
  keywords: readonly string[]
  icon?: ReactElement
  isAi?: boolean
  run: () => void
}

export interface SlashMenuMatch {
  from: number
  to: number
  query: string
}

const SLASH_QUERY_RE = /(?:^|\s)\/([^\s/]{0,24})$/

/**
 * Detects an active `/query` trigger at the current empty text selection when
 * preceded by start-of-block or whitespace, outside code blocks.
 */
export function detectSlashQuery(editor: Editor): SlashMenuMatch | null {
  const { selection } = editor.state
  if (!selection.empty || editor.isActive('codeBlock'))
    return null
  const { $from } = selection
  const textBefore = $from.parent.textBetween(0, $from.parentOffset, undefined, '\uFFFC')
  const match = SLASH_QUERY_RE.exec(textBefore)
  if (!match)
    return null
  const query = match[1] ?? ''
  const slashLen = query.length + 1
  return {
    from: selection.from - slashLen,
    to: selection.from,
    query,
  }
}

export function filterSlashCommands(items: readonly SlashCommandItem[], query: string): SlashCommandItem[] {
  const q = query.trim().toLowerCase()
  if (!q)
    return [...items]
  return items.filter(item =>
    item.label.toLowerCase().includes(q)
    || item.id.toLowerCase().includes(q)
    || item.keywords.some(kw => kw.toLowerCase().includes(q)),
  )
}

export function RichTextSlashMenu({
  items,
  activeIndex,
  position,
  onHover,
  onSelect,
}: {
  items: readonly SlashCommandItem[]
  activeIndex: number
  position: { top: number, left: number }
  onHover: (index: number) => void
  onSelect: (item: SlashCommandItem) => void
}): ReactElement | null {
  const { t } = useUiText()
  const menuRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const menu = menuRef.current
    if (!menu)
      return
    if (activeIndex === 0) {
      menu.scrollTop = 0
      return
    }
    const activeEl = menu.querySelector<HTMLElement>('[aria-selected="true"]')
    if (!activeEl)
      return
    const menuRect = menu.getBoundingClientRect()
    const itemRect = activeEl.getBoundingClientRect()
    const pad = 4
    if (itemRect.top < menuRect.top + pad)
      menu.scrollTop -= (menuRect.top + pad) - itemRect.top
    else if (itemRect.bottom > menuRect.bottom - pad)
      menu.scrollTop += itemRect.bottom - (menuRect.bottom - pad)
  }, [activeIndex, items.length])

  if (items.length === 0)
    return null

  const groupLabels: Record<SlashCommandItem['group'], string> = {
    ai: t('lumi.richText.slashGroupAi', 'AI assistant'),
    basic: t('lumi.richText.slashGroupBasic', 'Basic blocks'),
    insert: t('lumi.richText.slashGroupInsert', 'Insert'),
  }

  let lastGroup: SlashCommandItem['group'] | null = null

  return (
    <div
      ref={menuRef}
      className="lumi-glass-panel lumi-rt-slash-menu"
      data-slot="lumi-rt-slash-menu"
      role="listbox"
      aria-label={t('lumi.richText.slashMenu', 'Slash commands')}
      style={{ top: position.top, left: position.left }}
      onMouseDown={e => e.preventDefault()}
    >
      {items.map((item, idx) => {
        const showGroup = item.group !== lastGroup
        const isFirstGroup = lastGroup === null
        lastGroup = item.group
        return (
          <div key={item.id}>
            {showGroup && (
              <div className={cn('lumi-rt-slash-group', !isFirstGroup && 'lumi-rt-slash-group--sep')}>
                {groupLabels[item.group]}
              </div>
            )}
            <button
              type="button"
              role="option"
              aria-selected={idx === activeIndex}
              className={cn('lumi-rt-slash-item', idx === activeIndex && 'is-active')}
              onMouseEnter={() => onHover(idx)}
              onClick={() => onSelect(item)}
            >
              <span className={cn('lumi-rt-slash-item__icon', item.isAi && 'text-primary')}>
                {item.icon ?? <SparklesIcon className="size-3.5" />}
              </span>
              <span className="lumi-rt-slash-item__label">{item.label}</span>
            </button>
          </div>
        )
      })}
    </div>
  )
}
