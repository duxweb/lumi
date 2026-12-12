import type {
  RichTextAiCompleteHandler,
  RichTextAiCompleteRequest,
  RichTextAiConfig,
  RichTextAiFetcher,
  RichTextAiImageAspectRatio,
  RichTextAiImageHandler,
  RichTextAiImageRequest,
  RichTextAiImageResolution,
  RichTextProps,
} from '../../catalog/props.js'

export const RICH_TEXT_AI_ASPECT_RATIOS: readonly RichTextAiImageAspectRatio[] = [
  '1:1',
  '16:9',
  '4:3',
  '3:4',
  '9:16',
]

export const RICH_TEXT_AI_RESOLUTIONS: readonly RichTextAiImageResolution[] = [
  '1k',
  '2k',
  '4k',
]

export const IMAGE_SIZES: Record<RichTextAiImageAspectRatio, Record<RichTextAiImageResolution, string>> = {
  '1:1': { '1k': '1024x1024', '2k': '2048x2048', '4k': '4096x4096' },
  '16:9': { '1k': '1344x768', '2k': '2560x1440', '4k': '3840x2160' },
  '4:3': { '1k': '1152x896', '2k': '2048x1536', '4k': '4096x3072' },
  '3:4': { '1k': '896x1152', '2k': '1536x2048', '4k': '3072x4096' },
  '9:16': { '1k': '768x1344', '2k': '1440x2560', '4k': '2160x3840' },
}

const ACTION_INSTRUCTIONS: Record<string, string> = {
  polish: 'Polish and improve clarity, tone, and flow while keeping the original meaning and language.',
  shorter: 'Make the text more concise while preserving all key information and original language.',
  longer: 'Expand the text with useful, concrete detail while matching the tone and original language.',
  fix: 'Fix spelling, grammar, and punctuation errors without changing the meaning or tone.',
  translate: 'Translate the text naturally (Chinese to English, or English/other language to Chinese).',
  continue: 'Continue writing naturally from the preceding context in the same tone and language.',
  outline: 'Create a clear, structured outline with headings and concise bullet points.',
  summarize: 'Summarize the key points clearly and concisely in the same language.',
}

const TRAILING_SLASHES_RE = /\/+$/
const LINE_SPLIT_RE = /\r?\n/
const DATA_IMAGE_B64_PREFIX_RE = /^data:image\/[a-z+.-]+;base64,/i

function joinEndpoint(baseUrl: string, path: string): string {
  const cleanBase = baseUrl.replace(TRAILING_SLASHES_RE, '')
  const cleanPath = path.startsWith('/') ? path : `/${path}`
  return `${cleanBase}${cleanPath}`
}

function buildMessages(req: RichTextAiCompleteRequest, customSystem?: string): Array<{ role: 'system' | 'user', content: string }> {
  const formatHint = req.format === 'markdown'
    ? 'Return clean Markdown only, without wrapping fences or extra commentary.'
    : 'Return clean content (Markdown or simple HTML) only, without extra commentary.'
  const system = customSystem?.trim()
    ? `${customSystem.trim()}\n\n${formatHint}`
    : `You are a concise writing assistant embedded in a rich-text editor. ${formatHint}`

  const instruction = req.prompt?.trim()
    || ACTION_INSTRUCTIONS[req.action]
    || `Execute the writing action: ${req.action}`

  const parts: string[] = [`Instruction: ${instruction}`]
  if (req.selection.trim())
    parts.push(`Selected text:\n${req.selection}`)
  if (req.contextBefore.trim())
    parts.push(`Context before cursor:\n${req.contextBefore}`)
  if (req.contextAfter.trim())
    parts.push(`Context after cursor:\n${req.contextAfter}`)

  return [
    { role: 'system', content: system },
    { role: 'user', content: parts.join('\n\n') },
  ]
}

function extractDeltaFromJson(payload: unknown): string {
  if (!payload || typeof payload !== 'object')
    return ''
  const record = payload as Record<string, unknown>
  const choices = record.choices
  if (Array.isArray(choices) && choices.length > 0) {
    const first = choices[0] as Record<string, unknown> | undefined
    const delta = first?.delta as Record<string, unknown> | undefined
    if (typeof delta?.content === 'string')
      return delta.content
    const message = first?.message as Record<string, unknown> | undefined
    if (typeof message?.content === 'string')
      return message.content
    if (typeof first?.text === 'string')
      return first.text
  }
  if (typeof record.delta === 'string')
    return record.delta
  if (typeof record.content === 'string')
    return record.content
  if (typeof record.text === 'string')
    return record.text
  const nested = record.data as Record<string, unknown> | undefined
  if (nested && typeof nested === 'object') {
    if (typeof nested.content === 'string')
      return nested.content
    if (typeof nested.text === 'string')
      return nested.text
  }
  return ''
}

async function* readSseDeltas(body: ReadableStream<Uint8Array>, signal?: AbortSignal): AsyncGenerator<string> {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let closed = false
  const cancel = (): void => {
    if (!closed) {
      closed = true
      void reader.cancel().catch(() => undefined)
    }
  }
  signal?.addEventListener('abort', cancel, { once: true })
  try {
    while (!signal?.aborted) {
      const { value, done } = await reader.read()
      if (signal?.aborted)
        return
      closed = done
      buffer += done ? decoder.decode() : decoder.decode(value, { stream: true })
      const lines = buffer.split(LINE_SPLIT_RE)
      buffer = done ? '' : lines.pop() ?? ''
      for (const rawLine of lines) {
        if (signal?.aborted)
          return
        const line = rawLine.trim()
        if (!line.startsWith('data:'))
          continue
        const data = line.slice(5).trim()
        if (data === '[DONE]')
          return
        if (!data)
          continue
        let chunk: string
        try {
          chunk = extractDeltaFromJson(JSON.parse(data))
        }
        catch {
          chunk = data
        }
        if (chunk)
          yield chunk
      }
      if (done)
        return
    }
  }
  finally {
    signal?.removeEventListener('abort', cancel)
    cancel()
    reader.releaseLock()
  }
}

function base64ToFile(b64: string, name: string): File {
  const clean = b64.replace(DATA_IMAGE_B64_PREFIX_RE, '')
  const binary = atob(clean)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1)
    bytes[i] = binary.charCodeAt(i)
  return new File([bytes], name, { type: 'image/png' })
}

async function parseAiErrorMessage(response: Response, fallback: string): Promise<string> {
  const raw = (await response.text().catch(() => '')).trim()
  if (!raw)
    return fallback
  try {
    const parsed = JSON.parse(raw) as { error?: { message?: unknown }, message?: unknown }
    if (typeof parsed?.error?.message === 'string' && parsed.error.message.trim())
      return parsed.error.message.trim()
    if (typeof parsed?.message === 'string' && parsed.message.trim())
      return parsed.message.trim()
  }
  catch {
    // Non-JSON plain text error body.
  }
  return raw
}

function buildHeaders(config: RichTextAiConfig): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...config.headers,
  }
  if (config.apiKey && !headers.Authorization && !headers.authorization)
    headers.Authorization = `Bearer ${config.apiKey}`
  return headers
}

export function createOpenAiRichTextHandlers(
  config: RichTextAiConfig | undefined,
  options: {
    fetcher?: RichTextAiFetcher | undefined
    onUpload?: RichTextProps['onUpload'] | undefined
  } = {},
): {
  onAiComplete?: RichTextAiCompleteHandler
  onAiImage?: RichTextAiImageHandler
} {
  if (!config)
    return {}
  const fetcher: RichTextAiFetcher = options.fetcher ?? ((input, init) => fetch(input, init))
  const textUrl = config.url?.trim() || (config.baseUrl?.trim() ? joinEndpoint(config.baseUrl.trim(), '/chat/completions') : '')
  const imageUrl = config.imageUrl?.trim() || (config.baseUrl?.trim() ? joinEndpoint(config.baseUrl.trim(), '/images/generations') : '')
  const source = config.source?.trim() || 'richtext'

  const onAiComplete: RichTextAiCompleteHandler | undefined = textUrl
    ? async (request, signal) => {
      const body: Record<string, unknown> = {
        stream: true,
        messages: buildMessages(request, config.systemPrompt),
        metadata: {
          source,
          action: request.action,
        },
      }
      if (config.model)
        body.model = config.model
      const response = await fetcher(textUrl, {
        method: 'POST',
        headers: {
          ...buildHeaders(config),
          'Accept': 'text/event-stream, application/json',
          'X-Lumi-Source': source,
          'X-Lumi-Action': request.action,
        },
        body: JSON.stringify(body),
        signal,
      })
      if (!response.ok)
        throw new Error(await parseAiErrorMessage(response, `AI request failed (${response.status})`))
      const contentType = response.headers.get('content-type') ?? ''
      if (contentType.includes('text/event-stream') && response.body)
        return readSseDeltas(response.body, signal)
      if (contentType.includes('application/json')) {
        const json = await response.json()
        return extractDeltaFromJson(json)
      }
      return await response.text()
    }
    : undefined

  const onAiImage: RichTextAiImageHandler | undefined = imageUrl
    ? async (request: RichTextAiImageRequest, signal: AbortSignal) => {
      const size = IMAGE_SIZES[request.aspectRatio]?.[request.resolution] ?? '1024x1024'
      const body: Record<string, unknown> = {
        prompt: request.prompt,
        n: 1,
        size,
        aspect_ratio: request.aspectRatio,
        resolution: request.resolution,
      }
      if (config.imageModel)
        body.model = config.imageModel
      const response = await fetcher(imageUrl, {
        method: 'POST',
        headers: {
          ...buildHeaders(config),
          'X-Lumi-Source': source,
          'X-Lumi-Action': 'image',
        },
        body: JSON.stringify(body),
        signal,
      })
      if (!response.ok)
        throw new Error(await parseAiErrorMessage(response, `AI image request failed (${response.status})`))
      const json = await response.json() as Record<string, unknown>
      const dataField = json.data
      const firstItem = Array.isArray(dataField)
        ? (dataField[0] as Record<string, unknown> | undefined)
        : (dataField as Record<string, unknown> | undefined)
      const directUrl = (typeof firstItem?.url === 'string' && firstItem.url)
        || (typeof json.url === 'string' && json.url)
        || ''
      if (directUrl)
        return { url: directUrl, name: request.prompt.slice(0, 48) }
      const b64 = (typeof firstItem?.b64_json === 'string' && firstItem.b64_json)
        || (typeof json.b64_json === 'string' && json.b64_json)
        || ''
      if (b64) {
        if (options.onUpload) {
          const file = base64ToFile(b64, `ai-image-${Date.now()}.png`)
          return await options.onUpload(file, 'image')
        }
        const dataUrl = b64.startsWith('data:') ? b64 : `data:image/png;base64,${b64}`
        return { url: dataUrl, name: request.prompt.slice(0, 48) }
      }
      throw new Error('AI image response did not include url or b64_json')
    }
    : undefined

  return { onAiComplete, onAiImage }
}
