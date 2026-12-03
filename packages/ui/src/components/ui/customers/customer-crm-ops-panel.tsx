'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { Users } from 'lucide-react'
import { toIsoDay } from '@hisabche/formatting'
import {
  useAbandonedSessions,
  useAddServiceSessionParticipant,
  useAppointments,
  useCheckPeerLinks,
  useCreateAppointment,
  useCreateOpportunity,
  useCreateVehicle,
  useMyCapabilities,
  useRemoveServiceSessionParticipant,
  useServiceDeliverySessionDetail,
  useUpdateOpportunity,
  useVehicles,
} from '@hisabche/api'
import { Button } from '../button'
import { Card, CardContent, CardHeader, CardTitle } from '../card'
import { Input } from '../input'
import { StructuredDataView } from '../unwired/structured-kv'

export function CustomerCrmOpsPanel() {
  const t = useTranslations('unwired')
  const caps = useMyCapabilities()
  const canRead = caps.can('customer.read') === true
  const [customerId, setCustomerId] = useState('')
  const [sessionId, setSessionId] = useState('')
  const [oppTitle, setOppTitle] = useState('')
  const [plate, setPlate] = useState('')

  const appointments = useAppointments()
  const vehicles = useVehicles()
  const abandoned = useAbandonedSessions(24)
  const sessionDetail = useServiceDeliverySessionDetail(sessionId || undefined)
  const createAppointment = useCreateAppointment()
  const createOpp = useCreateOpportunity()
  const updateOpp = useUpdateOpportunity()
  const createVehicle = useCreateVehicle()
  const checkPeerLinks = useCheckPeerLinks()
  const addParticipant = useAddServiceSessionParticipant()
  const removeParticipant = useRemoveServiceSessionParticipant()

  if (!canRead) return null

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Users className="size-4" aria-hidden="true" />
          <span>{t('workbench.sections.crmOps')}</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
          <Input
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
            placeholder={t('workbench.fields.customerId')}
          />
          <Input
            value={sessionId}
            onChange={(e) => setSessionId(e.target.value)}
            placeholder={t('workbench.fields.sessionId')}
          />
          <Input
            value={oppTitle}
            onChange={(e) => setOppTitle(e.target.value)}
            placeholder={t('workbench.fields.title')}
          />
          <Input
            value={plate}
            onChange={(e) => setPlate(e.target.value)}
            placeholder={t('workbench.fields.plate')}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            disabled={!oppTitle.trim() || createOpp.isPending}
            onClick={() =>
              void createOpp.mutateAsync({
                customerId: customerId.trim(),
                title: oppTitle.trim(),
                value: 0,
                stage: 'lead',
                probability: 50,
              })
            }
          >
            {t('common.create')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!customerId.trim() || !plate.trim() || createVehicle.isPending}
            onClick={() =>
              void createVehicle.mutateAsync({
                productId: customerId.trim(),
                vin: plate.trim(),
                make: 'Generic',
                model: 'Standard',
                year: 2025,
                colour: 'White',
                odometer: 0,
                receivedDate: toIsoDay(new Date()),
                basePurchaseCostMinor: 0,
              })
            }
          >
            {t('workbench.actions.addVehicle')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!sessionId.trim() || !customerId.trim() || addParticipant.isPending}
            onClick={() =>
              void addParticipant.mutateAsync({
                id: sessionId.trim(),
                customerId: customerId.trim(),
              })
            }
          >
            {t('workbench.actions.addParticipant')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!sessionId.trim() || !customerId.trim() || removeParticipant.isPending}
            onClick={() =>
              void removeParticipant.mutateAsync({
                id: sessionId.trim(),
                participantId: customerId.trim(),
              })
            }
          >
            {t('common.delete')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={checkPeerLinks.isPending}
            onClick={() => void checkPeerLinks.mutateAsync({ workspace_ids: [] })}
          >
            {t('workbench.actions.checkLinks')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!customerId.trim() || createAppointment.isPending}
            onClick={() =>
              void createAppointment.mutateAsync({
                customerId: customerId.trim(),
                staffEmployeeId: customerId.trim(),
                serviceProductId: customerId.trim(),
                startTime: new Date().toISOString(),
                endTime: new Date(Date.now() + 1800_000).toISOString(),
              })
            }
          >
            {t('workbench.actions.book')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!oppTitle.trim() || updateOpp.isPending}
            onClick={() => void updateOpp.mutateAsync({ id: oppTitle.trim(), stage: 'qualified' })}
          >
            {t('common.update')}
          </Button>
        </div>
        <StructuredDataView
          data={
            sessionDetail.data ?? {
              appointments: Array.isArray(appointments.data) ? appointments.data.length : 0,
              vehicles: Array.isArray(vehicles.data) ? vehicles.data.length : 0,
              abandoned: Array.isArray(abandoned.data) ? abandoned.data.length : 0,
            }
          }
        />
      </CardContent>
    </Card>
  )
}
