export type GoogleEventDate = {
  date?: string | null
  dateTime?: string | null
  timeZone?: string | null
}

export type GoogleCalendarEventInput = {
  id?: string | null
  status?: string | null
  summary?: string | null
  description?: string | null
  location?: string | null
  start?: GoogleEventDate | null
  end?: GoogleEventDate | null
}

export type MappedSyncedEvent = {
  externalId: string
  title: string
  start: string
  end: string | null
  allDay: boolean
  location: string | null
  notes: string | null
  cancelled: boolean
}

export type SyncedEventWriteData = {
  household: string
  title: string
  start: string
  end: string | null
  allDay: boolean
  location: string | null
  notes: string | null
  color: string | null
  assignees: string[]
  countdownEnabled: false
  notifyEnabled: false
  notifyMinutesBefore: 15
  source: 'synced'
  externalId: string
  syncedCalendar: string
}

/** All-day Google end dates are exclusive; store inclusive end for UI as previous day 00:00 UTC. */
function allDayEndIso(exclusiveEndDate: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(exclusiveEndDate)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const exclusive = Date.UTC(year, month - 1, day)
  const inclusive = exclusive - 24 * 60 * 60 * 1000
  return new Date(inclusive).toISOString()
}

function allDayStartIso(date: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  return new Date(Date.UTC(year, month - 1, day)).toISOString()
}

/**
 * Maps a Google Calendar API event into Moonlight event fields.
 * Returns null when the event cannot be represented (missing id/start).
 */
export function mapGoogleEvent(event: GoogleCalendarEventInput): MappedSyncedEvent | null {
  const externalId = event.id?.trim()
  if (!externalId) return null

  if (event.status === 'cancelled') {
    return {
      externalId,
      title: event.summary?.trim() || '(cancelled)',
      start: new Date(0).toISOString(),
      end: null,
      allDay: false,
      location: null,
      notes: null,
      cancelled: true,
    }
  }

  const start = event.start
  const end = event.end
  if (!start) return null

  const allDay = Boolean(start.date && !start.dateTime)
  let startIso: string | null = null
  let endIso: string | null = null

  if (allDay) {
    if (!start.date) return null
    startIso = allDayStartIso(start.date)
    endIso = end?.date ? allDayEndIso(end.date) : null
  } else {
    if (!start.dateTime) return null
    const startMs = Date.parse(start.dateTime)
    if (Number.isNaN(startMs)) return null
    startIso = new Date(startMs).toISOString()
    if (end?.dateTime) {
      const endMs = Date.parse(end.dateTime)
      endIso = Number.isNaN(endMs) ? null : new Date(endMs).toISOString()
    }
  }

  if (!startIso) return null

  return {
    externalId,
    title: event.summary?.trim() || '(No title)',
    start: startIso,
    end: endIso,
    allDay,
    location: event.location?.trim() || null,
    notes: event.description?.trim() || null,
    cancelled: false,
  }
}

export function toSyncedEventWriteData(args: {
  mapped: MappedSyncedEvent
  householdId: string
  syncedCalendarId: string
  profileId: string
  color: string | null
}): SyncedEventWriteData {
  return {
    household: args.householdId,
    title: args.mapped.title,
    start: args.mapped.start,
    end: args.mapped.end,
    allDay: args.mapped.allDay,
    location: args.mapped.location,
    notes: args.mapped.notes,
    color: args.color,
    assignees: [args.profileId],
    countdownEnabled: false,
    notifyEnabled: false,
    notifyMinutesBefore: 15,
    source: 'synced',
    externalId: args.mapped.externalId,
    syncedCalendar: args.syncedCalendarId,
  }
}
