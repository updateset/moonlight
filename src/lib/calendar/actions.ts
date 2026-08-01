'use server'

import config from '@payload-config'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getPayload } from 'payload'

import {
  createEventForUser,
  deleteEventForUser,
  type EventWriteInput,
  updateEventForUser,
} from '@/lib/calendar/eventWrite'
import type { CalendarEventDTO } from '@/lib/calendar/types'
import { getActiveHousehold, getSessionUser } from '@/lib/auth/session'

type EventActionResult =
  | {
      error: string
    }
  | {
      event: CalendarEventDTO
    }

type DeleteEventActionResult =
  | {
      error: string
    }
  | {
      ok: true
    }

function messageFromError(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message.trim()) {
    return error.message
  }
  return fallback
}

export async function createEventAction(input: EventWriteInput): Promise<EventActionResult> {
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
    const event = await createEventForUser(payload, user, active.household.id, input)
    revalidatePath('/')
    return { event }
  } catch (error) {
    return { error: messageFromError(error, 'Unable to create event.') }
  }
}

export async function updateEventAction(
  id: string,
  input: EventWriteInput,
): Promise<EventActionResult> {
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
    const event = await updateEventForUser(payload, user, active.household.id, id, input)
    revalidatePath('/')
    return { event }
  } catch (error) {
    return { error: messageFromError(error, 'Unable to update event.') }
  }
}

export async function deleteEventAction(id: string): Promise<DeleteEventActionResult> {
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
    await deleteEventForUser(payload, user, active.household.id, id)
    revalidatePath('/')
    return { ok: true }
  } catch (error) {
    return { error: messageFromError(error, 'Unable to delete event.') }
  }
}
