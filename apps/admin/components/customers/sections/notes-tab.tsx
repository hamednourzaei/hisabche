'use client'

// ============================================
// notes-tab.tsx
// ============================================

import { useTranslations } from 'next-intl'
import type { Workspace360Data } from '@/hooks/use-admin-customers'
import type { AdminLocale } from '@/components/admin-shell/admin-nav'

import { Badge, Button, Input, TabsContent, Textarea } from '@/components/ui'
import { adminDateTime } from '@/lib/admin-format'

export interface NotesTabProps {
  data: Workspace360Data
  dateLocale: AdminLocale
  newNote: string
  newTags: string
  setNewNote: (value: string) => void
  setNewTags: (value: string) => void
  handleAddNote: () => Promise<void>
  isAddingNote: boolean
}

export function NotesTab({
  data,
  dateLocale,
  newNote,
  newTags,
  setNewNote,
  setNewTags,
  handleAddNote,
  isAddingNote,
}: NotesTabProps) {
  const t = useTranslations()
  return (
    <TabsContent value="notes" className="space-y-4 mt-4 text-xs">
      <div className="p-3 rounded-xl border border-border bg-card space-y-2">
        <div className="font-medium text-foreground">{t('admin.customers.newNoteTitle')}</div>
        <Textarea
          placeholder={t('admin.customers.notePlaceholder')}
          value={newNote}
          onChange={(e) => setNewNote(e.target.value)}
          rows={2}
        />
        <Input
          placeholder={t('admin.customers.tagsPlaceholder')}
          value={newTags}
          onChange={(e) => setNewTags(e.target.value)}
        />
        <Button
          size="sm"
          onClick={() => void handleAddNote()}
          disabled={isAddingNote || !newNote.trim()}
        >
          {isAddingNote ? t('app.loading') : t('admin.customers.saveNote')}
        </Button>
      </div>

      {data.notes.length === 0 ? (
        <p className="text-center text-muted-foreground py-4">{t('admin.customers.noNotes')}</p>
      ) : (
        <div className="space-y-2">
          {data.notes.map((n) => (
            <div key={n.id} className="p-3 rounded-xl border border-border bg-muted/20 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-foreground">{n.admin_email}</span>
                <span className="text-muted-foreground tabular-nums">
                  {adminDateTime(n.created_at, dateLocale)}
                </span>
              </div>
              <p className="text-foreground whitespace-pre-wrap">{n.note}</p>
              {n.tags.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-1">
                  {n.tags.map((tag) => (
                    <Badge key={tag} variant="secondary" className="text-xs">
                      {tag}
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </TabsContent>
  )
}
