'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import {
  useCreateConfirmationCard,
  useCreateGroupSession,
  useCreateNotifyMe,
  useCreatePeerLink,
  useCreateVisualApproval,
  useEngagementConfirmationCards,
  useEngagementGroupSessions,
  useEngagementInquiries,
  useEngagementNotifyMe,
  useEngagementOverview,
  useEngagementPeerLinks,
  useEngagementVisualApprovals,
  useRevokePeerLink,
  useUpdateLivePulse,
} from '@hisabche/api'
import { Badge } from '../badge'
import { Button } from '../button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../card'
import { Input } from '../input'

type EngagementTabKey =
  | 'links'
  | 'inquiries'
  | 'visualApprovals'
  | 'livePulse'
  | 'decisionGuide'
  | 'demandAndGroup'
  | 'chatCards'
  | 'peerNetwork'

export function EngagementHubContainer() {
  const t = useTranslations('engagement')
  const [activeTab, setActiveTab] = React.useState<EngagementTabKey>('links')

  const overview = useEngagementOverview()
  const inquiries = useEngagementInquiries()
  const approvals = useEngagementVisualApprovals()
  const notifyMe = useEngagementNotifyMe()
  const cards = useEngagementConfirmationCards()
  const groups = useEngagementGroupSessions()
  const peers = useEngagementPeerLinks()

  const updatePulse = useUpdateLivePulse()
  const createApproval = useCreateVisualApproval()
  const createNotifyMe = useCreateNotifyMe()
  const createCard = useCreateConfirmationCard()
  const createGroup = useCreateGroupSession()
  const createPeer = useCreatePeerLink()
  const revokePeer = useRevokePeerLink()

  const [pulseColor, setPulseColor] = React.useState<'QUIET' | 'MODERATE' | 'BUSY' | 'OFFLINE'>(
    'QUIET',
  )
  const [pulseWait, setPulseWait] = React.useState('10')
  const [approvalTitle, setApprovalTitle] = React.useState('')
  const [approvalMedia, setApprovalMedia] = React.useState('')
  const [notifyItem, setNotifyItem] = React.useState('')
  const [notifyPhone, setNotifyPhone] = React.useState('')
  const [cardMsg, setCardMsg] = React.useState('')
  const [groupTitle, setGroupTitle] = React.useState('')
  const [peerId, setPeerId] = React.useState('')
  const [peerName, setPeerName] = React.useState('')

  const tabs: Array<{ key: EngagementTabKey; label: string }> = [
    { key: 'links', label: t('tabs.links') },
    { key: 'inquiries', label: t('tabs.inquiries') },
    { key: 'visualApprovals', label: t('tabs.visualApprovals') },
    { key: 'livePulse', label: t('tabs.livePulse') },
    { key: 'decisionGuide', label: t('tabs.decisionGuide') },
    { key: 'demandAndGroup', label: t('tabs.demandAndGroup') },
    { key: 'chatCards', label: t('tabs.chatCards') },
    { key: 'peerNetwork', label: t('tabs.peerNetwork') },
  ]

  const slug = overview.data?.slug ?? 'workspace'

  return (
    <div className="space-y-4 p-4">
      <Card>
        <CardHeader>
          <CardTitle>{t('title')}</CardTitle>
          <CardDescription>{t('labels.defaultOffHint')}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {tabs.map((tab) => (
            <Button
              key={tab.key}
              variant={activeTab === tab.key ? 'default' : 'outline'}
              size="sm"
              onClick={() => setActiveTab(tab.key)}
            >
              {tab.label}
            </Button>
          ))}
        </CardContent>
      </Card>

      {activeTab === 'links' && (
        <Card>
          <CardHeader>
            <CardTitle>{t('tabs.links')}</CardTitle>
            <CardDescription>{`/p/${slug}`}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[
              `/p/${slug}`,
              `/p/${slug}/book`,
              `/p/${slug}/inquire`,
              `/p/${slug}/approve/[token]`,
              `/p/${slug}/group/[token]`,
              `/p/${slug}/passport/[token]`,
            ].map((routePath) => (
              <div
                key={routePath}
                className="rounded-lg border border-border bg-card p-3 text-start text-sm"
              >
                <div className="font-mono text-xs text-muted-foreground">{routePath}</div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {activeTab === 'inquiries' && (
        <Card>
          <CardHeader>
            <CardTitle>{t('tabs.inquiries')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {(inquiries.data ?? []).map((row) => (
              <div
                key={String(row.id)}
                className="flex items-center justify-between rounded border border-border p-3 text-sm"
              >
                <span>{String(row.customerName ?? row.customerPhone ?? row.id)}</span>
                <Badge>{String(row.status ?? 'OPEN')}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {activeTab === 'visualApprovals' && (
        <Card>
          <CardHeader>
            <CardTitle>{t('tabs.visualApprovals')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <Input
                value={approvalTitle}
                onChange={(e) => setApprovalTitle(e.target.value)}
                placeholder={t('engines.visualApproval')}
              />
              <Input
                value={approvalMedia}
                onChange={(e) => setApprovalMedia(e.target.value)}
                placeholder="https://..."
              />
              <Button
                disabled={
                  !approvalTitle.trim() || !approvalMedia.trim() || createApproval.isPending
                }
                onClick={() => {
                  createApproval.mutate({
                    title: approvalTitle.trim(),
                    mediaUrls: [approvalMedia.trim()],
                    expiryHours: 24,
                  })
                  setApprovalTitle('')
                  setApprovalMedia('')
                }}
              >
                {t('actions.createApproval')}
              </Button>
            </div>
            {(approvals.data ?? []).map((row) => (
              <div
                key={String(row.id)}
                className="flex items-center justify-between rounded border border-border p-3 text-sm"
              >
                <span>{String(row.title)}</span>
                <Badge>{String(row.status)}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {activeTab === 'livePulse' && (
        <Card>
          <CardHeader>
            <CardTitle>{t('tabs.livePulse')}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-2">
            {(['QUIET', 'MODERATE', 'BUSY', 'OFFLINE'] as const).map((c) => (
              <Button
                key={c}
                variant={pulseColor === c ? 'default' : 'outline'}
                size="sm"
                onClick={() => setPulseColor(c)}
              >
                {c}
              </Button>
            ))}
            <Input
              className="w-28"
              type="number"
              value={pulseWait}
              onChange={(e) => setPulseWait(e.target.value)}
            />
            <Button
              disabled={updatePulse.isPending}
              onClick={() =>
                updatePulse.mutate({
                  color: pulseColor,
                  waitMinutes: Number(pulseWait) || 0,
                  remainingCount: null,
                })
              }
            >
              {t('actions.updatePulse')}
            </Button>
          </CardContent>
        </Card>
      )}

      {activeTab === 'decisionGuide' && (
        <Card>
          <CardHeader>
            <CardTitle>{t('engines.decisionGuide')}</CardTitle>
            <CardDescription>{`/p/${slug}/inquire`}</CardDescription>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            {t('labels.defaultOffHint')}
          </CardContent>
        </Card>
      )}

      {activeTab === 'demandAndGroup' && (
        <Card>
          <CardHeader>
            <CardTitle>{t('tabs.demandAndGroup')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Input
                value={notifyItem}
                onChange={(e) => setNotifyItem(e.target.value)}
                placeholder={t('engines.notifyMe')}
              />
              <Input
                value={notifyPhone}
                onChange={(e) => setNotifyPhone(e.target.value)}
                placeholder="+989..."
              />
              <Button
                disabled={!notifyItem.trim() || !notifyPhone.trim() || createNotifyMe.isPending}
                onClick={() => {
                  createNotifyMe.mutate({
                    itemLabel: notifyItem.trim(),
                    customerPhone: notifyPhone.trim(),
                    isVip: true,
                  })
                  setNotifyItem('')
                  setNotifyPhone('')
                }}
              >
                {t('actions.addNotifyMe')}
              </Button>
            </div>
            <div className="flex flex-wrap gap-2">
              <Input
                value={groupTitle}
                onChange={(e) => setGroupTitle(e.target.value)}
                placeholder={t('engines.groupBuying')}
              />
              <Button
                disabled={!groupTitle.trim() || createGroup.isPending}
                onClick={() => {
                  createGroup.mutate({
                    mode: 'GROUP_BUY',
                    title: groupTitle.trim(),
                    capacity: 10,
                    items: [{ id: 'item-1', label: groupTitle.trim(), quantity: 1 }],
                  })
                  setGroupTitle('')
                }}
              >
                {t('actions.createGroup')}
              </Button>
            </div>
            <div className="space-y-2">
              {(notifyMe.data ?? []).map((row) => (
                <div
                  key={String(row.id)}
                  className="flex items-center justify-between rounded border border-border p-2 text-sm"
                >
                  <span>{String(row.itemLabel)}</span>
                  <Badge>{String(row.status)}</Badge>
                </div>
              ))}
              {(groups.data ?? []).map((row) => (
                <div
                  key={String(row.id)}
                  className="flex items-center justify-between rounded border border-border p-2 text-sm"
                >
                  <span>{String(row.title)}</span>
                  <Badge>{String(row.mode)}</Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {activeTab === 'chatCards' && (
        <Card>
          <CardHeader>
            <CardTitle>{t('tabs.chatCards')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <Input
                value={cardMsg}
                onChange={(e) => setCardMsg(e.target.value)}
                placeholder={t('engines.confirmationCard')}
              />
              <Button
                disabled={!cardMsg.trim() || createCard.isPending}
                onClick={() => {
                  createCard.mutate({
                    sourceType: 'TEXT',
                    rawMessage: cardMsg.trim(),
                    items: [{ label: cardMsg.trim(), quantity: 1, unitPriceMinor: 0 }],
                    totalMinor: 0,
                  })
                  setCardMsg('')
                }}
              >
                {t('actions.createCard')}
              </Button>
            </div>
            {(cards.data ?? []).map((row) => (
              <div
                key={String(row.id)}
                className="flex items-center justify-between rounded border border-border p-2 text-sm"
              >
                <span>{String(row.rawMessage)}</span>
                <Badge>{String(row.status)}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {activeTab === 'peerNetwork' && (
        <Card>
          <CardHeader>
            <CardTitle>{t('tabs.peerNetwork')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <Input
                value={peerId}
                onChange={(e) => setPeerId(e.target.value)}
                placeholder="UUID"
              />
              <Input
                value={peerName}
                onChange={(e) => setPeerName(e.target.value)}
                placeholder={t('engines.peerTradeNetwork')}
              />
              <Button
                disabled={!peerId.trim() || !peerName.trim() || createPeer.isPending}
                onClick={() => {
                  createPeer.mutate({
                    peerWorkspaceId: peerId.trim(),
                    peerName: peerName.trim(),
                  })
                  setPeerId('')
                  setPeerName('')
                }}
              >
                {t('actions.addPeer')}
              </Button>
            </div>
            {(peers.data ?? []).map((row) => (
              <div
                key={String(row.id)}
                className="flex items-center justify-between rounded border border-border p-2 text-sm"
              >
                <span>{String(row.peerName)}</span>
                <div className="flex items-center gap-2">
                  <Badge>{String(row.status)}</Badge>
                  {row.status === 'ACTIVE' && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => revokePeer.mutate(String(row.id))}
                    >
                      {t('actions.revokePeer')}
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
