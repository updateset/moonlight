'use client'

import { TaskRow } from '@/components/frontend/tasks/TaskRow'
import { startOfWeekSunday } from '@/lib/calendar/range'
import { toDateKey } from '@/lib/tasks/occurrence'
import type {
  CompletionStatus,
  TaskCompletionDTO,
  TaskDTO,
  TaskInstance,
} from '@/lib/tasks/types'

type ProfileLite = {
  id: string
  name: string
  color: string | null
  emoji: string | null
}

type TasksWeekViewProps = {
  focusDate: Date
  instances: TaskInstance[]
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

const dayNameFormatter = new Intl.DateTimeFormat(undefined, { weekday: 'short' })
const dayNumberFormatter = new Intl.DateTimeFormat(undefined, { day: 'numeric' })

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

function toVisibleProfileIds(task: TaskDTO, selectedProfileIds: Set<string>): string[] {
  if (task.assignees.length > 0) {
    return task.assignees.filter((id) => selectedProfileIds.has(id))
  }

  const firstSelected = selectedProfileIds.values().next().value
  return firstSelected ? [firstSelected] : []
}

export function TasksWeekView({
  focusDate,
  instances,
  profiles,
  completions,
  selectedProfileIds,
  onEditTask,
  onSetStatus,
}: TasksWeekViewProps) {
  const weekStart = startOfWeekSunday(focusDate)
  const days = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(weekStart)
    day.setDate(weekStart.getDate() + index)
    return day
  })
  const completionLookup = toCompletionLookup(completions)
  const profilesById = new Map(profiles.map((profile) => [profile.id, profile]))
  const instancesByDate = new Map<string, TaskInstance[]>()

  for (const instance of instances) {
    const list = instancesByDate.get(instance.date)
    if (list) {
      list.push(instance)
    } else {
      instancesByDate.set(instance.date, [instance])
    }
  }

  return (
    <section className="tasks-week" aria-label="Tasks week view">
      {days.map((day) => {
        const dateKey = toDateKey(day)
        const dayInstances = instancesByDate.get(dateKey) ?? []

        return (
          <article key={dateKey} className="tasks-week__day">
            <header className="tasks-week__day-header">
              <span>{dayNameFormatter.format(day)}</span>
              <strong>{dayNumberFormatter.format(day)}</strong>
            </header>

            <div className="tasks-week__day-list">
              {dayInstances.length > 0 ? (
                dayInstances.map((instance) => {
                  const visibleProfileIds = toVisibleProfileIds(
                    instance.task,
                    selectedProfileIds,
                  )
                  return visibleProfileIds.map((profileId) => {
                    const profile = profilesById.get(profileId)
                    const status =
                      completionLookup.get(
                        completionKey(instance.task.id, profileId, instance.date),
                      ) ?? 'incomplete'
                    return (
                      <div
                        key={`${instance.task.id}:${profileId}:${instance.date}`}
                        className="tasks-week__row"
                      >
                        <div className="tasks-week__row-meta">
                          <span
                            className="tasks-week__row-dot"
                            style={{
                              backgroundColor:
                                profile?.color ?? 'var(--profile-fallback)',
                            }}
                            aria-hidden="true"
                          />
                          <span className="tasks-week__row-name">
                            {profile?.emoji ? `${profile.emoji} ` : ''}
                            {profile?.name ?? 'Up for grabs'}
                          </span>
                        </div>
                        <TaskRow
                          task={instance.task}
                          dateKey={instance.date}
                          profileId={profileId}
                          status={status}
                          onEdit={() => onEditTask(instance.task)}
                          onSetStatus={(nextStatus) =>
                            onSetStatus(
                              instance.task.id,
                              profileId,
                              instance.date,
                              nextStatus,
                            )
                          }
                        />
                      </div>
                    )
                  })
                })
              ) : (
                <p className="tasks-week__empty">No tasks</p>
              )}
            </div>
          </article>
        )
      })}
    </section>
  )
}
