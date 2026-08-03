import config from '@/payload.config'
import {
  clearCheckedListItemsForUser,
  createListItemForUser,
  updateListItemForUser,
} from '@/lib/lists/listItemWrite'
import {
  createListForUser,
  deleteListForUser,
  ensureDefaultGroceryListForUser,
  updateListForUser,
  validateListWrite,
} from '@/lib/lists/listWrite'
import type { Household, User } from '@/payload-types'
import { getPayload, type Payload } from 'payload'
import { beforeAll, describe, expect, it } from 'vitest'

let payload: Payload

async function setupHousehold(stamp: number): Promise<{
  user: User
  household: Household
}> {
  const user = await payload.create({
    collection: 'users',
    data: { email: `list-owner-${stamp}@test.com`, password: 'testtest' },
    overrideAccess: true,
  })
  const household = await payload.create({
    collection: 'households',
    data: { name: `Lists ${stamp}` },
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

  return { user, household }
}

describe('list write helpers', () => {
  beforeAll(async () => {
    payload = await getPayload({ config: await config })
  })

  it('createListForUser grocery succeeds', async () => {
    const stamp = Date.now()
    const { user, household } = await setupHousehold(stamp)

    const list = await createListForUser(payload, user, household.id, {
      name: 'Weekly groceries',
      type: 'grocery',
    })

    expect(list.name).toBe('Weekly groceries')
    expect(list.type).toBe('grocery')

    const doc = await payload.findByID({
      collection: 'lists',
      id: list.id,
      user,
      overrideAccess: false,
    })
    expect(doc.name).toBe('Weekly groceries')
    expect(doc.type).toBe('grocery')
  })

  it('validateListWrite rejects empty name', async () => {
    expect(
      validateListWrite({
        name: '   ',
        type: 'todo',
      }),
    ).toBe('List name is required.')

    const stamp = Date.now()
    const { user, household } = await setupHousehold(stamp)

    await expect(
      createListForUser(payload, user, household.id, {
        name: '   ',
        type: 'todo',
      }),
    ).rejects.toThrow('List name is required.')
  })

  it('ensureDefaultGroceryListForUser creates once; second call returns same id', async () => {
    const stamp = Date.now()
    const { user, household } = await setupHousehold(stamp)

    const first = await ensureDefaultGroceryListForUser(payload, user, household.id)
    expect(first.name).toBe('Grocery')
    expect(first.type).toBe('grocery')

    const second = await ensureDefaultGroceryListForUser(payload, user, household.id)
    expect(second.id).toBe(first.id)

    const result = await payload.find({
      collection: 'lists',
      where: {
        and: [
          { household: { equals: household.id } },
          { type: { equals: 'grocery' } },
        ],
      },
      user,
      overrideAccess: false,
    })
    expect(result.docs).toHaveLength(1)
  })

  it('createListItemForUser + toggle checked via updateListItemForUser', async () => {
    const stamp = Date.now()
    const { user, household } = await setupHousehold(stamp)

    const list = await createListForUser(payload, user, household.id, {
      name: 'Shopping',
      type: 'grocery',
    })

    const item = await createListItemForUser(payload, user, household.id, {
      listId: list.id,
      text: 'Milk',
    })

    expect(item.text).toBe('Milk')
    expect(item.checked).toBe(false)
    expect(item.listId).toBe(list.id)

    const updated = await updateListItemForUser(payload, user, household.id, item.id, {
      checked: true,
    })

    expect(updated.checked).toBe(true)

    const doc = await payload.findByID({
      collection: 'list-items',
      id: item.id,
      user,
      overrideAccess: false,
    })
    expect(doc.checked).toBe(true)
  })

  it('clearCheckedListItemsForUser deletes only checked', async () => {
    const stamp = Date.now()
    const { user, household } = await setupHousehold(stamp)

    const list = await createListForUser(payload, user, household.id, {
      name: 'Clear test',
      type: 'todo',
    })

    const milk = await createListItemForUser(payload, user, household.id, {
      listId: list.id,
      text: 'Milk',
      checked: true,
    })
    const eggs = await createListItemForUser(payload, user, household.id, {
      listId: list.id,
      text: 'Eggs',
      checked: false,
    })
    await createListItemForUser(payload, user, household.id, {
      listId: list.id,
      text: 'Bread',
      checked: true,
    })

    const deleted = await clearCheckedListItemsForUser(payload, user, household.id, list.id)
    expect(deleted).toBe(2)

    const remaining = await payload.find({
      collection: 'list-items',
      where: { list: { equals: list.id } },
      user,
      overrideAccess: false,
    })
    expect(remaining.docs).toHaveLength(1)
    expect(remaining.docs[0].id).toBe(eggs.id)
    expect(remaining.docs.some((doc) => doc.id === milk.id)).toBe(false)
  })

  it('deleteListForUser removes list and its items', async () => {
    const stamp = Date.now()
    const { user, household } = await setupHousehold(stamp)

    const list = await createListForUser(payload, user, household.id, {
      name: 'To delete',
      type: 'custom',
    })

    await createListItemForUser(payload, user, household.id, {
      listId: list.id,
      text: 'Item one',
    })
    await createListItemForUser(payload, user, household.id, {
      listId: list.id,
      text: 'Item two',
    })

    await deleteListForUser(payload, user, household.id, list.id)

    const listResult = await payload.find({
      collection: 'lists',
      where: { id: { equals: list.id } },
      user,
      overrideAccess: false,
    })
    expect(listResult.docs).toHaveLength(0)

    const itemResult = await payload.find({
      collection: 'list-items',
      where: { list: { equals: list.id } },
      user,
      overrideAccess: false,
    })
    expect(itemResult.docs).toHaveLength(0)
  })

  it('foreign household user cannot update', async () => {
    const stamp = Date.now()
    const { user: owner, household } = await setupHousehold(stamp)
    const outsider = await payload.create({
      collection: 'users',
      data: { email: `list-outsider-${stamp}@test.com`, password: 'testtest' },
      overrideAccess: true,
    })
    const otherHousehold = await payload.create({
      collection: 'households',
      data: { name: `Other Lists ${stamp}` },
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

    const created = await createListForUser(payload, owner, household.id, {
      name: 'Household list',
      type: 'todo',
    })

    await expect(
      updateListForUser(payload, outsider, otherHousehold.id, created.id, {
        name: 'Hijacked name',
        type: 'todo',
      }),
    ).rejects.toThrow()

    const doc = await payload.findByID({
      collection: 'lists',
      id: created.id,
      user: owner,
      overrideAccess: false,
    })
    expect(doc.name).toBe('Household list')
  })
})
