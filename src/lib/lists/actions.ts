'use server'

import config from '@payload-config'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getPayload } from 'payload'

import { getActiveHousehold, getSessionUser } from '@/lib/auth/session'
import {
  clearCheckedListItemsForUser,
  createListItemForUser,
  deleteListItemForUser,
  type ListItemWriteInput,
  updateListItemForUser,
} from '@/lib/lists/listItemWrite'
import {
  createListForUser,
  deleteListForUser,
  ensureDefaultGroceryListForUser,
  type ListWriteInput,
  updateListForUser,
} from '@/lib/lists/listWrite'
import type { ListDTO, ListItemDTO } from '@/lib/lists/types'

type ListActionResult =
  | {
      error: string
    }
  | {
      list: ListDTO
    }

type DeleteListActionResult =
  | {
      error: string
    }
  | {
      ok: true
    }

type ListItemActionResult =
  | {
      error: string
    }
  | {
      item: ListItemDTO
    }

type DeleteListItemActionResult =
  | {
      error: string
    }
  | {
      ok: true
    }

type ClearCheckedActionResult =
  | {
      error: string
    }
  | {
      deleted: number
    }

function messageFromError(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message.trim()) {
    return error.message
  }
  return fallback
}

export async function ensureDefaultGroceryListAction(): Promise<ListActionResult> {
  const user = await getSessionUser()
  if (!user) {
    redirect('/login')
  }

  const active = await getActiveHousehold(user)
  if (!active) {
    redirect('/register')
  }

  try {
    const payload = await getPayload({ config })
    const list = await ensureDefaultGroceryListForUser(
      payload,
      user,
      active.household.id,
    )
    revalidatePath('/')
    return { list }
  } catch (error) {
    return { error: messageFromError(error, 'Unable to ensure grocery list.') }
  }
}

export async function createListAction(input: ListWriteInput): Promise<ListActionResult> {
  const user = await getSessionUser()
  if (!user) {
    redirect('/login')
  }

  const active = await getActiveHousehold(user)
  if (!active) {
    redirect('/register')
  }

  try {
    const payload = await getPayload({ config })
    const list = await createListForUser(payload, user, active.household.id, input)
    revalidatePath('/')
    return { list }
  } catch (error) {
    return { error: messageFromError(error, 'Unable to create list.') }
  }
}

export async function updateListAction(
  id: string,
  input: ListWriteInput,
): Promise<ListActionResult> {
  const user = await getSessionUser()
  if (!user) {
    redirect('/login')
  }

  const active = await getActiveHousehold(user)
  if (!active) {
    redirect('/register')
  }

  try {
    const payload = await getPayload({ config })
    const list = await updateListForUser(payload, user, active.household.id, id, input)
    revalidatePath('/')
    return { list }
  } catch (error) {
    return { error: messageFromError(error, 'Unable to update list.') }
  }
}

export async function deleteListAction(id: string): Promise<DeleteListActionResult> {
  const user = await getSessionUser()
  if (!user) {
    redirect('/login')
  }

  const active = await getActiveHousehold(user)
  if (!active) {
    redirect('/register')
  }

  try {
    const payload = await getPayload({ config })
    await deleteListForUser(payload, user, active.household.id, id)
    revalidatePath('/')
    return { ok: true }
  } catch (error) {
    return { error: messageFromError(error, 'Unable to delete list.') }
  }
}

export async function createListItemAction(
  input: ListItemWriteInput,
): Promise<ListItemActionResult> {
  const user = await getSessionUser()
  if (!user) {
    redirect('/login')
  }

  const active = await getActiveHousehold(user)
  if (!active) {
    redirect('/register')
  }

  try {
    const payload = await getPayload({ config })
    const item = await createListItemForUser(payload, user, active.household.id, input)
    revalidatePath('/')
    return { item }
  } catch (error) {
    return { error: messageFromError(error, 'Unable to create list item.') }
  }
}

export async function updateListItemAction(
  id: string,
  input: { text?: string; checked?: boolean },
): Promise<ListItemActionResult> {
  const user = await getSessionUser()
  if (!user) {
    redirect('/login')
  }

  const active = await getActiveHousehold(user)
  if (!active) {
    redirect('/register')
  }

  try {
    const payload = await getPayload({ config })
    const item = await updateListItemForUser(
      payload,
      user,
      active.household.id,
      id,
      input,
    )
    revalidatePath('/')
    return { item }
  } catch (error) {
    return { error: messageFromError(error, 'Unable to update list item.') }
  }
}

export async function deleteListItemAction(id: string): Promise<DeleteListItemActionResult> {
  const user = await getSessionUser()
  if (!user) {
    redirect('/login')
  }

  const active = await getActiveHousehold(user)
  if (!active) {
    redirect('/register')
  }

  try {
    const payload = await getPayload({ config })
    await deleteListItemForUser(payload, user, active.household.id, id)
    revalidatePath('/')
    return { ok: true }
  } catch (error) {
    return { error: messageFromError(error, 'Unable to delete list item.') }
  }
}

export async function setListItemCheckedAction(
  id: string,
  checked: boolean,
): Promise<ListItemActionResult> {
  return updateListItemAction(id, { checked })
}

export async function clearCheckedListItemsAction(
  listId: string,
): Promise<ClearCheckedActionResult> {
  const user = await getSessionUser()
  if (!user) {
    redirect('/login')
  }

  const active = await getActiveHousehold(user)
  if (!active) {
    redirect('/register')
  }

  try {
    const payload = await getPayload({ config })
    const deleted = await clearCheckedListItemsForUser(
      payload,
      user,
      active.household.id,
      listId,
    )
    revalidatePath('/')
    return { deleted }
  } catch (error) {
    return { error: messageFromError(error, 'Unable to clear checked items.') }
  }
}
