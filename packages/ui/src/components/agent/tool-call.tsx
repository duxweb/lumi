import type { ReactElement, ReactNode } from 'react'
import type { AgentToolStatus, ToolCallProps } from '../../catalog/types-public.js'
import type { UiText } from '../text.js'
import { AlertCircleIcon, ClockIcon, useOutlineIcon } from '../../icons.js'
import { cn } from '../../internal/utils.js'
import { LumiCodeBlock } from '../code-block.js'
import { SpinnerGlyph } from '../spinner.js'
import { useUiText } from '../text.js'
import { formatValue, useReducedMotion, WrenchIcon } from './shared.js'
import { Timeline, TimelineRow } from './timeline.js'

const BUILTIN_TOOL_LABELS: Record<string, string> = {
  ui_navigate: 'Open page',
  ui_set_state: 'Update page state',
  ui_highlight: 'Highlight on page',
  ui_snapshot: 'Read current page',
  ui_trigger: 'Trigger page action',
  ui_click: 'Click page control',
  ui_fill: 'Fill page field',
}

const WHITESPACE_RE = /\s+/g

function compactText(value: unknown, max = 60): string | undefined {
  if (typeof value !== 'string')
    return undefined
  const text = value.replace(WHITESPACE_RE, ' ').trim()
  if (!text)
    return undefined
  return text.length > max ? `${text.slice(0, max - 1)}…` : text
}

/**
 * Resolves the human-readable display label for a tool call.
 * Priority: explicit `title` (when different from `toolName`) > i18n `lumi.agent.tool.<toolName>` > built-in English fallback > raw `toolName`.
 */
export function resolveToolLabel(toolName: string, title: string | undefined, t: UiText['t']): string {
  const custom = title?.trim()
  if (custom && custom !== toolName)
    return custom
  return t(`lumi.agent.tool.${toolName}`, BUILTIN_TOOL_LABELS[toolName] ?? toolName)
}

/**
 * Derives a compact one-line contextual summary from known tool inputs when no explicit summary is given.
 * Unknown tools return `undefined` so arbitrary custom tool calls stay clean.
 */
export function resolveToolSummary(toolName: string, input: unknown, summary: string | undefined): string | undefined {
  if (summary)
    return summary
  if (!input || typeof input !== 'object' || Array.isArray(input))
    return undefined
  const record = input as Record<string, unknown>
  switch (toolName) {
    case 'ui_navigate':
    case 'ui_set_state':
    case 'admin.api.get':
    case 'admin.api.delete':
    case 'skill.read_file':
      return compactText(record.path)
    case 'admin.api.write': {
      const method = typeof record.method === 'string' ? record.method.trim().toUpperCase() : ''
      const path = typeof record.path === 'string' ? record.path.trim() : ''
      return compactText([method, path].filter(Boolean).join(' '))
    }
    case 'admin.api.list':
      return compactText(record.keyword ?? record.prefix)
    case 'ui_click':
      return compactText(record.label ?? record.id)
    case 'ui_fill':
      return compactText(record.field)
    case 'ui_trigger':
      return compactText(record.event)
    case 'ui_highlight': {
      const element = compactText(record.element)
      if (element)
        return element
      if (Array.isArray(record.keys) && record.keys.length > 0)
        return compactText(`#${record.keys.slice(0, 3).map(String).join(', ')}`)
      return undefined
    }
    case 'skill.load':
      return compactText(record.slug)
    case 'web.search':
      return compactText(record.query)
    default:
      return undefined
  }
}

interface HostProps { 'className'?: string, 'data-testid'?: string, 'aria-label'?: string, 'children'?: ReactNode }

/** The icon of a tool row: a spinner while it runs, a clock while queued, an alert when it failed, else the tool's own icon. */
function ToolRowIcon({ status, icon }: { status: AgentToolStatus, icon?: string | undefined }): ReactElement {
  const Icon = useOutlineIcon(icon) ?? WrenchIcon
  if (status === 'running')
    return <SpinnerGlyph size="sm" tone="muted" />
  if (status === 'pending')
    return <ClockIcon />
  if (status === 'error')
    return <AlertCircleIcon />
  return <Icon />
}

function Payload({ label, value }: { label: string, value: unknown }): ReactElement {
  const { code, language } = formatValue(value)
  return <LumiCodeBlock code={code} language={language} maxHeight={240} aria-label={label} />
}

/**
 * One tool or action call as a timeline row: icon, name and a one-line
 * summary; the round's header carries the time. What it returned, or its error, folds open
 * beneath it; the input stays in the message for the host and is not shown.
 * A running call shimmers its name.
 */
export function ToolCallRow(props: ToolCallProps & HostProps): ReactElement {
  const { t } = useUiText()
  const { toolName, title, icon, status, input, output, errorText, summary, defaultOpen, className } = props
  // Only host attributes reach the row; a message part carries protocol fields too.
  const rest = { 'data-testid': props['data-testid'], 'aria-label': props['aria-label'] }
  const reduced = useReducedMotion()
  const label = resolveToolLabel(toolName, title, t)
  const resolvedSummary = resolveToolSummary(toolName, input, summary)
  const statusLabel = {
    pending: t('lumi.agent.toolPending', 'Queued'),
    running: t('lumi.agent.toolRunning', 'Running'),
    success: t('lumi.agent.toolSuccess', 'Done'),
    error: t('lumi.agent.toolError', 'Failed'),
  }[status]
  const hasOutput = output !== undefined && status === 'success'
  const expandable = hasOutput || Boolean(errorText)
  const detail = expandable
    ? (
        <>
          {hasOutput && <Payload label={t('lumi.agent.toolOutput', 'Output')} value={output} />}
          {errorText && <p className="lumi-agent-tool-error">{errorText}</p>}
        </>
      )
    : undefined
  return (
    <TimelineRow
      {...rest}
      className={cn('lumi-agent-tool', className)}
      slot="tool-call"
      detailSlot="tool-call-body"
      status={status}
      tone={status === 'error' ? 'danger' : status === 'pending' ? 'muted' : undefined}
      running={status === 'running' && !reduced}
      icon={<ToolRowIcon status={status} icon={icon} />}
      name={label}
      summary={status === 'error' && !resolvedSummary ? statusLabel : resolvedSummary}
      srStatus={statusLabel}
      detail={detail}
      defaultOpen={defaultOpen}
    />
  )
}

/** A tool call on its own: a one-row timeline. Inside a message, calls gather under the activity line instead. */
export function LumiToolCall(props: ToolCallProps & HostProps): ReactElement {
  return <Timeline className="lumi-agent-timeline-single"><ToolCallRow {...props} /></Timeline>
}
