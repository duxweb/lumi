import type { RichTextMediaKind, RichTextUploadResult } from '../../catalog/props.js'
import { cleanPastedHtml } from './extensions.js'

type MammothModule = typeof import('mammoth')

let mammothPromise: Promise<MammothModule> | undefined

function loadMammoth(): Promise<MammothModule> {
  if (!mammothPromise) {
    mammothPromise = import('mammoth').then(
      mod => ((mod as unknown as { default?: MammothModule }).default ?? mod) as MammothModule,
      (error) => {
        mammothPromise = undefined
        throw error
      },
    )
  }
  return mammothPromise
}

const NON_ALNUM_RE = /[^a-z0-9]/g

function extensionFromMime(mime: string): string {
  const sub = mime.split('/')[1]?.split('+')[0]?.toLowerCase()
  if (!sub || sub === 'jpeg')
    return 'jpg'
  return sub.replace(NON_ALNUM_RE, '') || 'png'
}

/**
 * Lazily converts a `.docx` file to clean, sanitized HTML using `mammoth`.
 * When `onUpload` is supplied, embedded Word images are uploaded through the
 * unified Lumi upload pipeline so no bloated base64 data URIs are persisted.
 */
export async function importDocxFile(
  file: File,
  onUpload?: (file: File, kind: RichTextMediaKind) => Promise<RichTextUploadResult>,
): Promise<string> {
  const mammoth = await loadMammoth()
  const arrayBuffer = await file.arrayBuffer()
  let imageIndex = 0

  const result = await mammoth.convertToHtml(
    { arrayBuffer },
    {
      convertImage: mammoth.images.imgElement(async (image) => {
        const contentType = image.contentType || 'image/png'
        if (onUpload) {
          try {
            const bytes = await image.readAsArrayBuffer()
            imageIndex += 1
            const ext = extensionFromMime(contentType)
            const imgFile = new File([bytes], `word-image-${imageIndex}.${ext}`, { type: contentType })
            const uploaded = await onUpload(imgFile, 'image')
            if (uploaded?.url)
              return { src: uploaded.url }
          }
          catch {
            // Fall back to inline data URI if host upload fails for an individual image.
          }
        }
        const base64 = await image.readAsBase64String()
        return { src: `data:${contentType};base64,${base64}` }
      }),
    },
  )

  return cleanPastedHtml(result.value)
}
