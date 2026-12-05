'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'

import {
  Badge,
  EmptyState,
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  Skeleton,
  Tabs,
  TabsList,
  TabsTrigger,
} from '@/components/ui'
import {
  useWorkspace360,
  useManageUser,
  useCreateSupportSession,
  useAddWorkspaceNote,
} from '@/hooks/use-admin-customers'
import { StepUpDialog } from '@/components/admin-shell/step-up-dialog'
import { useAdminLocale } from '@/hooks/use-admin-locale'

import { ComplianceTab } from './sections/compliance-tab'
import { MembersTab } from './sections/members-tab'
import { NotesTab } from './sections/notes-tab'
import { OverviewTab } from './sections/overview-tab'
import { SupportTab } from './sections/support-tab'
import type { UserAction } from './sections/types'

interface Workspace360SheetProps {
  workspaceId: string | null
  onClose: () => void
}

export function Workspace360Sheet({ workspaceId, onClose }: Workspace360SheetProps) {
  const dateLocale = useAdminLocale()
  const t = useTranslations()
  const { data, isLoading, isError } = useWorkspace360(workspaceId)
  const { mutateAsync: manageUser } = useManageUser()
  const { mutateAsync: createSupportSession } = useCreateSupportSession()
  const { mutateAsync: addNote, isPending: isAddingNote } = useAddWorkspaceNote()

  const [activeTab, setActiveTab] = useState('overview')
  const [newNote, setNewNote] = useState('')
  const [newTags, setNewTags] = useState('')

  const [userActionTarget, setUserActionTarget] = useState<{
    userId: string
    action: UserAction
  } | null>(null)

  const [supportPromptOpen, setSupportPromptOpen] = useState(false)

  const handleUserActionConfirm = async ({ stepUpTimestamp }: { stepUpTimestamp: string }) => {
    if (!userActionTarget) return
    await manageUser({
      userId: userActionTarget.userId,
      action: userActionTarget.action,
      stepUpTimestamp,
    })
    setUserActionTarget(null)
  }

  const handleSupportSessionConfirm = async ({
    stepUpTimestamp,
    reason,
  }: {
    stepUpTimestamp: string
    reason?: string
  }) => {
    if (!workspaceId || !reason) return
    await createSupportSession({
      workspaceId,
      reason,
      stepUpTimestamp,
    })
    setSupportPromptOpen(false)
  }

  const handleAddNote = async () => {
    if (!workspaceId || !newNote.trim()) return
    const tags = newTags
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean)
    await addNote({ workspaceId, note: newNote.trim(), tags })
    setNewNote('')
    setNewTags('')
  }

  const ws = data?.workspace

  return (
    <Sheet open={Boolean(workspaceId)} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="end" className="w-full sm:max-w-2xl overflow-y-auto">
        <SheetHeader className="text-start pb-4 border-b border-border">
          <div className="flex items-center justify-between">
            <SheetTitle className="text-base font-bold">
              {isLoading ? (
                <Skeleton className="h-6 w-48" />
              ) : (
                <>
                  <span>{ws?.name ?? t('admin.customers.workspace360')}</span>
                  <Badge variant="outline" className="ms-2 font-mono text-xs">
                    {workspaceId?.slice(0, 8)}...
                  </Badge>
                </>
              )}
            </SheetTitle>
          </div>
        </SheetHeader>

        {isLoading && (
          <div className="space-y-4 py-6">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-48 w-full" />
          </div>
        )}

        {isError && !isLoading && (
          <div className="py-12">
            <EmptyState
              title={t('admin.customers.loadError')}
              description={t('admin.customers.loadErrorHint')}
            />
          </div>
        )}

        {data && !isLoading && (
          <Tabs value={activeTab} onValueChange={setActiveTab} className="mt-4">
            <TabsList className="grid grid-cols-5 w-full text-xs">
              <TabsTrigger value="overview">{t('admin.customers.tabs.overview')}</TabsTrigger>
              <TabsTrigger value="members">{t('admin.customers.tabs.members')}</TabsTrigger>
              <TabsTrigger value="notes">{t('admin.customers.tabs.notes')}</TabsTrigger>
              <TabsTrigger value="support">{t('admin.customers.tabs.support')}</TabsTrigger>
              <TabsTrigger value="compliance">{t('admin.customers.tabs.compliance')}</TabsTrigger>
            </TabsList>

            <OverviewTab workspaceId={workspaceId} data={data} dateLocale={dateLocale} />

            <MembersTab
              data={data}
              dateLocale={dateLocale}
              onUserAction={(userId, action) => setUserActionTarget({ userId, action })}
            />

            <NotesTab
              data={data}
              dateLocale={dateLocale}
              newNote={newNote}
              newTags={newTags}
              setNewNote={setNewNote}
              setNewTags={setNewTags}
              handleAddNote={handleAddNote}
              isAddingNote={isAddingNote}
            />

            <SupportTab
              data={data}
              dateLocale={dateLocale}
              onOpenSupport={() => setSupportPromptOpen(true)}
            />

            <ComplianceTab data={data} dateLocale={dateLocale} />
          </Tabs>
        )}

        <StepUpDialog
          open={Boolean(userActionTarget)}
          onOpenChange={(open) => !open && setUserActionTarget(null)}
          title={t('admin.customers.userActionTitle')}
          description={t('admin.customers.userActionDesc', {
            action: userActionTarget?.action ?? '',
          })}
          destructive={userActionTarget?.action === 'suspend'}
          onConfirm={handleUserActionConfirm}
        />

        <StepUpDialog
          open={supportPromptOpen}
          onOpenChange={setSupportPromptOpen}
          title={t('admin.customers.createSupportTitle')}
          description={t('admin.customers.createSupportDesc')}
          requireReason
          reasonLabel={t('admin.customers.supportReasonLabel')}
          confirmLabel={t('admin.customers.createSupportConfirm')}
          onConfirm={handleSupportSessionConfirm}
        />
      </SheetContent>
    </Sheet>
  )
}
