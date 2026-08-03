'use server'

import config from '@payload-config'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getPayload } from 'payload'

import { getActiveHousehold, getSessionUser } from '@/lib/auth/session'
import { syncGoogleCalendar } from '@/lib/google-calendar/syncCalendar'

type DisconnectResult = {
  error: string | null
}

type SyncNowResult = {
  error: string | null
}

function messageFromError(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message.trim()) {
    return error.message
  }
  return fallback
}

/**
 * Runs an inbound Google Calendar sync for a connected profile calendar now.
 */
export async function syncGoogleCalendarNowAction(
  syncedCalendarId: string,
): Promise<SyncNowResult> {
  const user = await getSessionUser()
  if (!user) {
    redirect('/login')
  }

  const active = await getActiveHousehold(user)
  if (!active) {
    redirect('/register')
  }

  const id = syncedCalendarId.trim()
  if (!id) {
    return { error: 'Missing calendar connection.' }
  }

  try {
    const payload = await getPayload({ config, cron: true })
    const doc = await payload
      .findByID({
        collection: 'synced-calendars',
        id,
        depth: 0,
        user,
        overrideAccess: false,
      })
      .catch(() => null)

    if (!doc) {
      return { error: 'Calendar connection not found.' }
    }

    const householdId = typeof doc.household === 'string' ? doc.household : doc.household.id
    if (householdId !== active.household.id || doc.provider !== 'google' || !doc.active) {
      return { error: 'Calendar connection not found.' }
    }

    await syncGoogleCalendar(payload, id)
    revalidatePath('/settings/members')
    revalidatePath('/')
    return { error: null }
  } catch (error) {
    return { error: messageFromError(error, 'Unable to sync Google Calendar.') }
  }
}

/**
 * Deactivates a Google synced calendar, clears OAuth credentials,
 * and deletes inbound synced events for that connection.
 */
export async function disconnectGoogleCalendarAction(
  syncedCalendarId: string,
): Promise<DisconnectResult> {
  const user = await getSessionUser()
  if (!user) {
    redirect('/login')
  }

  const active = await getActiveHousehold(user)
  if (!active) {
    redirect('/register')
  }

  const id = syncedCalendarId.trim()
  if (!id) {
    return { error: 'Missing calendar connection.' }
  }

  try {
    const payload = await getPayload({ config })
    const doc = await payload
      .findByID({
        collection: 'synced-calendars',
        id,
        depth: 0,
        user,
        overrideAccess: false,
      })
      .catch(() => null)

    if (!doc) {
      return { error: 'Calendar connection not found.' }
    }

    const householdId = typeof doc.household === 'string' ? doc.household : doc.household.id
    if (householdId !== active.household.id) {
      return { error: 'Calendar connection not found.' }
    }

    if (doc.provider !== 'google') {
      return { error: 'Only Google connections can be disconnected here.' }
    }

    // Delete synced events for this connection (paginate).
    let hasMore = true
    while (hasMore) {
      const { docs: events, hasNextPage } = await payload.find({
        collection: 'events',
        where: {
          and: [
            { syncedCalendar: { equals: id } },
            { source: { equals: 'synced' } },
            { household: { equals: active.household.id } },
          ],
        },
        depth: 0,
        limit: 100,
        user,
        overrideAccess: false,
      })

      for (const event of events) {
        await payload.delete({
          collection: 'events',
          id: event.id,
          user,
          overrideAccess: false,
        })
      }

      hasMore = hasNextPage && events.length > 0
    }

    await payload.update({
      collection: 'synced-calendars',
      id,
      data: {
        active: false,
        lastSyncError: null,
        oauth: {
          accessToken: null,
          refreshToken: null,
          tokenExpiresAt: null,
          syncToken: null,
        },
      },
      user,
      overrideAccess: false,
    })

    revalidatePath('/settings/members')
    revalidatePath('/')
    return { error: null }
  } catch (error) {
    return { error: messageFromError(error, 'Unable to disconnect Google Calendar.') }
  }
}
