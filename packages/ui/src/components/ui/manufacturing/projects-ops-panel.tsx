'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { FolderKanban } from 'lucide-react'
import {
  useApproveProjectTime,
  useCreateProject,
  useCreateProjectTask,
  useDeleteProject,
  useDeleteProjectTask,
  useMyCapabilities,
  useProject,
  useProjectTasks,
  useRecordProjectTime,
  useUpdateProject,
  useUpdateProjectTask,
} from '@hisabche/api'
import { Button } from '../button'
import { Card, CardContent, CardHeader, CardTitle } from '../card'
import { Input } from '../input'
import { StructuredDataView } from '../unwired/structured-kv'

export function ProjectsOpsPanel() {
  const t = useTranslations('unwired')
  const caps = useMyCapabilities()
  const canRead = caps.can('manufacturing.read') === true || caps.can('project.read') === true
  const [projectId, setProjectId] = useState('')
  const [projectName, setProjectName] = useState('')
  const [taskId, setTaskId] = useState('')
  const [timeEntryId, setTimeEntryId] = useState('')

  const project = useProject(projectId || '')
  const tasks = useProjectTasks(projectId || '')
  const createProject = useCreateProject()
  const updateProject = useUpdateProject()
  const deleteProject = useDeleteProject()
  const createTask = useCreateProjectTask()
  const updateTask = useUpdateProjectTask()
  const deleteTask = useDeleteProjectTask()
  const recordTime = useRecordProjectTime()
  const approveTime = useApproveProjectTime()

  if (!canRead) return null

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FolderKanban className="size-4" aria-hidden="true" />
          <span>{t('workbench.sections.projects')}</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
          <Input
            value={projectName}
            onChange={(e) => setProjectName(e.target.value)}
            placeholder={t('workbench.fields.title')}
          />
          <Input
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            placeholder={t('workbench.fields.projectId')}
          />
          <Input
            value={taskId}
            onChange={(e) => setTaskId(e.target.value)}
            placeholder={t('workbench.fields.taskId')}
          />
          <Input
            value={timeEntryId}
            onChange={(e) => setTimeEntryId(e.target.value)}
            placeholder={t('workbench.fields.timeEntryId')}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            disabled={!projectName.trim() || createProject.isPending}
            onClick={() => void createProject.mutateAsync({ name: projectName.trim() })}
          >
            {t('common.create')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!projectId.trim() || !projectName.trim() || updateProject.isPending}
            onClick={() =>
              void updateProject.mutateAsync({ id: projectId.trim(), name: projectName.trim() })
            }
          >
            {t('common.update')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="destructive"
            disabled={!projectId.trim() || deleteProject.isPending}
            onClick={() => void deleteProject.mutateAsync(projectId.trim())}
          >
            {t('common.delete')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!projectId.trim() || !projectName.trim() || createTask.isPending}
            onClick={() =>
              void createTask.mutateAsync({
                projectId: projectId.trim(),
                title: projectName.trim(),
              })
            }
          >
            {t('workbench.actions.addTask')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!projectId.trim() || !taskId.trim() || updateTask.isPending}
            onClick={() =>
              void updateTask.mutateAsync({
                id: taskId.trim(),
                projectId: projectId.trim(),
                status: 'done',
              })
            }
          >
            {t('workbench.actions.updateTask')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="destructive"
            disabled={!projectId.trim() || !taskId.trim() || deleteTask.isPending}
            onClick={() => void deleteTask.mutateAsync(taskId.trim())}
          >
            {t('workbench.actions.deleteTask')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!projectId.trim() || recordTime.isPending}
            onClick={() =>
              void recordTime.mutateAsync({
                projectId: projectId.trim(),
                hours: 1,
                rateMinor: 0,
              })
            }
          >
            {t('workbench.actions.logTime')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!projectId.trim() || !timeEntryId.trim() || approveTime.isPending}
            onClick={() => void approveTime.mutateAsync(timeEntryId.trim())}
          >
            {t('workbench.actions.approveTime')}
          </Button>
        </div>
        <StructuredDataView data={tasks.data ?? project.data} />
      </CardContent>
    </Card>
  )
}
