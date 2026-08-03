import { COLOR_OPTIONS } from '@/fields/color'
import { dateKeyFromStored } from '@/lib/tasks/occurrence'
import type { TaskDTO, TaskKind, TimeOfDay } from '@/lib/tasks/types'
import type { Task, User } from '@/payload-types'
import type { Payload } from 'payload'

export type TaskWriteInput = {
  kind: TaskKind
  title: string
  emoji?: string | null
  description?: string | null
  color?: string | null
  assigneeIds?: string[]
  recurrence?: {
    frequency?: 'none' | 'daily' | 'weekly' | 'monthly'
    interval?: number
    endDate?: string | null
  }
  dueDate?: string | null
  dueTime?: string | null
  timeOfDay?: TimeOfDay | null
  habitTracking?: boolean
  starValue?: number
  notifyEnabled?: boolean
  notifyMinutesBefore?: number
}

function normalizeColor(rawColor: string): (typeof COLOR_OPTIONS)[number] {
  return COLOR_OPTIONS.includes(rawColor as (typeof COLOR_OPTIONS)[number])
    ? (rawColor as (typeof COLOR_OPTIONS)[number])
    : COLOR_OPTIONS[0]
}

function normalizeDateKey(value: string | null | undefined): string | null {
  if (value == null || value === '') {
    return null
  }
  return dateKeyFromStored(value)
}

export function validateTaskWrite(input: TaskWriteInput): string | null {
  const title = input.title.trim()
  if (!title) {
    return 'Task title is required.'
  }

  if (input.kind !== 'chore' && input.kind !== 'routine') {
    return 'Task kind must be chore or routine.'
  }

  if (
    input.starValue != null &&
    (typeof input.starValue !== 'number' || input.starValue < 0)
  ) {
    return 'Star value must be a number greater than or equal to 0.'
  }

  const interval = input.recurrence?.interval
  if (interval != null && interval < 1) {
    return 'Recurrence interval must be at least 1.'
  }

  if (
    input.notifyMinutesBefore != null &&
    (typeof input.notifyMinutesBefore !== 'number' || input.notifyMinutesBefore < 0)
  ) {
    return 'Notify minutes must be 0 or greater.'
  }

  return null
}

export function mapTaskToDTO(doc: Task): TaskDTO {
  const assignees = (doc.assignees ?? []).map((assignee) =>
    typeof assignee === 'string' ? assignee : assignee.id,
  )

  const recurrence = doc.recurrence ?? {}

  return {
    id: doc.id,
    kind: doc.kind,
    title: doc.title,
    emoji: doc.emoji ?? null,
    description: doc.description ?? null,
    color: doc.color ?? null,
    assignees,
    recurrence: {
      frequency: recurrence.frequency ?? 'none',
      interval: recurrence.interval ?? 1,
      endDate: recurrence.endDate ? normalizeDateKey(recurrence.endDate) : null,
    },
    dueDate: doc.dueDate ? normalizeDateKey(doc.dueDate) : null,
    dueTime: doc.dueTime ?? null,
    timeOfDay: doc.timeOfDay ?? null,
    habitTracking: doc.habitTracking ?? false,
    starValue: doc.starValue ?? 0,
    notifyEnabled: doc.notifyEnabled ?? false,
    notifyMinutesBefore: doc.notifyMinutesBefore ?? 15,
    createdAt: doc.createdAt,
  }
}

function buildTaskData(input: TaskWriteInput, householdId: string) {
  const title = input.title.trim()
  const color =
    input.color != null && input.color.trim() !== ''
      ? normalizeColor(input.color.trim())
      : null

  const frequency = input.recurrence?.frequency ?? 'none'
  const interval = input.recurrence?.interval ?? 1
  const endDate = input.recurrence?.endDate
    ? normalizeDateKey(input.recurrence.endDate)
    : null

  return {
    household: householdId,
    kind: input.kind,
    title,
    emoji: input.emoji?.trim() || null,
    description: input.description?.trim() || null,
    color,
    assignees: input.assigneeIds ?? [],
    recurrence: {
      frequency,
      interval,
      endDate,
    },
    dueDate: input.dueDate ? normalizeDateKey(input.dueDate) : null,
    dueTime: input.dueTime?.trim() || null,
    timeOfDay: input.timeOfDay ?? null,
    habitTracking: input.habitTracking ?? false,
    starValue: input.starValue ?? 0,
    notifyEnabled: input.notifyEnabled ?? false,
    notifyMinutesBefore: input.notifyMinutesBefore ?? 15,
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

function assertValidInput(input: TaskWriteInput): void {
  const error = validateTaskWrite(input)
  if (error) {
    throw new Error(error)
  }
}

export async function createTaskForUser(
  payload: Payload,
  user: User,
  householdId: string,
  input: TaskWriteInput,
): Promise<TaskDTO> {
  assertValidInput(input)
  await verifyAssignees(payload, user, householdId, input.assigneeIds ?? [])

  const doc = await payload.create({
    collection: 'tasks',
    data: buildTaskData(input, householdId),
    user,
    overrideAccess: false,
  })

  return mapTaskToDTO(doc)
}

export async function updateTaskForUser(
  payload: Payload,
  user: User,
  householdId: string,
  id: string,
  input: TaskWriteInput,
): Promise<TaskDTO> {
  assertValidInput(input)
  await verifyAssignees(payload, user, householdId, input.assigneeIds ?? [])

  const doc = await payload.update({
    collection: 'tasks',
    id,
    data: buildTaskData(input, householdId),
    user,
    overrideAccess: false,
  })

  return mapTaskToDTO(doc)
}

export async function deleteTaskForUser(
  payload: Payload,
  user: User,
  _householdId: string,
  id: string,
): Promise<void> {
  await payload.delete({
    collection: 'tasks',
    id,
    user,
    overrideAccess: false,
  })
}
