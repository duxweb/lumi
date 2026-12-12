const LINE_BREAK_RE = /\r\n|\r|\n/

/**
 * Reads Server-Sent Events from a byte stream and yields each `data:` payload
 * parsed as JSON. Comments, `event:` and `id:` lines are ignored; a payload
 * spread over several `data:` lines is joined with line breaks, as in the SSE
 * specification. Stops at `[DONE]` or the end of the stream.
 */
export async function* parseSseJson<T>(body: ReadableStream<Uint8Array>, accepts: (value: unknown) => value is T, signal?: AbortSignal): AsyncGenerator<T> {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let data: string[] = []
  let closed = false
  const release = (): void => {
    if (closed)
      return
    closed = true
    void reader.cancel().catch(() => undefined)
  }
  signal?.addEventListener('abort', release, { once: true })
  try {
    if (signal?.aborted)
      return
    while (true) {
      const { done, value } = await reader.read()
      if (signal?.aborted)
        return
      closed = done
      buffer += done ? decoder.decode() : decoder.decode(value, { stream: true })
      // A trailing `\r` may be the first half of `\r\n`; hold it for the next read.
      const carry = !done && buffer.endsWith('\r') ? '\r' : ''
      const lines = (carry ? buffer.slice(0, -1) : buffer).split(LINE_BREAK_RE)
      buffer = done ? '' : (lines.pop() ?? '') + carry
      // The end of the stream dispatches an event that lacks its blank line.
      if (done)
        lines.push('')
      for (const line of lines) {
        if (line === '') {
          if (!data.length)
            continue
          const payload = data.join('\n')
          data = []
          if (payload === '[DONE]')
            return
          // A payload that is not JSON (a keep-alive word such as `ping`) is not a chunk.
          let chunk: unknown
          try {
            chunk = JSON.parse(payload)
          }
          catch {
            continue
          }
          if (accepts(chunk)) {
            yield chunk
            if (signal?.aborted)
              return
          }
          continue
        }
        if (line.startsWith(':'))
          continue
        const colon = line.indexOf(':')
        const field = colon === -1 ? line : line.slice(0, colon)
        if (field !== 'data')
          continue
        const raw = colon === -1 ? '' : line.slice(colon + 1)
        data.push(raw.startsWith(' ') ? raw.slice(1) : raw)
      }
      if (done)
        return
    }
  }
  finally {
    signal?.removeEventListener('abort', release)
    // [DONE] and an early consumer return may precede the end of the HTTP body.
    release()
    reader.releaseLock()
  }
}
