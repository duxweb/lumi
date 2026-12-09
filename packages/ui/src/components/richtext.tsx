import type { ComponentType, LazyExoticComponent, ReactElement, ReactNode } from 'react'
import type { RichTextProps } from '../catalog/props.js'
import type { HostProps } from './richtext/types.js'
import { Component, lazy, Suspense, useCallback, useRef, useState } from 'react'
import { FIELD_SURFACE } from '../internal/field-surface.js'
import { cn } from '../internal/utils.js'
import { useUiText } from './text.js'

let ResolvedRichText: ComponentType<RichTextProps & HostProps> | undefined

function createLazyRichText(): LazyExoticComponent<ComponentType<RichTextProps & HostProps>> {
  return lazy(async () => {
    const component = (await import('./richtext/richtext-editor.js')).LumiRichTextEditor
    ResolvedRichText = component
    return { default: component }
  })
}

let LazyRichTextEditor = createLazyRichText()

class RichTextRetryBoundary extends Component<{ errorText: string, retryLabel: string, onRetry: () => void, children: ReactNode }, { failed: boolean }> {
  override state = { failed: false }

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true }
  }

  handleRetry = (): void => {
    this.props.onRetry()
    this.setState({ failed: false })
  }

  override render(): ReactNode {
    if (this.state.failed) {
      return (
        <div role="alert" data-slot="lumi-rich-text-error" className="flex items-center gap-2 rounded-control border border-input px-3 py-2 text-sm text-muted-foreground">
          <span>{this.props.errorText}</span>
          <button
            type="button"
            onClick={this.handleRetry}
            className="rounded-md border border-border px-2 py-0.5 text-xs text-foreground hover:bg-accent"
          >
            {this.props.retryLabel}
          </button>
        </div>
      )
    }
    return this.props.children
  }
}

export function LumiRichText(props: RichTextProps & HostProps): ReactElement {
  const { t } = useUiText()
  const [attempt, setAttempt] = useState(0)
  const direct = useRef(ResolvedRichText !== undefined)
  const handleRetry = useCallback(() => {
    LazyRichTextEditor = createLazyRichText()
    setAttempt(n => n + 1)
  }, [])
  const errorText = t('lumi.richText.loadFailed', 'Failed to load rich text editor.')
  const retryLabel = t('lumi.richText.retry', 'Retry')
  if (direct.current && ResolvedRichText) {
    return (
      <RichTextRetryBoundary errorText={errorText} retryLabel={retryLabel} onRetry={handleRetry}>
        <ResolvedRichText {...props} />
      </RichTextRetryBoundary>
    )
  }
  const LazyComponent = LazyRichTextEditor
  const fallbackHeight = typeof props.minHeight === 'number'
    ? `${props.minHeight}px`
    : typeof props.minHeight === 'string'
      ? props.minHeight
      : `${Math.max(props.rows ?? 8, 4) * 26}px`
  return (
    <RichTextRetryBoundary errorText={errorText} retryLabel={retryLabel} onRetry={handleRetry}>
      <Suspense
        key={attempt}
        fallback={(
          <div
            className={cn(FIELD_SURFACE, 'lumi-richtext', props.className)}
            data-slot="lumi-rich-text"
            data-appearance={props.appearance ?? 'outline'}
            data-lumi-control-size={props.size ?? 'md'}
            style={{ minHeight: fallbackHeight }}
          />
        )}
      >
        <LazyComponent {...props} />
      </Suspense>
    </RichTextRetryBoundary>
  )
}
