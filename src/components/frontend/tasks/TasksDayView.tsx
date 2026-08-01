'use client'

import { TaskRow } from '@/components/frontend/tasks/TaskRow'
import { isUndatedChore, toDateKey } from '@/lib/tasks/occurrence'
import type {
  CompletionStatus,
  TaskCompletionDTO,
  TaskDTO,
  TaskInstance,
  TimeOfDay,
} from '@/lib/tasks/types'

type ProfileLite = {
  id: string
  name: string
  color: string | null
  emoji: string | null
}

type TasksDayViewProps = {
  focusDate: Date
  instances: TaskInstance[]
  undatedChores?: TaskDTO[]
  profiles: ProfileLite[]
  completions: TaskCompletionDTO[]
  selectedProfileIds: Set<string>
  onEditTask: (task: TaskDTO) => void
  onSetStatus: (
    taskId: string,
    profileId: string,
    dateKey: string,
    status: CompletionStatus,
  ) => void
}

function completionKey(taskId: string, profileId: string, dateKey: string): string {
  return `${taskId}:${profileId}:${dateKey}`
}

function toCompletionLookup(
  completions: TaskCompletionDTO[],
): Map<string, CompletionStatus> {
  const lookup = new Map<string, CompletionStatus>()
  for (const completion of completions) {
    lookup.set(
      completionKey(completion.taskId, completion.profileId, completion.date),
      completion.status,
    )
  }
  return lookup
}

function sectionFromTimeOfDay(timeOfDay: TimeOfDay | null): TimeOfDay {
  return timeOfDay ?? 'afternoon'
}

function toVisibleProfileIds(task: TaskDTO, selectedProfileIds: Set<string>): string[] {
  if (task.assignees.length > 0) {
    return task.assignees.filter((id) => selectedProfileIds.has(id))
  }

  const firstSelected = selectedProfileIds.values().next().value
  return firstSelected ? [firstSelected] : []
}

export function TasksDayView({
  focusDate,
  instances,
  undatedChores,
  profiles,
  completions,
  selectedProfileIds,
  onEditTask,
  onSetStatus,
}: TasksDayViewProps) {
  const dateKey = toDateKey(focusDate)
  const completionLookup = toCompletionLookup(completions)
  const profilesById = new Map(profiles.map((profile) => [profile.id, profile]))
  const explicitUndatedChores = undatedChores ?? []
  const dayUndatedChores = explicitUndatedChores.filter((task) =>
    isUndatedChore(task),
  )

  const morning: TaskInstance[] = []
  const afternoon: TaskInstance[] = []
  const evening: TaskInstance[] = []
  const chores: TaskInstance[] = []

  for (const instance of instances) {
    if (instance.task.kind === 'routine') {
      const section = sectionFromTimeOfDay(instance.task.timeOfDay)
      if (section === 'morning') {
        morning.push(instance)
      } else if (section === 'afternoon') {
        afternoon.push(instance)
      } else {
        evening.push(instance)
      }
      continue
    }
    chores.push(instance)
  }

  const renderRows = (task: TaskDTO, instanceDateKey: string, keyPrefix: string) => {
    const visibleProfileIds = toVisibleProfileIds(task, selectedProfileIds)
    if (visibleProfileIds.length === 0) {
      return null
    }

    return visibleProfileIds.map((profileId) => {
      const profile = profilesById.get(profileId)
      const status =
        completionLookup.get(completionKey(task.id, profileId, instanceDateKey)) ??
        'incomplete'
      return (
        <div key={`${keyPrefix}:${task.id}:${profileId}:${instanceDateKey}`} className="tasks-day__row">
          <div className="tasks-day__row-meta">
            <span
              className="tasks-day__row-dot"
              style={{ backgroundColor: profile?.color ?? 'var(--profile-fallback)' }}
              aria-hidden="true"
            />
            <span className="tasks-day__row-name">
              {profile?.emoji ? `${profile.emoji} ` : ''}
              {profile?.name ?? 'Up for grabs'}
            </span>
          </div>
          <TaskRow
            task={task}
            dateKey={instanceDateKey}
            profileId={profileId}
            status={status}
            onEdit={() => onEditTask(task)}
            onSetStatus={(nextStatus) =>
              onSetStatus(task.id, profileId, instanceDateKey, nextStatus)
            }
          />
        </div>
      )
    })
  }

  return (
    <section className="tasks-day" aria-label="Tasks day view">
      <section className="tasks-day__section">
        <h3 className="tasks-day__section-title">Morning</h3>
        <div className="tasks-day__section-list">
          {morning.length > 0
            ? morning.map((instance) =>
                renderRows(instance.task, instance.date, 'morning'),
              )
            : <p className="tasks-day__empty">No morning routines.</p>}
        </div>
      </section>

      <section className="tasks-day__section">
        <h3 className="tasks-day__section-title">Afternoon</h3>
        <div className="tasks-day__section-list">
          {afternoon.length > 0
            ? afternoon.map((instance) =>
                renderRows(instance.task, instance.date, 'afternoon'),
              )
            : <p className="tasks-day__empty">No afternoon routines.</p>}
        </div>
      </section>

      <section className="tasks-day__section">
        <h3 className="tasks-day__section-title">Evening</h3>
        <div className="tasks-day__section-list">
          {evening.length > 0
            ? evening.map((instance) =>
                renderRows(instance.task, instance.date, 'evening'),
              )
            : <p className="tasks-day__empty">No evening routines.</p>}
        </div>
      </section>

      <section className="tasks-day__section">
        <h3 className="tasks-day__section-title">Chores</h3>
        <div className="tasks-day__section-list">
          {chores.length > 0
            ? chores.map((instance) => renderRows(instance.task, instance.date, 'chores'))
            : <p className="tasks-day__empty">No chores for this day.</p>}
        </div>
      </section>

      <section className="tasks-day__section">
        <h3 className="tasks-day__section-title">Undated</h3>
        <div className="tasks-day__section-list">
          {dayUndatedChores.length > 0
            ? dayUndatedChores.map((task) =>
                renderRows(task, dateKey, 'undated'),
              )
            : <p className="tasks-day__empty">No undated chores.</p>}
        </div>
      </section>
    </section>
  )
}
