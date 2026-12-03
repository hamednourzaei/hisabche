'use client'

import { useState } from 'react'
import { Button, Card, CardContent, CardHeader, CardTitle, Input } from '@/components/ui'
import {
  useAdminBlogIntelligenceLinks,
  useAdminCapacityKillSwitch,
  useAdminCmsPageAction,
  useAdminDecideUpgradeRequest,
  useAdminPatchBlogIntelligenceLink,
  useAdminRecordBillingLedger,
  useAdminSubscriptionHistory,
  useAdminUpdateReleaseAction,
  useAdminUserDetail,
  useAdminUsersList,
  useAdminValidatePluginManifest,
  useAdminWorkspaceInvoices,
  useAdminWorkspaceTransactions,
} from '@/hooks/use-admin-extensions'

export function AdminExtensionsPanel() {
  const [targetId, setTargetId] = useState('')
  const [reason, setReason] = useState('')

  const usersList = useAdminUsersList(true)
  const userDetail = useAdminUserDetail(targetId || undefined)
  const subHistory = useAdminSubscriptionHistory(targetId || undefined)
  const wsInvoices = useAdminWorkspaceInvoices(targetId || undefined)
  const wsTransactions = useAdminWorkspaceTransactions(targetId || undefined)
  const blogLinks = useAdminBlogIntelligenceLinks(targetId || undefined)

  const recordLedger = useAdminRecordBillingLedger()
  const killSwitch = useAdminCapacityKillSwitch()
  const releaseAction = useAdminUpdateReleaseAction()
  const patchBlogLink = useAdminPatchBlogIntelligenceLink()
  const validateManifest = useAdminValidatePluginManifest()
  const cmsAction = useAdminCmsPageAction()
  const decideUpgrade = useAdminDecideUpgradeRequest()

  return (
    <Card>
      <CardHeader>
        <CardTitle>Admin Extended Operations</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-xs">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <Input
            value={targetId}
            onChange={(e) => setTargetId(e.target.value)}
            placeholder="Target UUID"
          />
          <Input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Reason / Note"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="destructive"
            onClick={() => void killSwitch.mutateAsync({ enabled: true, reason })}
          >
            Capacity Kill-Switch
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              targetId && void recordLedger.mutateAsync({ workspaceId: targetId, reason })
            }
          >
            Record Billing Ledger
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => void releaseAction.mutateAsync({ action: 'create', body: {} })}
          >
            Create Release
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              targetId &&
              void releaseAction.mutateAsync({ action: 'promote', releaseId: targetId, reason })
            }
          >
            Promote Release
          </Button>
          <Button
            size="sm"
            variant="destructive"
            onClick={() =>
              targetId &&
              void releaseAction.mutateAsync({ action: 'halt', releaseId: targetId, reason })
            }
          >
            Halt Release
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => targetId && void patchBlogLink.mutateAsync({ id: targetId })}
          >
            Patch Blog Link
          </Button>
          <Button size="sm" variant="outline" onClick={() => void validateManifest.mutateAsync({})}>
            Validate Plugin Manifest
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              targetId && void cmsAction.mutateAsync({ id: targetId, action: 'publish' })
            }
          >
            Publish CMS Page
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              targetId && void cmsAction.mutateAsync({ id: targetId, action: 'archive' })
            }
          >
            Archive CMS Page
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              targetId &&
              void decideUpgrade.mutateAsync({ id: targetId, action: 'approve', note: reason })
            }
          >
            Approve Upgrade
          </Button>
          <Button
            size="sm"
            variant="destructive"
            onClick={() =>
              targetId &&
              void decideUpgrade.mutateAsync({ id: targetId, action: 'reject', note: reason })
            }
          >
            Reject Upgrade
          </Button>
        </div>
        <pre className="max-h-40 overflow-auto rounded-xl bg-muted p-3">
          {JSON.stringify(
            {
              users: (usersList.data ?? []).length,
              userDetail: userDetail.data ?? null,
              subHistory: subHistory.data ?? [],
              wsInvoices: wsInvoices.data ?? [],
              wsTransactions: wsTransactions.data ?? [],
              blogLinks: blogLinks.data ?? [],
            },
            null,
            2,
          )}
        </pre>
      </CardContent>
    </Card>
  )
}
