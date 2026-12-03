'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { CalendarCheck } from 'lucide-react'
import {
  useCreateAttendance,
  useEmployeeAttendance,
  useMyCapabilities,
  usePayrollPayslipPdf,
  useUpdateAttendance,
  useUpdateDepartment,
} from '@hisabche/api'
import { Button } from '../button'
import { Card, CardContent, CardHeader, CardTitle } from '../card'
import { Input } from '../input'
import { StructuredDataView } from '../unwired/structured-kv'

export function HrAttendanceDepartmentsPanel() {
  const t = useTranslations('unwired')
  const caps = useMyCapabilities()
  const canHr = caps.can('hr.read') === true || caps.can('payroll.read') === true
  const [employeeId, setEmployeeId] = useState('')
  const [attendanceId, setAttendanceId] = useState('')
  const [departmentId, setDepartmentId] = useState('')
  const [departmentName, setDepartmentName] = useState('')
  const [payslipId, setPayslipId] = useState('')

  const attendance = useEmployeeAttendance(employeeId || undefined)
  const createAttendance = useCreateAttendance()
  const updateAttendance = useUpdateAttendance()
  const updateDepartment = useUpdateDepartment()
  const payslipPdf = usePayrollPayslipPdf()

  if (!canHr) return null

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CalendarCheck className="size-4" aria-hidden="true" />
          <span>{t('workbench.sections.hr')}</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <Input
            value={employeeId}
            onChange={(e) => setEmployeeId(e.target.value)}
            placeholder={t('workbench.fields.employeeId')}
          />
          <Input
            value={departmentId}
            onChange={(e) => setDepartmentId(e.target.value)}
            placeholder={t('workbench.fields.departmentId')}
          />
          <Input
            value={payslipId}
            onChange={(e) => setPayslipId(e.target.value)}
            placeholder={t('workbench.fields.payslipId')}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            disabled={!employeeId.trim() || createAttendance.isPending}
            onClick={() =>
              void createAttendance.mutateAsync({
                employee_id: employeeId.trim(),
                status: 'present',
              })
            }
          >
            {t('common.create')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!attendanceId.trim() || updateAttendance.isPending}
            onClick={() =>
              void updateAttendance.mutateAsync({
                id: attendanceId.trim(),
                status: 'present',
              })
            }
          >
            {t('common.update')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!departmentId.trim() || !departmentName.trim() || updateDepartment.isPending}
            onClick={() =>
              void updateDepartment.mutateAsync({
                id: departmentId.trim(),
                name: departmentName.trim(),
              })
            }
          >
            {t('common.save')}
          </Button>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <Input
            value={attendanceId}
            onChange={(e) => setAttendanceId(e.target.value)}
            placeholder={t('workbench.fields.attendanceId')}
          />
          <Input
            value={departmentName}
            onChange={(e) => setDepartmentName(e.target.value)}
            placeholder={t('workbench.fields.departmentName')}
          />
        </div>
        <StructuredDataView data={attendance.data ?? payslipPdf.data} />
      </CardContent>
    </Card>
  )
}
