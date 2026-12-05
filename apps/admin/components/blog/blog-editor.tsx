'use client'

// The article editor: Tiptap (MIT) with the project's own vocabulary.
//
// Fonts and sizes come from @hisabche/validation — the SAME lists the server
// sanitiser keeps (backend/src/services/blog/blog.sanitize.ts). No colour
// picker, no free font family: what the author can make is exactly what the
// site will show. Images require alt text before they are inserted.
import { useTranslations } from 'next-intl'
import {
  EditorContent,
  useEditor,
  useEditorState,
  type Editor,
  type JSONContent,
} from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Image from '@tiptap/extension-image'
import { TableKit } from '@tiptap/extension-table'
import { FontFamily, FontSize, TextStyle } from '@tiptap/extension-text-style'
import TextAlign from '@tiptap/extension-text-align'
import { CharacterCount, Placeholder } from '@tiptap/extensions'
import { type BlogLocale } from '@hisabche/validation'

import { Toolbar } from './editor-toolbar'

export interface BlogEditorChange {
  html: string
  json: Record<string, unknown>
}

export function BlogEditor({
  locale,
  initialContent,
  onChange,
}: {
  locale: BlogLocale
  initialContent: Record<string, unknown> | null
  onChange: (value: BlogEditorChange) => void
}) {
  const t = useTranslations()
  const dir = locale === 'en' ? 'ltr' : 'rtl'

  const editor = useEditor({
    // Next renders this client component on the server too; Tiptap must not
    // build its DOM there (hydration mismatch).
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3, 4] },
        link: { openOnClick: false, autolink: true, defaultProtocol: 'https' },
      }),
      TextStyle,
      FontFamily,
      FontSize,
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      Image.configure({ inline: false, allowBase64: false }),
      TableKit.configure({ table: { resizable: false } }),
      Placeholder.configure({ placeholder: t('admin.blog.editor.placeholder') }),
      CharacterCount,
    ],
    content: (initialContent as JSONContent | null) ?? '',
    editorProps: {
      attributes: {
        dir,
        class: 'blog-prose min-h-[420px] max-w-none px-4 py-3 focus:outline-none',
      },
    },
    onUpdate: ({ editor: e }) =>
      onChange({ html: e.getHTML(), json: e.getJSON() as Record<string, unknown> }),
  })

  if (!editor) {
    return (
      <div className="min-h-[480px] rounded-2xl border border-border bg-card" aria-busy="true" />
    )
  }

  return (
    <div className="rounded-2xl border border-border bg-card">
      <Toolbar editor={editor} locale={locale} />
      <EditorContent editor={editor} />
      <WordCount editor={editor} />
    </div>
  )
}

function WordCount({ editor }: { editor: Editor }) {
  const t = useTranslations()
  const words = useEditorState({
    editor,
    selector: (s) => s.editor.storage.characterCount.words() as number,
  })
  return (
    <p className="border-t border-border px-4 py-2 text-xs text-muted-foreground">
      {t('admin.blog.editor.words', { count: words })}
    </p>
  )
}
