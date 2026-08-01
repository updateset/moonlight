import { COLOR_OPTIONS } from '@/fields/color'

export function getMonthWindow(anchor: Date): { rangeStart: Date; rangeEnd: Date } {
  const rangeStart = new Date(anchor.getFullYear(), anchor.getMonth(), 1)
  const rangeEnd = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0, 23, 59, 59, 999)
  return { rangeStart, rangeEnd }
}

export function startOfWeekSunday(d: Date): Date {
  const start = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  start.setDate(start.getDate() - start.getDay())
  return start
}

export function eventOverlapsRange(
  event: { start: string; end?: string | null },
  rangeStart: Date,
  rangeEnd: Date,
): boolean {
  const eventStart = new Date(event.start)
  const effectiveEnd = event.end ? new Date(event.end) : eventStart
  return eventStart <= rangeEnd && effectiveEnd >= rangeStart
}

export function isEventVisibleForProfiles(
  event: { assignees: string[] },
  selectedProfileIds: Set<string>,
): boolean {
  if (selectedProfileIds.size === 0) {
    return false
  }

  if (event.assignees.length === 0) {
    return true
  }

  return event.assignees.some((id) => selectedProfileIds.has(id))
}

export function resolveEventColor(
  event: { color?: string | null },
  profilesById: Map<string, { color?: string | null }>,
  assigneeIds: string[],
): string {
  if (event.color) {
    return event.color
  }

  for (const id of assigneeIds) {
    const profile = profilesById.get(id)
    if (profile?.color) {
      return profile.color
    }
  }

  return COLOR_OPTIONS[0]
}
