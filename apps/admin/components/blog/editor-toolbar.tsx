'use client'

// ============================================
// apps/admin/components/blog/editor-toolbar.tsx
//
// Every control maps to markup the server sanitiser keeps: fonts and sizes from
// the shared lists, no colour, no free family. Insert link and image live in
// ./editor-panels.
// ============================================

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { useEditorState, type Editor } from '@tiptap/react'
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Code,
  Heading2,
  Heading3,
  Heading4,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Quote,
  Redo2,
  SquareCode,
  Strikethrough,
  Table as TableIcon,
  Underline as UnderlineIcon,
  Undo2,
} from 'lucide-react'
import { BLOG_FONT_FAMILIES, BLOG_FONT_SIZES, type BlogLocale } from '@hisabche/validation'

import { Button, SelectField } from '@/components/ui'
import { cn } from '@/lib/utils'

import { ImageAltEditor, ImagePanel, LinkPanel } from './editor-panels'

function ToolButton({
  label,
  active = false,
  disabled = false,
  onClick,
  children,
}: {
  label: string
  active?: boolean
  disabled?: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-40',
        active && 'bg-accent text-foreground',
      )}
    >
      {children}
    </button>
  )
}

export function Toolbar({ editor, locale }: { editor: Editor; locale: BlogLocale }) {
  const t = useTranslations()
  const [panel, setPanel] = useState<'link' | 'image' | null>(null)

  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      h2: e.isActive('heading', { level: 2 }),
      h3: e.isActive('heading', { level: 3 }),
      h4: e.isActive('heading', { level: 4 }),
      bold: e.isActive('bold'),
      italic: e.isActive('italic'),
      underline: e.isActive('underline'),
      strike: e.isActive('strike'),
      code: e.isActive('code'),
      codeBlock: e.isActive('codeBlock'),
      bullet: e.isActive('bulletList'),
      ordered: e.isActive('orderedList'),
      quote: e.isActive('blockquote'),
      link: e.isActive('link'),
      table: e.isActive('table'),
      image: e.isActive('image'),
      imageAlt: (e.getAttributes('image').alt as string | undefined) ?? '',
      fontFamily: (e.getAttributes('textStyle').fontFamily as string | undefined) ?? '',
      fontSize: (e.getAttributes('textStyle').fontSize as string | undefined) ?? '',
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  })

  const chain = () => editor.chain().focus()
  const label = (key: string) => t(`admin.blog.editor.${key}`)

  return (
    <div className="sticky top-0 z-10 border-b border-border bg-card/95 backdrop-blur">
      <div className="flex flex-wrap items-center gap-0.5 p-2">
        <ToolButton
          label={label('undo')}
          disabled={!state.canUndo}
          onClick={() => chain().undo().run()}
        >
          <Undo2 className="h-4 w-4" />
        </ToolButton>
        <ToolButton
          label={label('redo')}
          disabled={!state.canRedo}
          onClick={() => chain().redo().run()}
        >
          <Redo2 className="h-4 w-4" />
        </ToolButton>
        <span className="mx-1 h-6 w-px bg-border" aria-hidden="true" />
        <ToolButton
          label={label('h2')}
          active={state.h2}
          onClick={() => chain().toggleHeading({ level: 2 }).run()}
        >
          <Heading2 className="h-4 w-4" />
        </ToolButton>
        <ToolButton
          label={label('h3')}
          active={state.h3}
          onClick={() => chain().toggleHeading({ level: 3 }).run()}
        >
          <Heading3 className="h-4 w-4" />
        </ToolButton>
        <ToolButton
          label={label('h4')}
          active={state.h4}
          onClick={() => chain().toggleHeading({ level: 4 }).run()}
        >
          <Heading4 className="h-4 w-4" />
        </ToolButton>
        <span className="mx-1 h-6 w-px bg-border" aria-hidden="true" />
        <ToolButton
          label={label('bold')}
          active={state.bold}
          onClick={() => chain().toggleBold().run()}
        >
          <Bold className="h-4 w-4" />
        </ToolButton>
        <ToolButton
          label={label('italic')}
          active={state.italic}
          onClick={() => chain().toggleItalic().run()}
        >
          <Italic className="h-4 w-4" />
        </ToolButton>
        <ToolButton
          label={label('underline')}
          active={state.underline}
          onClick={() => chain().toggleUnderline().run()}
        >
          <UnderlineIcon className="h-4 w-4" />
        </ToolButton>
        <ToolButton
          label={label('strike')}
          active={state.strike}
          onClick={() => chain().toggleStrike().run()}
        >
          <Strikethrough className="h-4 w-4" />
        </ToolButton>
        <ToolButton
          label={label('code')}
          active={state.code}
          onClick={() => chain().toggleCode().run()}
        >
          <Code className="h-4 w-4" />
        </ToolButton>
        <span className="mx-1 h-6 w-px bg-border" aria-hidden="true" />
        <ToolButton
          label={label('bulletList')}
          active={state.bullet}
          onClick={() => chain().toggleBulletList().run()}
        >
          <List className="h-4 w-4" />
        </ToolButton>
        <ToolButton
          label={label('orderedList')}
          active={state.ordered}
          onClick={() => chain().toggleOrderedList().run()}
        >
          <ListOrdered className="h-4 w-4" />
        </ToolButton>
        <ToolButton
          label={label('quote')}
          active={state.quote}
          onClick={() => chain().toggleBlockquote().run()}
        >
          <Quote className="h-4 w-4" />
        </ToolButton>
        <ToolButton
          label={label('codeBlock')}
          active={state.codeBlock}
          onClick={() => chain().toggleCodeBlock().run()}
        >
          <SquareCode className="h-4 w-4" />
        </ToolButton>
        <ToolButton label={label('hr')} onClick={() => chain().setHorizontalRule().run()}>
          <Minus className="h-4 w-4" />
        </ToolButton>
        <span className="mx-1 h-6 w-px bg-border" aria-hidden="true" />
        <ToolButton
          label={label('link')}
          active={state.link || panel === 'link'}
          onClick={() => setPanel(panel === 'link' ? null : 'link')}
        >
          <Link2 className="h-4 w-4" />
        </ToolButton>
        <ToolButton
          label={label('image')}
          active={state.image || panel === 'image'}
          onClick={() => setPanel(panel === 'image' ? null : 'image')}
        >
          <ImagePlus className="h-4 w-4" />
        </ToolButton>
        <ToolButton
          label={label('table')}
          active={state.table}
          onClick={() => chain().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}
        >
          <TableIcon className="h-4 w-4" />
        </ToolButton>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-border px-2 py-2 text-xs">
        <label className="flex items-center gap-1">
          <span className="text-muted-foreground">{label('font')}</span>
          <SelectField
            className="h-8 w-40"
            value={state.fontFamily}
            onChange={(value) =>
              value ? chain().setFontFamily(value).run() : chain().unsetFontFamily().run()
            }
            options={[
              { value: '', label: label('fontDefault') },
              ...Object.entries(BLOG_FONT_FAMILIES).map(([key, value]) => ({
                value,
                label: label(`fonts.${key}`),
              })),
            ]}
            aria-label={label('font')}
          />
        </label>
        <label className="flex items-center gap-1">
          <span className="text-muted-foreground">{label('size')}</span>
          <SelectField
            className="h-8 w-28"
            value={state.fontSize}
            onChange={(value) =>
              value ? chain().setFontSize(value).run() : chain().unsetFontSize().run()
            }
            options={[
              { value: '', label: label('sizeDefault') },
              ...BLOG_FONT_SIZES.map((size) => ({ value: size, label: size })),
            ]}
            aria-label={label('size')}
          />
        </label>
        <span className="mx-1 h-6 w-px bg-border" aria-hidden="true" />
        <span className="text-muted-foreground">{label('direction')}</span>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => chain().setTextDirection('rtl').run()}
        >
          {label('rtl')}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => chain().setTextDirection('ltr').run()}
        >
          {label('ltr')}
        </Button>
        <span className="mx-1 h-6 w-px bg-border" aria-hidden="true" />
        <ToolButton label={label('alignStart')} onClick={() => chain().setTextAlign('start').run()}>
          {locale === 'en' ? <AlignLeft className="h-4 w-4" /> : <AlignRight className="h-4 w-4" />}
        </ToolButton>
        <ToolButton
          label={label('alignCenter')}
          onClick={() => chain().setTextAlign('center').run()}
        >
          <AlignCenter className="h-4 w-4" />
        </ToolButton>
        <ToolButton label={label('alignEnd')} onClick={() => chain().setTextAlign('end').run()}>
          {locale === 'en' ? <AlignRight className="h-4 w-4" /> : <AlignLeft className="h-4 w-4" />}
        </ToolButton>
        <ToolButton
          label={label('alignJustify')}
          onClick={() => chain().setTextAlign('justify').run()}
        >
          <AlignJustify className="h-4 w-4" />
        </ToolButton>
        {state.table ? (
          <>
            <span className="mx-1 h-6 w-px bg-border" aria-hidden="true" />
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => chain().addRowAfter().run()}
            >
              {label('addRow')}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => chain().addColumnAfter().run()}
            >
              {label('addColumn')}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => chain().deleteRow().run()}
            >
              {label('deleteRow')}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => chain().deleteColumn().run()}
            >
              {label('deleteColumn')}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => chain().deleteTable().run()}
            >
              {label('deleteTable')}
            </Button>
          </>
        ) : null}
        {state.image ? <ImageAltEditor editor={editor} alt={state.imageAlt} /> : null}
      </div>

      {panel === 'link' ? (
        <LinkPanel editor={editor} locale={locale} onDone={() => setPanel(null)} />
      ) : null}
      {panel === 'image' ? <ImagePanel editor={editor} onDone={() => setPanel(null)} /> : null}
    </div>
  )
}

/** Alt text of the selected image — editable, and required. */
