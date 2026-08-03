import type { CalendarEventDTO } from './types'

export type WorkScheduleEntry = {
  day: string // '0'..'6'
  startTime: string // HH:mm
  endTime: string // HH:mm
}

export type WorkScheduleProfile = {
  id: string
  name: string
  color: string | null
  workSchedule?: WorkScheduleEntry[] | null
}

export function parseTimeHm(value: string): { hours: number; minutes: number } | null {
  if (!/^\d{1,2}:\d{2}(:\d{2})?$/.test(value)) {
    return null
  }

  const [hoursStr, minutesStr] = value.split(':')
  const hours = Number(hoursStr)
  const minutes = Number(minutesStr)

  if (
    !Number.isInteger(hours) ||
    !Number.isInteger(minutes) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59
  ) {
    return null
  }

  return { hours, minutes }
}

function localDateKey(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function buildScheduleMap(entries: WorkScheduleEntry[]): Map<string, WorkScheduleEntry> {
  const map = new Map<string, WorkScheduleEntry>()
  for (const entry of entries) {
    map.set(entry.day, entry)
  }
  return map
}

function* iterateLocalDays(rangeStart: Date, rangeEnd: Date): Generator<Date> {
  const current = new Date(rangeStart.getFullYear(), rangeStart.getMonth(), rangeStart.getDate())
  const endDate = new Date(rangeEnd.getFullYear(), rangeEnd.getMonth(), rangeEnd.getDate())

  while (current <= endDate) {
    yield new Date(current.getFullYear(), current.getMonth(), current.getDate())
    current.setDate(current.getDate() + 1)
  }
}

export function expandWorkSchedule(
  profiles: WorkScheduleProfile[],
  rangeStart: Date,
  rangeEnd: Date,
): CalendarEventDTO[] {
  const events: CalendarEventDTO[] = []

  for (const profile of profiles) {
    if (!profile.workSchedule?.length) {
      continue
    }

    const scheduleByDay = buildScheduleMap(profile.workSchedule)

    for (const date of iterateLocalDays(rangeStart, rangeEnd)) {
      const dayKey = String(date.getDay())
      const entry = scheduleByDay.get(dayKey)
      if (!entry) {
        continue
      }

      const startHm = parseTimeHm(entry.startTime)
      const endHm = parseTimeHm(entry.endTime)
      if (!startHm || !endHm) {
        continue
      }

      const startMinutes = startHm.hours * 60 + startHm.minutes
      const endMinutes = endHm.hours * 60 + endHm.minutes
      if (endMinutes <= startMinutes) {
        continue
      }

      const y = date.getFullYear()
      const m = date.getMonth()
      const d = date.getDate()
      const dateKey = localDateKey(date)

      events.push({
        id: `work:${profile.id}:${dateKey}`,
        title: 'Work',
        start: new Date(y, m, d, startHm.hours, startHm.minutes).toISOString(),
        end: new Date(y, m, d, endHm.hours, endHm.minutes).toISOString(),
        allDay: false,
        location: null,
        notes: null,
        color: profile.color,
        assignees: [profile.id],
        countdownEnabled: false,
        notifyEnabled: false,
        notifyMinutesBefore: 15,
        kind: 'work',
      })
    }
  }

  return events
}
