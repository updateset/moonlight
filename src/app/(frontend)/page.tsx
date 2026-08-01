import React from 'react'

import config from '@payload-config'
import { getPayload } from 'payload'

import { DisplayShell } from '@/components/frontend/DisplayShell'
import { HomeShell } from '@/components/frontend/HomeShell'
import { getMonthWindow, startOfWeekSunday } from '@/lib/calendar/range'
import type { CalendarEventDTO, CalendarProfileDTO } from '@/lib/calendar/types'
import { requireOnboarded } from '@/lib/auth/session'
import { dateKeyFromStored, toDateKey } from '@/lib/tasks/occurrence'
import { mapRewardToDTO } from '@/lib/rewards/rewardWrite'
import { mapTaskToDTO } from '@/lib/tasks/taskWrite'
import type { TaskCompletionDTO, TaskDTO } from '@/lib/tasks/types'

export default async function HomePage() {
  const { user, household, role } = await requireOnboarded()
  const payload = await getPayload({ config })
  const monthWindow = getMonthWindow(new Date())
  const rangeStart = startOfWeekSunday(monthWindow.rangeStart)
  const rangeEnd = new Date(monthWindow.rangeEnd)
  rangeEnd.setDate(rangeEnd.getDate() + 8)

  const rangeStartIso = rangeStart.toISOString()
  const rangeEndIso = rangeEnd.toISOString()
  const rangeStartDateKey = toDateKey(rangeStart)
  const rangeEndDateKey = toDateKey(rangeEnd)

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
  const { docs: tasks } = await payload.find({
    collection: 'tasks',
    where: {
      household: { equals: household.id },
    },
    depth: 0,
    limit: 200,
    sort: '-createdAt',
    user,
    overrideAccess: false,
  })
  const { docs: completions } = await payload.find({
    collection: 'task-completions',
    where: {
      and: [
        { household: { equals: household.id } },
        { date: { greater_than_equal: rangeStartDateKey } },
        { date: { less_than_equal: rangeEndDateKey } },
      ],
    },
    depth: 0,
    limit: 1000,
    sort: 'date',
    user,
    overrideAccess: false,
  })
  const { docs: rewardDocs } = await payload.find({
    collection: 'rewards',
    where: {
      household: { equals: household.id },
    },
    depth: 0,
    limit: 200,
    sort: 'name',
    user,
    overrideAccess: false,
  })

  const profileRows: CalendarProfileDTO[] = profiles.map((profile) => ({
    id: String(profile.id),
    name: profile.name,
    color: profile.color ?? null,
    emoji: profile.emoji ?? null,
    starBalance: profile.starBalance ?? 0,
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
  const taskRows: TaskDTO[] = tasks.map(mapTaskToDTO)
  const completionRows: TaskCompletionDTO[] = completions.map((completion) => ({
    id: completion.id,
    taskId: typeof completion.task === 'string' ? completion.task : completion.task.id,
    profileId:
      typeof completion.profile === 'string'
        ? completion.profile
        : completion.profile.id,
    date: dateKeyFromStored(completion.date),
    status: completion.status,
  }))
  const rewardRows = rewardDocs.map(mapRewardToDTO)
  const isOwner = role === 'owner'

  return (
    <DisplayShell householdName={household.name} hideProfiles isOwner={isOwner}>
      <HomeShell
        profiles={profileRows}
        initialEvents={eventRows}
        initialTasks={taskRows}
        initialCompletions={completionRows}
        initialRewards={rewardRows}
        isOwner={isOwner}
      />
    </DisplayShell>
  )
}
