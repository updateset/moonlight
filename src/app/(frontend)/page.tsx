import React from 'react'

import config from '@payload-config'
import { getPayload } from 'payload'

import { CalendarApp } from '@/components/frontend/CalendarApp'
import { DisplayShell } from '@/components/frontend/DisplayShell'
import { getMonthWindow, startOfWeekSunday } from '@/lib/calendar/range'
import type { CalendarEventDTO, CalendarProfileDTO } from '@/lib/calendar/types'
import { requireOnboarded } from '@/lib/auth/session'

export default async function HomePage() {
  const { user, household } = await requireOnboarded()
  const payload = await getPayload({ config })
  const monthWindow = getMonthWindow(new Date())
  const rangeStart = startOfWeekSunday(monthWindow.rangeStart)
  const rangeEnd = new Date(monthWindow.rangeEnd)
  rangeEnd.setDate(rangeEnd.getDate() + 8)

  const rangeStartIso = rangeStart.toISOString()
  const rangeEndIso = rangeEnd.toISOString()

  const { docs: profiles } = await payload.find({
    collection: 'profiles',
    where: {
      household: { equals: household.id },
    },
    depth: 0,
    limit: 50,
    sort: 'name',
    user,
    overrideAccess: false,
  })
  // v1 window fetch: include the current month plus leading/trailing week edges.
  const { docs: events } = await payload.find({
    collection: 'events',
    where: {
      and: [
        { household: { equals: household.id } },
        { start: { greater_than_equal: rangeStartIso } },
        { start: { less_than_equal: rangeEndIso } },
      ],
    },
    depth: 1,
    limit: 500,
    sort: 'start',
    user,
    overrideAccess: false,
  })

  const profileRows: CalendarProfileDTO[] = profiles.map((profile) => ({
    id: String(profile.id),
    name: profile.name,
    color: profile.color ?? null,
    emoji: profile.emoji ?? null,
  }))

  const eventRows: CalendarEventDTO[] = events.map((event) => ({
    id: String(event.id),
    title: event.title,
    start: event.start,
    end: event.end ?? null,
    allDay: event.allDay ?? false,
    location: event.location ?? null,
    color: event.color ?? null,
    notes: event.notes ?? null,
    assignees: (event.assignees ?? []).map((assignee) =>
      typeof assignee === 'string' ? assignee : String(assignee.id),
    ),
    countdownEnabled: event.countdownEnabled ?? false,
  }))

  return (
    <DisplayShell householdName={household.name} hideProfiles>
      <CalendarApp profiles={profileRows} initialEvents={eventRows} />
    </DisplayShell>
  )
}
