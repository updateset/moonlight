'use client'

import { useEffect, useMemo, useRef, useState } from 'react'

import { resolveColorOption } from '@/components/frontend/ColorSwatchPicker'
import { ProfileChip } from '@/components/frontend/ProfileChip'
import { TaskEditor, type TaskDraft } from '@/components/frontend/TaskEditor'
import { TasksToolbar, type TasksView } from '@/components/frontend/TasksToolbar'
import { TasksDayView } from '@/components/frontend/tasks/TasksDayView'
import { TasksWeekView } from '@/components/frontend/tasks/TasksWeekView'
import { COLOR_OPTIONS } from '@/fields/color'
import { isEventVisibleForProfiles, startOfWeekSunday } from '@/lib/calendar/range'
import { setTaskCompletionAction } from '@/lib/tasks/actions'
import {
  expandTasksForRange,
  isUndatedChore,
  toDateKey,
} from '@/lib/tasks/occurrence'
import type { TaskCompletionDTO, TaskDTO } from '@/lib/tasks/types'
import type { CalendarProfileDTO } from '@/lib/calendar/types'

export type TasksAppProps = {
  profiles: CalendarProfileDTO[]
  initialTasks: TaskDTO[]
  initialCompletions: TaskCompletionDTO[]
  createNonce?: number
}

type EditorState =
  | null
  | {
      mode: 'create' | 'edit'
      taskId?: string
      draft: TaskDraft
    }

function completionKey(taskId: string, profileId: string, dateKey: string): string {
  return `${taskId}:${profileId}:${dateKey}`
}

function formatPeriodLabel(view: TasksView, focusDate: Date): string {
  if (view === 'day') {
    return new Intl.DateTimeFormat(undefined, {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
    }).format(focusDate)
  }

  const weekStart = startOfWeekSunday(focusDate)
  const weekEnd = new Date(weekStart)
  weekEnd.setDate(weekEnd.getDate() + 6)
  const startLabel = new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
  }).format(weekStart)
  const endLabel = new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
  }).format(weekEnd)
  return `${startLabel} - ${endLabel}`
}

function shiftFocusDate(current: Date, view: TasksView, direction: -1 | 1): Date {
  const next = new Date(current)
  next.setDate(next.getDate() + (view === 'day' ? direction : direction * 7))
  return next
}

function getDefaultTaskDraft(focusDate: Date): TaskDraft {
  const today = toDateKey(focusDate)
  return {
    kind: 'chore',
    title: '',
    emoji: '',
    description: '',
    color: resolveColorOption(COLOR_OPTIONS[0]),
    assigneeIds: [],
    recurrenceFrequency: 'none',
    recurrenceInterval: 1,
    recurrenceEndDate: null,
    dueDate: today,
    dueTime: '',
    timeOfDay: '',
    habitTracking: false,
    starValue: 1,
    notifyEnabled: false,
    notifyMinutesBefore: 15,
  }
}

function taskToDraft(task: TaskDTO): TaskDraft {
  return {
    kind: task.kind,
    title: task.title,
    emoji: task.emoji ?? '',
    description: task.description ?? '',
    color: resolveColorOption(task.color ?? COLOR_OPTIONS[0]),
    assigneeIds: task.assignees,
    recurrenceFrequency: task.recurrence.frequency,
    recurrenceInterval: task.recurrence.interval,
    recurrenceEndDate: task.recurrence.endDate,
    dueDate: task.dueDate,
    dueTime: task.dueTime ?? '',
    timeOfDay: task.timeOfDay ?? '',
    habitTracking: task.habitTracking,
    starValue: task.starValue,
    notifyEnabled: task.notifyEnabled,
    notifyMinutesBefore: task.notifyMinutesBefore,
  }
}

export function TasksApp({
  profiles,
  initialTasks,
  initialCompletions,
  createNonce,
}: TasksAppProps) {
  const [view, setView] = useState<TasksView>('day')
  const [focusDate, setFocusDate] = useState<Date>(() => new Date())
  const focusDateRef = useRef(focusDate)
  const [selectedProfileIds, setSelectedProfileIds] = useState<Set<string>>(
    () => new Set(profiles.map((profile) => profile.id)),
  )
  const [tasks, setTasks] = useState<TaskDTO[]>(initialTasks)
  const [completions, setCompletions] =
    useState<TaskCompletionDTO[]>(initialCompletions)
  const [editor, setEditor] = useState<EditorState>(null)
  const [completionError, setCompletionError] = useState<string | null>(null)
  focusDateRef.current = focusDate

  const filteredTasks = useMemo(
    () =>
      tasks.filter((task) =>
        isEventVisibleForProfiles({ assignees: task.assignees }, selectedProfileIds),
      ),
    [tasks, selectedProfileIds],
  )

  const range = useMemo(() => {
    if (view === 'day') {
      const day = new Date(
        focusDate.getFullYear(),
        focusDate.getMonth(),
        focusDate.getDate(),
      )
      return { rangeStart: day, rangeEnd: day }
    }
    const rangeStart = startOfWeekSunday(focusDate)
    const rangeEnd = new Date(rangeStart)
    rangeEnd.setDate(rangeEnd.getDate() + 6)
    return { rangeStart, rangeEnd }
  }, [focusDate, view])

  const instances = useMemo(
    () => expandTasksForRange(filteredTasks, range.rangeStart, range.rangeEnd),
    [filteredTasks, range.rangeEnd, range.rangeStart],
  )
  const dayDateKey = toDateKey(focusDate)
  const dayInstances = useMemo(
    () => instances.filter((instance) => instance.date === dayDateKey),
    [dayDateKey, instances],
  )
  const undatedChores = useMemo(
    () => filteredTasks.filter((task) => isUndatedChore(task)),
    [filteredTasks],
  )

  const periodLabel = useMemo(
    () => formatPeriodLabel(view, focusDate),
    [view, focusDate],
  )

  const toggleProfile = (profileId: string) => {
    setSelectedProfileIds((current) => {
      const next = new Set(current)
      if (next.has(profileId)) {
        next.delete(profileId)
      } else {
        next.add(profileId)
      }
      return next
    })
  }

  const openCreate = () => {
    setEditor({
      mode: 'create',
      draft: getDefaultTaskDraft(focusDate),
    })
  }

  useEffect(() => {
    if (!createNonce || createNonce <= 0) {
      return
    }
    setEditor({
      mode: 'create',
      draft: getDefaultTaskDraft(focusDateRef.current),
    })
  }, [createNonce])

  const openEdit = (task: TaskDTO) => {
    setEditor({
      mode: 'edit',
      taskId: task.id,
      draft: taskToDraft(task),
    })
  }

  const handleSaved = (savedTask: TaskDTO) => {
    setTasks((current) => {
      const index = current.findIndex((task) => task.id === savedTask.id)
      if (index === -1) {
        return [...current, savedTask]
      }
      const next = [...current]
      next[index] = savedTask
      return next
    })
    setEditor(null)
  }

  const handleDeleted = (deletedId: string) => {
    setTasks((current) => current.filter((task) => task.id !== deletedId))
    setCompletions((current) =>
      current.filter((completion) => completion.taskId !== deletedId),
    )
    setEditor(null)
  }

  const handleSetStatus = async (
    taskId: string,
    profileId: string,
    dateKey: string,
    status: TaskCompletionDTO['status'],
  ) => {
    setCompletionError(null)
    const result = await setTaskCompletionAction({
      taskId,
      profileId,
      date: dateKey,
      status,
    })

    if ('error' in result) {
      setCompletionError(result.error)
      return
    }

    setCompletions((current) => {
      const next = [...current]
      const key = completionKey(taskId, profileId, dateKey)
      const index = next.findIndex(
        (completion) =>
          completionKey(completion.taskId, completion.profileId, completion.date) === key,
      )
      if (index === -1) {
        next.push(result.completion)
      } else {
        next[index] = result.completion
      }
      return next
    })
  }

  return (
    <div className="tasks-app">
      <div className="display-shell__profiles" aria-label="Profile filters">
        {profiles.map((profile) => (
          <ProfileChip
            key={profile.id}
            profile={profile}
            selected={selectedProfileIds.has(profile.id)}
            onToggle={() => toggleProfile(profile.id)}
          />
        ))}
      </div>

      <TasksToolbar
        view={view}
        onViewChange={setView}
        label={periodLabel}
        onPrev={() => setFocusDate((current) => shiftFocusDate(current, view, -1))}
        onNext={() => setFocusDate((current) => shiftFocusDate(current, view, 1))}
        onToday={() => setFocusDate(new Date())}
        onCreate={openCreate}
      />

      {filteredTasks.length === 0 ? (
        <section className="tasks-app__empty">
          <p className="tasks-app__empty-copy">No tasks match your current filters.</p>
          <button type="button" className="tasks-app__empty-cta" onClick={openCreate}>
            Add task
          </button>
        </section>
      ) : null}

      {completionError ? (
        <p className="tasks-app__error" role="status">
          {completionError}
        </p>
      ) : null}

      {view === 'day' ? (
        <TasksDayView
          focusDate={focusDate}
          instances={dayInstances}
          undatedChores={undatedChores}
          profiles={profiles}
          completions={completions}
          selectedProfileIds={selectedProfileIds}
          onEditTask={openEdit}
          onSetStatus={handleSetStatus}
        />
      ) : (
        <TasksWeekView
          focusDate={focusDate}
          instances={instances}
          profiles={profiles}
          completions={completions}
          selectedProfileIds={selectedProfileIds}
          onEditTask={openEdit}
          onSetStatus={handleSetStatus}
        />
      )}

      {editor ? (
        <TaskEditor
          mode={editor.mode}
          taskId={editor.taskId}
          draft={editor.draft}
          profiles={profiles}
          onClose={() => setEditor(null)}
          onSaved={handleSaved}
          onDeleted={handleDeleted}
        />
      ) : null}
    </div>
  )
}
