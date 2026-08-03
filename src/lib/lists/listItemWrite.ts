import type { ListItemDTO } from '@/lib/lists/types'
import type { ListItem, User } from '@/payload-types'
import type { Payload } from 'payload'

export type ListItemWriteInput = {
  listId: string
  text: string
  checked?: boolean
  sourceRecipe?: string | null
  sourceMeal?: string | null
}

function householdIdFromDoc(household: string | { id: string }): string {
  return typeof household === 'string' ? household : household.id
}

function listIdFromDoc(list: string | { id: string }): string {
  return typeof list === 'string' ? list : list.id
}

export function validateListItemWrite(input: ListItemWriteInput): string | null {
  const text = input.text.trim()
  if (!text) {
    return 'List item text is required.'
  }

  if (!input.listId.trim()) {
    return 'List is required.'
  }

  return null
}

export function mapListItemToDTO(doc: ListItem): ListItemDTO {
  return {
    id: doc.id,
    listId: listIdFromDoc(doc.list),
    text: doc.text,
    checked: doc.checked ?? false,
  }
}

function assertValidInput(input: ListItemWriteInput): void {
  const error = validateListItemWrite(input)
  if (error) {
    throw new Error(error)
  }
}

async function verifyListInHousehold(
  payload: Payload,
  user: User,
  householdId: string,
  listId: string,
): Promise<void> {
  let doc
  try {
    doc = await payload.findByID({
      collection: 'lists',
      id: listId,
      user,
      overrideAccess: false,
    })
  } catch {
    throw new Error('List not found.')
  }

  if (householdIdFromDoc(doc.household) !== householdId) {
    throw new Error('List not found.')
  }
}

async function verifyListItemInHousehold(
  payload: Payload,
  user: User,
  householdId: string,
  id: string,
): Promise<ListItem> {
  let doc: ListItem
  try {
    doc = await payload.findByID({
      collection: 'list-items',
      id,
      user,
      overrideAccess: false,
    })
  } catch {
    throw new Error('List item not found.')
  }

  if (householdIdFromDoc(doc.household) !== householdId) {
    throw new Error('List item not found.')
  }

  return doc
}

export async function createListItemForUser(
  payload: Payload,
  user: User,
  householdId: string,
  input: ListItemWriteInput,
): Promise<ListItemDTO> {
  assertValidInput(input)
  await verifyListInHousehold(payload, user, householdId, input.listId)

  const doc = await payload.create({
    collection: 'list-items',
    data: {
      household: householdId,
      list: input.listId,
      text: input.text.trim(),
      checked: input.checked ?? false,
      ...(input.sourceRecipe ? { sourceRecipe: input.sourceRecipe } : {}),
      ...(input.sourceMeal ? { sourceMeal: input.sourceMeal } : {}),
    },
    user,
    overrideAccess: false,
  })

  return mapListItemToDTO(doc)
}

export async function updateListItemForUser(
  payload: Payload,
  user: User,
  householdId: string,
  id: string,
  input: { text?: string; checked?: boolean },
): Promise<ListItemDTO> {
  const existing = await verifyListItemInHousehold(payload, user, householdId, id)

  const data: { text?: string; checked?: boolean } = {}

  if (input.text != null) {
    const text = input.text.trim()
    if (!text) {
      throw new Error('List item text is required.')
    }
    data.text = text
  }

  if (input.checked != null) {
    data.checked = input.checked
  }

  const doc = await payload.update({
    collection: 'list-items',
    id,
    data: {
      household: householdId,
      list: listIdFromDoc(existing.list),
      ...data,
    },
    user,
    overrideAccess: false,
  })

  return mapListItemToDTO(doc)
}

export async function deleteListItemForUser(
  payload: Payload,
  user: User,
  householdId: string,
  id: string,
): Promise<void> {
  await verifyListItemInHousehold(payload, user, householdId, id)

  await payload.delete({
    collection: 'list-items',
    id,
    user,
    overrideAccess: false,
  })
}

export async function clearCheckedListItemsForUser(
  payload: Payload,
  user: User,
  householdId: string,
  listId: string,
): Promise<number> {
  await verifyListInHousehold(payload, user, householdId, listId)

  const { docs } = await payload.find({
    collection: 'list-items',
    where: {
      and: [
        { list: { equals: listId } },
        { checked: { equals: true } },
      ],
    },
    limit: 500,
    user,
    overrideAccess: false,
  })

  for (const item of docs) {
    await payload.delete({
      collection: 'list-items',
      id: item.id,
      user,
      overrideAccess: false,
    })
  }

  return docs.length
}
