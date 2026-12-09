import type { Extensions } from '@tiptap/core'
import Highlight from '@tiptap/extension-highlight'
import { TaskItem, TaskList } from '@tiptap/extension-list'
import Subscript from '@tiptap/extension-subscript'
import Superscript from '@tiptap/extension-superscript'
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table'
import TextAlign from '@tiptap/extension-text-align'
import { Color, FontSize, LineHeight, TextStyle } from '@tiptap/extension-text-style'
import { CharacterCount, Placeholder } from '@tiptap/extensions'
import StarterKit from '@tiptap/starter-kit'
import DOMPurify from 'dompurify'
import { LumiAttachment, LumiImage, LumiVideo } from './nodes.js'

export interface RichTextExtensionOptions {
  placeholder?: string
}

export function createRichTextExtensions(options: RichTextExtensionOptions = {}): Extensions {
  return [
    StarterKit.configure({
      heading: { levels: [1, 2, 3, 4, 5, 6] },
      link: {
        openOnClick: false,
        autolink: true,
        HTMLAttributes: { rel: 'noopener noreferrer nofollow' },
      },
    }),
    TextStyle,
    Color,
    FontSize,
    LineHeight,
    Highlight.configure({ multicolor: true }),
    TextAlign.configure({ types: ['heading', 'paragraph'] }),
    Subscript,
    Superscript,
    Table.configure({ resizable: true }),
    TableRow,
    TableHeader,
    TableCell,
    TaskList,
    TaskItem.configure({ nested: true }),
    Placeholder.configure({ placeholder: options.placeholder ?? '' }),
    CharacterCount,
    LumiImage.configure({ inline: false, allowBase64: true }),
    LumiVideo,
    LumiAttachment,
  ]
}

export function sanitizeRichTextHtml(html: string): string {
  if (!html)
    return ''
  return DOMPurify.sanitize(html, {
    ADD_TAGS: ['video', 'source', 'colgroup', 'col'],
    ADD_ATTR: [
      'controls',
      'target',
      'rel',
      'download',
      'colspan',
      'rowspan',
      'colwidth',
      'data-align',
      'data-size',
      'data-lumi-attachment',
      'data-type',
      'data-checked',
      'style',
      'width',
      'height',
    ],
  })
}
