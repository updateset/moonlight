import config from '@/payload.config'
import { setCompletionForUser } from '@/lib/tasks/completionWrite'
import {
  createTaskForUser,
  deleteTaskForUser,
  updateTaskForUser,
  validateTaskWrite,
} from '@/lib/tasks/taskWrite'
import type { Household, Profile, User } from '@/payload-types'
import { getPayload, type Payload } from 'payload'
import { beforeAll, describe, expect, it } from 'vitest'

let payload: Payload

async function setupHousehold(stamp: number): Promise<{
  user: User
  household: Household
  profile: Profile
}> {
  const user = await payload.create({
    collection: 'users',
    data: { email: `task-owner-${stamp}@test.com`, password: 'testtest' },
    overrideAccess: true,
  })
  const household = await payload.create({
    collection: 'households',
    data: { name: `Tasks ${stamp}` },
    overrideAccess: true,
  })
  await payload.create({
    collection: 'memberships',
    data: {
      household: household.id,
      user: user.id,
      role: 'owner',
      inviteStatus: 'accepted',
    },
    overrideAccess: true,
  })
  const profile = await payload.create({
    collection: 'profiles',
    data: { household: household.id, name: 'Kid', starBalance: 0 },
    overrideAccess: true,
    context: { skipHouseholdGuard: true },
  })

  return { user, household, profile }
}

describe('task write helpers', () => {
  beforeAll(async () => {
    payload = await getPayload({ config: await config })
  })

  it('create chore succeeds', async () => {
    const stamp = Date.now()
    const { user, household } = await setupHousehold(stamp)

    const task = await createTaskForUser(payload, user, household.id, {
      kind: 'chore',
      title: 'Take out trash',
      dueDate: '2026-08-15',
    })

    expect(task.title).toBe('Take out trash')
    expect(task.kind).toBe('chore')
    expect(task.dueDate).toBe('2026-08-15')
    expect(task.recurrence).toEqual({
      frequency: 'none',
      interval: 1,
      endDate: null,
    })

    const doc = await payload.findByID({
      collection: 'tasks',
      id: task.id,
      user,
      overrideAccess: false,
    })
    expect(doc.title).toBe('Take out trash')
  })

  it('rejects empty title', async () => {
    expect(
      validateTaskWrite({
        kind: 'chore',
        title: '   ',
      }),
    ).toBe('Task title is required.')

    const stamp = Date.now()
    const { user, household } = await setupHousehold(stamp)

    await expect(
      createTaskForUser(payload, user, household.id, {
        kind: 'chore',
        title: '   ',
      }),
    ).rejects.toThrow('Task title is required.')
  })

  it('update changes title', async () => {
    const stamp = Date.now()
    const { user, household } = await setupHousehold(stamp)

    const created = await createTaskForUser(payload, user, household.id, {
      kind: 'chore',
      title: 'Original title',
    })

    const updated = await updateTaskForUser(payload, user, household.id, created.id, {
      kind: 'chore',
      title: 'Updated title',
    })

    expect(updated.title).toBe('Updated title')

    const doc = await payload.findByID({
      collection: 'tasks',
      id: created.id,
      user,
      overrideAccess: false,
    })
    expect(doc.title).toBe('Updated title')
  })

  it('delete removes task', async () => {
    const stamp = Date.now()
    const { user, household } = await setupHousehold(stamp)

    const created = await createTaskForUser(payload, user, household.id, {
      kind: 'chore',
      title: 'To delete',
    })

    await deleteTaskForUser(payload, user, household.id, created.id)

    const result = await payload.find({
      collection: 'tasks',
      where: { id: { equals: created.id } },
      user,
      overrideAccess: false,
    })
    expect(result.docs).toHaveLength(0)
  })

  it('set complete upserts completion', async () => {
    const stamp = Date.now()
    const { user, household, profile } = await setupHousehold(stamp)

    const task = await createTaskForUser(payload, user, household.id, {
      kind: 'chore',
      title: 'Make bed',
      dueDate: '2026-08-15',
    })

    const completion = await setCompletionForUser(payload, user, household.id, {
      taskId: task.id,
      profileId: profile.id,
      date: '2026-08-15',
      status: 'complete',
    })

    expect(completion.taskId).toBe(task.id)
    expect(completion.profileId).toBe(profile.id)
    expect(completion.date).toBe('2026-08-15')
    expect(completion.status).toBe('complete')

    const result = await payload.find({
      collection: 'task-completions',
      where: {
        and: [
          { task: { equals: task.id } },
          { profile: { equals: profile.id } },
        ],
      },
      user,
      overrideAccess: false,
    })
    expect(result.docs).toHaveLength(1)
    expect(result.docs[0].status).toBe('complete')
  })

  it('set skipped updates existing completion', async () => {
    const stamp = Date.now()
    const { user, household, profile } = await setupHousehold(stamp)

    const task = await createTaskForUser(payload, user, household.id, {
      kind: 'chore',
      title: 'Walk dog',
      dueDate: '2026-08-16',
    })

    await setCompletionForUser(payload, user, household.id, {
      taskId: task.id,
      profileId: profile.id,
      date: '2026-08-16',
      status: 'complete',
    })

    const skipped = await setCompletionForUser(payload, user, household.id, {
      taskId: task.id,
      profileId: profile.id,
      date: '2026-08-16',
      status: 'skipped',
    })

    expect(skipped.status).toBe('skipped')

    const result = await payload.find({
      collection: 'task-completions',
      where: {
        and: [
          { task: { equals: task.id } },
          { profile: { equals: profile.id } },
        ],
      },
      user,
      overrideAccess: false,
    })
    expect(result.docs).toHaveLength(1)
    expect(result.docs[0].status).toBe('skipped')
  })

  it('user from another household cannot update task', async () => {
    const stamp = Date.now()
    const { user: owner, household } = await setupHousehold(stamp)
    const outsider = await payload.create({
      collection: 'users',
      data: { email: `task-outsider-${stamp}@test.com`, password: 'testtest' },
      overrideAccess: true,
    })
    const otherHousehold = await payload.create({
      collection: 'households',
      data: { name: `Other Tasks ${stamp}` },
      overrideAccess: true,
    })
    await payload.create({
      collection: 'memberships',
      data: {
        household: otherHousehold.id,
        user: outsider.id,
        role: 'owner',
        inviteStatus: 'accepted',
      },
      overrideAccess: true,
    })

    const created = await createTaskForUser(payload, owner, household.id, {
      kind: 'chore',
      title: 'Household task',
    })

    await expect(
      updateTaskForUser(payload, outsider, otherHousehold.id, created.id, {
        kind: 'chore',
        title: 'Hijacked title',
      }),
    ).rejects.toThrow()

    const doc = await payload.findByID({
      collection: 'tasks',
      id: created.id,
      user: owner,
      overrideAccess: false,
    })
    expect(doc.title).toBe('Household task')
  })
})
