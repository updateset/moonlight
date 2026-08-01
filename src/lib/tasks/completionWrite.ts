import { dateKeyFromStored } from '@/lib/tasks/occurrence'
import type { CompletionStatus, TaskCompletionDTO } from '@/lib/tasks/types'
import type { TaskCompletion, User } from '@/payload-types'
import type { Payload } from 'payload'

export type CompletionWriteInput = {
  taskId: string
  profileId: string
  date: string
  status: CompletionStatus
}

function mapCompletionToDTO(doc: TaskCompletion): TaskCompletionDTO {
  return {
    id: doc.id,
    taskId: typeof doc.task === 'string' ? doc.task : doc.task.id,
    profileId: typeof doc.profile === 'string' ? doc.profile : doc.profile.id,
    date: dateKeyFromStored(doc.date),
    status: doc.status,
  }
}

async function verifyTaskAndProfile(
  payload: Payload,
  user: User,
  householdId: string,
  taskId: string,
  profileId: string,
): Promise<void> {
  const task = await payload.findByID({
    collection: 'tasks',
    id: taskId,
    user,
    overrideAccess: false,
  })

  const taskHousehold =
    typeof task.household === 'string' ? task.household : task.household.id
  if (taskHousehold !== householdId) {
    throw new Error('Task is not in this household.')
  }

  const profile = await payload.findByID({
    collection: 'profiles',
    id: profileId,
    user,
    overrideAccess: false,
  })

  const profileHousehold =
    typeof profile.household === 'string' ? profile.household : profile.household.id
  if (profileHousehold !== householdId) {
    throw new Error('Profile is not in this household.')
  }
}

export async function setCompletionForUser(
  payload: Payload,
  user: User,
  householdId: string,
  input: CompletionWriteInput,
): Promise<TaskCompletionDTO> {
  await verifyTaskAndProfile(
    payload,
    user,
    householdId,
    input.taskId,
    input.profileId,
  )

  const { docs } = await payload.find({
    collection: 'task-completions',
    where: {
      and: [
        { task: { equals: input.taskId } },
        { profile: { equals: input.profileId } },
      ],
    },
    limit: 100,
    user,
    overrideAccess: false,
  })

  const existing = docs.find((doc) => dateKeyFromStored(doc.date) === input.date)

  if (existing) {
    const doc = await payload.update({
      collection: 'task-completions',
      id: existing.id,
      data: { status: input.status },
      user,
      overrideAccess: false,
    })
    return mapCompletionToDTO(doc)
  }

  const doc = await payload.create({
    collection: 'task-completions',
    data: {
      household: householdId,
      task: input.taskId,
      profile: input.profileId,
      date: input.date,
      status: input.status,
    },
    user,
    overrideAccess: false,
  })

  return mapCompletionToDTO(doc)
}
