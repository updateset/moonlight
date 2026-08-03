import { COLOR_OPTIONS } from '@/fields/color'
import type { ListDTO, ListType } from '@/lib/lists/types'
import type { List, User } from '@/payload-types'
import type { Payload } from 'payload'

export type ListWriteInput = {
  name: string
  type: ListType
  color?: string | null
}

const LIST_TYPES: ListType[] = ['grocery', 'todo', 'custom']

function normalizeColor(rawColor: string): (typeof COLOR_OPTIONS)[number] {
  return COLOR_OPTIONS.includes(rawColor as (typeof COLOR_OPTIONS)[number])
    ? (rawColor as (typeof COLOR_OPTIONS)[number])
    : COLOR_OPTIONS[0]
}

function householdIdFromDoc(household: string | { id: string }): string {
  return typeof household === 'string' ? household : household.id
}

export function validateListWrite(input: ListWriteInput): string | null {
  const name = input.name.trim()
  if (!name) {
    return 'List name is required.'
  }

  if (!LIST_TYPES.includes(input.type)) {
    return 'List type must be grocery, todo, or custom.'
  }

  if (
    input.color != null &&
    input.color.trim() !== '' &&
    !COLOR_OPTIONS.includes(input.color.trim() as (typeof COLOR_OPTIONS)[number])
  ) {
    return 'List color must be one of the allowed options.'
  }

  return null
}

export function mapListToDTO(doc: List): ListDTO {
  return {
    id: doc.id,
    name: doc.name,
    type: doc.type,
    color: doc.color ?? null,
  }
}

function buildListData(input: ListWriteInput, householdId: string) {
  const name = input.name.trim()
  const color =
    input.color != null && input.color.trim() !== ''
      ? normalizeColor(input.color.trim())
      : COLOR_OPTIONS[0]

  return {
    household: householdId,
    name,
    type: input.type,
    color,
  }
}

function assertValidInput(input: ListWriteInput): void {
  const error = validateListWrite(input)
  if (error) {
    throw new Error(error)
  }
}

async function verifyListInHousehold(
  payload: Payload,
  user: User,
  householdId: string,
  id: string,
): Promise<List> {
  let doc: List
  try {
    doc = await payload.findByID({
      collection: 'lists',
      id,
      user,
      overrideAccess: false,
    })
  } catch {
    throw new Error('List not found.')
  }

  if (householdIdFromDoc(doc.household) !== householdId) {
    throw new Error('List not found.')
  }

  return doc
}

export async function createListForUser(
  payload: Payload,
  user: User,
  householdId: string,
  input: ListWriteInput,
): Promise<ListDTO> {
  assertValidInput(input)

  const doc = await payload.create({
    collection: 'lists',
    data: buildListData(input, householdId),
    user,
    overrideAccess: false,
  })

  return mapListToDTO(doc)
}

export async function updateListForUser(
  payload: Payload,
  user: User,
  householdId: string,
  id: string,
  input: ListWriteInput,
): Promise<ListDTO> {
  assertValidInput(input)
  await verifyListInHousehold(payload, user, householdId, id)

  const doc = await payload.update({
    collection: 'lists',
    id,
    data: buildListData(input, householdId),
    user,
    overrideAccess: false,
  })

  return mapListToDTO(doc)
}

export async function deleteListForUser(
  payload: Payload,
  user: User,
  householdId: string,
  id: string,
): Promise<void> {
  await verifyListInHousehold(payload, user, householdId, id)

  const { docs: items } = await payload.find({
    collection: 'list-items',
    where: { list: { equals: id } },
    limit: 500,
    user,
    overrideAccess: false,
  })

  for (const item of items) {
    await payload.delete({
      collection: 'list-items',
      id: item.id,
      user,
      overrideAccess: false,
    })
  }

  await payload.delete({
    collection: 'lists',
    id,
    user,
    overrideAccess: false,
  })
}

export async function ensureDefaultGroceryListForUser(
  payload: Payload,
  user: User,
  householdId: string,
): Promise<ListDTO> {
  const { docs } = await payload.find({
    collection: 'lists',
    where: {
      and: [
        { household: { equals: householdId } },
        { type: { equals: 'grocery' } },
      ],
    },
    limit: 1,
    user,
    overrideAccess: false,
  })

  if (docs.length > 0) {
    return mapListToDTO(docs[0])
  }

  return createListForUser(payload, user, householdId, {
    name: 'Grocery',
    type: 'grocery',
  })
}
