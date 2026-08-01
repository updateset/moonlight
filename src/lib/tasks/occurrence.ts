import type { TaskDTO, TaskInstance } from '@/lib/tasks/types'

const MS_PER_DAY = 24 * 60 * 60 * 1000

export function toDateKey(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function dateKeyFromStored(value: string): string {
  const datePart = value.slice(0, 10)
  if (/^\d{4}-\d{2}-\d{2}$/.test(datePart)) {
    return datePart
  }
  return toDateKey(new Date(value))
}

function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

function localDateFromISO(iso: string): Date {
  const d = new Date(iso)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}

function daysBetween(anchor: Date, date: Date): number {
  const utcAnchor = Date.UTC(anchor.getFullYear(), anchor.getMonth(), anchor.getDate())
  const utcDate = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())
  return Math.round((utcDate - utcAnchor) / MS_PER_DAY)
}

function monthsBetween(anchor: Date, date: Date): number {
  return (date.getFullYear() - anchor.getFullYear()) * 12 + (date.getMonth() - anchor.getMonth())
}

function getAnchorDate(task: TaskDTO): Date {
  if (task.kind === 'chore' && task.dueDate) {
    return parseDateKey(task.dueDate)
  }
  return localDateFromISO(task.createdAt)
}

function isOnOrBeforeEndDate(task: TaskDTO, date: Date): boolean {
  const endDate = task.recurrence.endDate
  if (!endDate) return true
  return toDateKey(date) <= endDate
}

function isOnOrAfterAnchor(anchor: Date, date: Date): boolean {
  return daysBetween(anchor, date) >= 0
}

export function isUndatedChore(task: TaskDTO): boolean {
  return task.kind === 'chore' && task.dueDate === null
}

function occursDaily(task: TaskDTO, date: Date, anchor: Date): boolean {
  if (!isOnOrAfterAnchor(anchor, date) || !isOnOrBeforeEndDate(task, date)) return false
  const dayDiff = daysBetween(anchor, date)
  return dayDiff % task.recurrence.interval === 0
}

function occursWeekly(task: TaskDTO, date: Date, anchor: Date): boolean {
  if (!isOnOrAfterAnchor(anchor, date) || !isOnOrBeforeEndDate(task, date)) return false
  if (date.getDay() !== anchor.getDay()) return false
  const weekDiff = Math.floor(daysBetween(anchor, date) / 7)
  return weekDiff % task.recurrence.interval === 0
}

function occursMonthly(task: TaskDTO, date: Date, anchor: Date): boolean {
  if (!isOnOrAfterAnchor(anchor, date) || !isOnOrBeforeEndDate(task, date)) return false
  if (date.getDate() !== anchor.getDate()) return false
  const monthDiff = monthsBetween(anchor, date)
  return monthDiff >= 0 && monthDiff % task.recurrence.interval === 0
}

export function taskOccursOnDate(task: TaskDTO, date: Date): boolean {
  const { frequency } = task.recurrence

  if (frequency === 'none') {
    if (task.kind === 'chore') {
      if (!task.dueDate) return false
      return toDateKey(date) === task.dueDate
    }
    return isOnOrBeforeEndDate(task, date)
  }

  const anchor = getAnchorDate(task)

  switch (frequency) {
    case 'daily':
      return occursDaily(task, date, anchor)
    case 'weekly':
      return occursWeekly(task, date, anchor)
    case 'monthly':
      return occursMonthly(task, date, anchor)
    default: {
      const _exhaustive: never = frequency
      return _exhaustive
    }
  }
}

export function expandTasksForRange(
  tasks: TaskDTO[],
  rangeStart: Date,
  rangeEnd: Date,
): TaskInstance[] {
  const instances: TaskInstance[] = []
  const cursor = new Date(rangeStart.getFullYear(), rangeStart.getMonth(), rangeStart.getDate())
  const end = new Date(rangeEnd.getFullYear(), rangeEnd.getMonth(), rangeEnd.getDate())

  while (cursor <= end) {
    for (const task of tasks) {
      if (taskOccursOnDate(task, cursor)) {
        instances.push({
          taskId: task.id,
          date: toDateKey(cursor),
          task,
        })
      }
    }
    cursor.setDate(cursor.getDate() + 1)
  }

  return instances
}
