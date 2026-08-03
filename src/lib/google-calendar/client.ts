import { google, type calendar_v3 } from 'googleapis'

import {
  createOAuth2Client,
  getGoogleOAuthConfig,
  type GoogleOAuthConfig,
} from '@/lib/google-calendar/oauth'
import type { SyncedCalendar } from '@/payload-types'
import type { Payload } from 'payload'

export type GoogleCalendarApi = {
  events: {
    list: (params: {
      calendarId: string
      singleEvents?: boolean
      showDeleted?: boolean
      maxResults?: number
      pageToken?: string
      syncToken?: string
      timeMin?: string
      timeMax?: string
    }) => Promise<{
      data: {
        items?: calendar_v3.Schema$Event[]
        nextPageToken?: string | null
        nextSyncToken?: string | null
      }
    }>
  }
}

function relationId(value: unknown): string | null {
  if (typeof value === 'string') return value
  if (value && typeof value === 'object' && 'id' in value) {
    return String((value as { id: string | number }).id)
  }
  return null
}

export async function getAuthorizedCalendarClient(
  synced: SyncedCalendar,
  oauthConfig: GoogleOAuthConfig = getGoogleOAuthConfig()!,
): Promise<{ calendar: GoogleCalendarApi; accessToken: string; refreshToken: string | null; tokenExpiresAt: string | null }> {
  const refreshToken = synced.oauth?.refreshToken ?? null
  const accessToken = synced.oauth?.accessToken ?? null
  if (!accessToken && !refreshToken) {
    throw new Error('Google Calendar is not authorized (missing tokens).')
  }

  const auth = createOAuth2Client(oauthConfig)
  auth.setCredentials({
    access_token: accessToken ?? undefined,
    refresh_token: refreshToken ?? undefined,
    expiry_date: synced.oauth?.tokenExpiresAt
      ? Date.parse(synced.oauth.tokenExpiresAt)
      : undefined,
  })

  // Refresh if expired or near expiry.
  const expiresAt = synced.oauth?.tokenExpiresAt ? Date.parse(synced.oauth.tokenExpiresAt) : 0
  if (!accessToken || !expiresAt || expiresAt < Date.now() + 60_000) {
    if (!refreshToken) {
      throw new Error('Google access token expired and no refresh token is available.')
    }
    const { credentials } = await auth.refreshAccessToken()
    auth.setCredentials(credentials)
    return {
      calendar: google.calendar({ version: 'v3', auth }) as unknown as GoogleCalendarApi,
      accessToken: credentials.access_token ?? accessToken ?? '',
      refreshToken: credentials.refresh_token ?? refreshToken,
      tokenExpiresAt:
        typeof credentials.expiry_date === 'number'
          ? new Date(credentials.expiry_date).toISOString()
          : synced.oauth?.tokenExpiresAt ?? null,
    }
  }

  return {
    calendar: google.calendar({ version: 'v3', auth }) as unknown as GoogleCalendarApi,
    accessToken,
    refreshToken,
    tokenExpiresAt: synced.oauth?.tokenExpiresAt ?? null,
  }
}

export async function listGoogleEvents(args: {
  calendar: GoogleCalendarApi
  calendarId: string
  syncToken?: string | null
}): Promise<{ items: calendar_v3.Schema$Event[]; nextSyncToken: string | null; fullSync: boolean }> {
  const items: calendar_v3.Schema$Event[] = []
  let pageToken: string | undefined
  let nextSyncToken: string | null = null
  let fullSync = !args.syncToken

  const baseParams = args.syncToken
    ? {
        calendarId: args.calendarId,
        syncToken: args.syncToken,
        showDeleted: true,
        maxResults: 250,
      }
    : {
        calendarId: args.calendarId,
        singleEvents: true,
        showDeleted: true,
        maxResults: 250,
        timeMin: new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString(),
        timeMax: new Date(Date.now() + 730 * 24 * 60 * 60 * 1000).toISOString(),
      }

  try {
    do {
      const response = await args.calendar.events.list({
        ...baseParams,
        pageToken,
      })
      if (response.data.items?.length) {
        items.push(...response.data.items)
      }
      pageToken = response.data.nextPageToken ?? undefined
      if (response.data.nextSyncToken) {
        nextSyncToken = response.data.nextSyncToken
      }
    } while (pageToken)
  } catch (error) {
    const status =
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      typeof (error as { code?: unknown }).code === 'number'
        ? (error as { code: number }).code
        : null

    // 410 = sync token invalid → caller should retry full sync
    if (args.syncToken && status === 410) {
      return listGoogleEvents({
        calendar: args.calendar,
        calendarId: args.calendarId,
        syncToken: null,
      })
    }
    throw error
  }

  return { items, nextSyncToken, fullSync }
}

export async function persistRefreshedTokens(
  payload: Payload,
  syncedCalendarId: string,
  tokens: { accessToken: string; refreshToken: string | null; tokenExpiresAt: string | null },
): Promise<void> {
  await payload.update({
    collection: 'synced-calendars',
    id: syncedCalendarId,
    data: {
      oauth: {
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        tokenExpiresAt: tokens.tokenExpiresAt,
      },
    },
    overrideAccess: true,
  })
}

export function householdIdOf(synced: SyncedCalendar): string {
  const id = relationId(synced.household)
  if (!id) throw new Error('Synced calendar is missing household.')
  return id
}

export function profileIdOf(synced: SyncedCalendar): string {
  const id = relationId(synced.profile)
  if (!id) throw new Error('Synced calendar is missing profile.')
  return id
}
