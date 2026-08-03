import { COLOR_OPTIONS } from '@/fields/color'
import type { CalendarEventDTO } from '@/lib/calendar/types'
import type { Event, User } from '@/payload-types'
import type { Payload } from 'payload'

export type EventWriteInput = {
  title: string
  start: string
  end?: string | null
  allDay?: boolean
  location?: string | null
  color?: string | null
  notes?: string | null
  assigneeIds?: string[]
  countdownEnabled?: boolean
  notifyEnabled?: boolean
  notifyMinutesBefore?: number
}

function normalizeColor(rawColor: string): (typeof COLOR_OPTIONS)[number] {
  return COLOR_OPTIONS.includes(rawColor as (typeof COLOR_OPTIONS)[number])
    ? (rawColor as (typeof COLOR_OPTIONS)[number])
    : COLOR_OPTIONS[0]
}

export function validateEventWrite(input: EventWriteInput): string | null {
  const title = input.title.trim()
  if (!title) {
    return 'Event title is required.'
  }

  const startMs = Date.parse(input.start)
  if (!input.start || Number.isNaN(startMs)) {
    return 'Start date and time are required.'
  }

  if (input.end != null && input.end !== '') {
    const endMs = Date.parse(input.end)
    if (Number.isNaN(endMs)) {
      return 'End date and time must be valid.'
    }
    if (endMs < startMs) {
      return 'End must be on or after start.'
    }
  }

  if (
    input.notifyMinutesBefore != null &&
    (typeof input.notifyMinutesBefore !== 'number' || input.notifyMinutesBefore < 0)
  ) {
    return 'Notify minutes must be 0 or greater.'
  }

  return null
}

export function mapEventToDTO(doc: Event): CalendarEventDTO {
  const assignees = (doc.assignees ?? []).map((assignee) =>
    typeof assignee === 'string' ? assignee : assignee.id,
  )

  return {
    id: doc.id,
    title: doc.title,
    start: doc.start,
    end: doc.end ?? null,
    allDay: doc.allDay ?? false,
    location: doc.location ?? null,
    color: doc.color ?? null,
    notes: doc.notes ?? null,
    assignees,
    countdownEnabled: doc.countdownEnabled ?? false,
    notifyEnabled: doc.notifyEnabled ?? false,
    notifyMinutesBefore: doc.notifyMinutesBefore ?? 15,
  }
}

function buildEventData(input: EventWriteInput, householdId: string) {
  const title = input.title.trim()
  const color =
    input.color != null && input.color.trim() !== ''
      ? normalizeColor(input.color.trim())
      : null

  return {
    household: householdId,
    title,
    start: input.start,
    end: input.end || null,
    allDay: input.allDay ?? false,
    location: input.location?.trim() || null,
    color,
    notes: input.notes?.trim() || null,
    assignees: input.assigneeIds ?? [],
    countdownEnabled: input.countdownEnabled ?? false,
    notifyEnabled: input.notifyEnabled ?? false,
    notifyMinutesBefore: input.notifyMinutesBefore ?? 15,
    source: 'local' as const,
  }
}

async function verifyAssignees(
  payload: Payload,
  user: User,
  householdId: string,
  assigneeIds: string[],
): Promise<void> {
  if (assigneeIds.length === 0) {
    return
  }

  const { docs } = await payload.find({
    collection: 'profiles',
    where: {
      and: [{ household: { equals: householdId } }, { id: { in: assigneeIds } }],
    },
    limit: assigneeIds.length,
    user,
    overrideAccess: false,
  })

  if (docs.length !== assigneeIds.length) {
    throw new Error('One or more assignees are not in this household.')
  }
}

function assertValidInput(input: EventWriteInput): void {
  const error = validateEventWrite(input)
  if (error) {
    throw new Error(error)
  }
}

export async function createEventForUser(
  payload: Payload,
  user: User,
  householdId: string,
  input: EventWriteInput,
): Promise<CalendarEventDTO> {
  assertValidInput(input)
  await verifyAssignees(payload, user, householdId, input.assigneeIds ?? [])

  const doc = await payload.create({
    collection: 'events',
    data: buildEventData(input, householdId),
    user,
    overrideAccess: false,
  })

  return mapEventToDTO(doc)
}

export async function updateEventForUser(
  payload: Payload,
  user: User,
  householdId: string,
  id: string,
  input: EventWriteInput,
): Promise<CalendarEventDTO> {
  assertValidInput(input)
  await verifyAssignees(payload, user, householdId, input.assigneeIds ?? [])

  const doc = await payload.update({
    collection: 'events',
    id,
    data: buildEventData(input, householdId),
    user,
    overrideAccess: false,
  })

  return mapEventToDTO(doc)
}

export async function deleteEventForUser(
  payload: Payload,
  user: User,
  _householdId: string,
  id: string,
): Promise<void> {
  await payload.delete({
    collection: 'events',
    id,
    user,
    overrideAccess: false,
  })
}
