import type { Payload } from 'payload'

import type { Event, Profile, Task } from '@/payload-types'

import { sendNtfyMessage } from './send'

export const NOTIFY_LOOKBACK_MS = 10 * 60 * 1000
const QUERY_FUTURE_MS = 7 * 24 * 60 * 60 * 1000
const QUERY_PAST_BUFFER_MS = 24 * 60 * 60 * 1000

const dateTimeFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
})

export function computeNotifyAt(dueMs: number, minutesBefore: number): number {
  return dueMs - minutesBefore * 60_000
}

export function choreDueMs(dueDate: string, dueTime?: string | null): number | null {
  const trimmed = dueDate.trim()
  if (!trimmed) return null

  let year: number
  let month: number
  let day: number

  const datePart = trimmed.slice(0, 10)
  if (/^\d{4}-\d{2}-\d{2}$/.test(datePart)) {
    ;[year, month, day] = datePart.split('-').map(Number)
  } else {
    const parsed = Date.parse(trimmed)
    if (Number.isNaN(parsed)) return null
    const date = new Date(parsed)
    year = date.getFullYear()
    month = date.getMonth() + 1
    day = date.getDate()
  }

  if (dueTime?.trim()) {
    const match = dueTime.trim().match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/)
    if (!match) return null

    const hours = Number(match[1])
    const minutes = Number(match[2])
    const seconds = match[3] ? Number(match[3]) : 0

    if (
      hours < 0 ||
      hours > 23 ||
      minutes < 0 ||
      minutes > 59 ||
      seconds < 0 ||
      seconds > 59
    ) {
      return null
    }

    return new Date(year, month - 1, day, hours, minutes, seconds, 0).getTime()
  }

  return new Date(year, month - 1, day, 0, 0, 0, 0).getTime()
}

export function isWithinNotifyWindow(
  notifyAtMs: number,
  nowMs: number,
  lookbackMs = NOTIFY_LOOKBACK_MS,
): boolean {
  return notifyAtMs <= nowMs && notifyAtMs >= nowMs - lookbackMs
}

export type SendDueNotificationsResult = {
  eventsNotified: number
  tasksNotified: number
  sends: number
  failures: number
}

function profileIdsFromAssignees(assignees: (string | Profile)[] | null | undefined): string[] {
  if (!assignees?.length) return []
  return assignees.map((assignee) => (typeof assignee === 'string' ? assignee : assignee.id))
}

function isValidServerUrl(url: string): boolean {
  try {
    const parsed = new URL(url)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

function formatEventBody(start: string, location?: string | null): string {
  const when = dateTimeFormatter.format(new Date(start))
  const place = location?.trim()
  return place ? `${when} · ${place}` : when
}

function formatTaskBody(dueMs: number): string {
  return dateTimeFormatter.format(new Date(dueMs))
}

function notifyMinutes(value: number | null | undefined): number {
  return typeof value === 'number' && value >= 0 ? value : 15
}

async function loadProfiles(
  payload: Payload,
  ids: string[],
  cache: Map<string, Profile>,
): Promise<void> {
  const missing = ids.filter((id) => !cache.has(id))
  if (!missing.length) return

  const { docs } = await payload.find({
    collection: 'profiles',
    where: {
      id: { in: missing },
    },
    depth: 0,
    limit: missing.length,
    overrideAccess: true,
  })

  for (const doc of docs) {
    cache.set(doc.id, doc as Profile)
  }
}

async function notifyAssignees(
  payload: Payload,
  assigneeIds: string[],
  profileCache: Map<string, Profile>,
  title: string,
  body: string,
  tags: string[],
): Promise<{ sends: number; failures: number; anySuccess: boolean }> {
  await loadProfiles(payload, assigneeIds, profileCache)

  let sends = 0
  let failures = 0
  let anySuccess = false

  for (const profileId of assigneeIds) {
    const profile = profileCache.get(profileId)
    if (!profile?.ntfy?.enabled) continue

    const topic = profile.ntfy.topic?.trim()
    if (!topic) continue

    const serverUrl = (profile.ntfy.serverUrl?.trim() || 'https://ntfy.sh').replace(/\/+$/, '')
    if (!isValidServerUrl(serverUrl)) {
      failures += 1
      continue
    }

    const result = await sendNtfyMessage({
      serverUrl,
      topic,
      accessToken: profile.ntfy.accessToken,
      title,
      body,
      tags,
    })

    if (result.ok) {
      sends += 1
      anySuccess = true
    } else {
      failures += 1
    }
  }

  return { sends, failures, anySuccess }
}

export async function sendDueNotifications(payload: Payload): Promise<SendDueNotificationsResult> {
  const nowMs = Date.now()
  const queryStartMin = new Date(nowMs - NOTIFY_LOOKBACK_MS - QUERY_PAST_BUFFER_MS).toISOString()
  const queryStartMax = new Date(nowMs + QUERY_FUTURE_MS).toISOString()

  const result: SendDueNotificationsResult = {
    eventsNotified: 0,
    tasksNotified: 0,
    sends: 0,
    failures: 0,
  }

  const profileCache = new Map<string, Profile>()

  const { docs: events } = await payload.find({
    collection: 'events',
    where: {
      and: [
        { notifyEnabled: { equals: true } },
        { notifySentAt: { exists: false } },
        { start: { greater_than_equal: queryStartMin } },
        { start: { less_than_equal: queryStartMax } },
      ],
    },
    depth: 0,
    limit: 200,
    overrideAccess: true,
  })

  for (const event of events as Event[]) {
    const assigneeIds = profileIdsFromAssignees(event.assignees)
    if (!assigneeIds.length) continue

    const startMs = Date.parse(event.start)
    if (Number.isNaN(startMs)) continue

    const notifyAtMs = computeNotifyAt(startMs, notifyMinutes(event.notifyMinutesBefore))
    if (!isWithinNotifyWindow(notifyAtMs, nowMs)) continue

    const { sends, failures, anySuccess } = await notifyAssignees(
      payload,
      assigneeIds,
      profileCache,
      event.title,
      formatEventBody(event.start, event.location),
      ['calendar'],
    )

    result.sends += sends
    result.failures += failures

    if (anySuccess) {
      await payload.update({
        collection: 'events',
        id: event.id,
        data: { notifySentAt: new Date(nowMs).toISOString() },
        overrideAccess: true,
      })
      result.eventsNotified += 1
    }
  }

  const { docs: tasks } = await payload.find({
    collection: 'tasks',
    where: {
      and: [
        { kind: { equals: 'chore' } },
        { notifyEnabled: { equals: true } },
        { notifySentAt: { exists: false } },
        { dueDate: { exists: true } },
      ],
    },
    depth: 0,
    limit: 200,
    overrideAccess: true,
  })

  for (const task of tasks as Task[]) {
    const assigneeIds = profileIdsFromAssignees(task.assignees)
    if (!assigneeIds.length) continue
    if (!task.dueDate) continue

    const dueMs = choreDueMs(task.dueDate, task.dueTime)
    if (dueMs == null) continue

    const notifyAtMs = computeNotifyAt(dueMs, notifyMinutes(task.notifyMinutesBefore))
    if (!isWithinNotifyWindow(notifyAtMs, nowMs)) continue

    const { sends, failures, anySuccess } = await notifyAssignees(
      payload,
      assigneeIds,
      profileCache,
      task.title,
      formatTaskBody(dueMs),
      ['ballot_box_with_check'],
    )

    result.sends += sends
    result.failures += failures

    if (anySuccess) {
      await payload.update({
        collection: 'tasks',
        id: task.id,
        data: { notifySentAt: new Date(nowMs).toISOString() },
        overrideAccess: true,
      })
      result.tasksNotified += 1
    }
  }

  return result
}
