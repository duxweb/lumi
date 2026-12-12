import { parseSseJson } from '../sse.js'

/**
 * The chunks of the AI SDK UI message stream protocol (v1) that a Lumi agent
 * session understands. Servers stream them as Server-Sent Events, one JSON
 * object per `data:` line, ending with `data: [DONE]`, and mark the response
 * with the `x-vercel-ai-ui-message-stream: v1` header.
 */
export type AgentChunk
  = | { type: 'start', messageId?: string, messageMetadata?: unknown }
    | { type: 'start-step' }
    | { type: 'finish-step' }
    | { type: 'finish', finishReason?: string, messageMetadata?: unknown }
    | { type: 'abort', reason?: string }
    | { type: 'error', errorText: string }
    | { type: 'message-metadata', messageMetadata?: unknown }
    | { type: 'text-start' | 'text-end' | 'reasoning-start' | 'reasoning-end', id: string }
    | { type: 'text-delta' | 'reasoning-delta', id: string, delta: string }
    | { type: 'tool-input-start', toolCallId: string, toolName: string, title?: string }
    | { type: 'tool-input-delta', toolCallId: string, inputTextDelta: string }
    | { type: 'tool-input-available', toolCallId: string, toolName: string, input: unknown, title?: string }
    | { type: 'tool-input-error', toolCallId: string, toolName: string, input?: unknown, errorText: string }
    | { type: 'tool-output-available', toolCallId: string, output: unknown, preliminary?: boolean }
    | { type: 'tool-output-error', toolCallId: string, errorText: string }
    | { type: 'tool-output-denied', toolCallId: string }
    | { type: 'tool-approval-request', approvalId: string, toolCallId: string }
    | { type: 'source-url', sourceId: string, url: string, title?: string }
    | { type: 'source-document', sourceId: string, mediaType: string, title: string, filename?: string }
    | { type: 'file', url: string, mediaType: string }
    | { type: `data-${string}`, id?: string, data: unknown, transient?: boolean }

export const AGENT_STREAM_HEADER = 'x-vercel-ai-ui-message-stream'
export const AGENT_STREAM_VERSION = 'v1'

function isChunk(value: unknown): value is AgentChunk {
  return typeof value === 'object' && value !== null && typeof (value as { type?: unknown }).type === 'string'
}

/** Read the agent's JSON events through the shared SSE decoder. */
export function parseAgentStream(body: ReadableStream<Uint8Array>, signal?: AbortSignal): AsyncGenerator<AgentChunk> {
  return parseSseJson(body, isChunk, signal)
}

/** Frames chunks as the SSE body a server sends; used by mocks and tests. */
export function formatAgentStream(chunks: Iterable<AgentChunk>): string {
  let out = ''
  for (const chunk of chunks)
    out += `data: ${JSON.stringify(chunk)}\n\n`
  return `${out}data: [DONE]\n\n`
}
