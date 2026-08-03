import config from '@payload-config'
import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { getPayload } from 'payload'

import {
  OAUTH_STATE_COOKIE,
  exchangeCodeForTokens,
  getGoogleOAuthConfig,
  verifyOAuthState,
} from '@/lib/google-calendar/oauth'
import { membersSettingsRedirect } from '@/lib/google-calendar/paths'
import { getActiveHousehold, getSessionUser } from '@/lib/auth/session'

function clearOAuthCookie() {
  return {
    name: OAUTH_STATE_COOKIE,
    value: '',
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  }
}

export async function GET(request: Request) {
  const url = new URL(request.url)
  const redirectWith = (query: Record<string, string>) => {
    const response = NextResponse.redirect(new URL(membersSettingsRedirect(query), request.url))
    response.cookies.set(clearOAuthCookie())
    return response
  }

  const oauthConfig = getGoogleOAuthConfig()
  if (!oauthConfig) {
    return redirectWith({ gcal: 'config' })
  }

  const errorParam = url.searchParams.get('error')
  if (errorParam) {
    return redirectWith({ gcal: 'denied' })
  }

  const code = url.searchParams.get('code')?.trim()
  const stateParam = url.searchParams.get('state')?.trim()
  if (!code || !stateParam) {
    return redirectWith({ gcal: 'invalid' })
  }

  const cookieStore = await cookies()
  const cookieState = cookieStore.get(OAUTH_STATE_COOKIE)?.value
  if (!cookieState || cookieState !== stateParam) {
    return redirectWith({ gcal: 'state' })
  }

  const state = verifyOAuthState(stateParam)
  if (!state) {
    return redirectWith({ gcal: 'state' })
  }

  const user = await getSessionUser()
  if (!user) {
    return NextResponse.redirect(new URL('/login', request.url))
  }

  const active = await getActiveHousehold(user)
  if (!active) {
    return NextResponse.redirect(new URL('/register', request.url))
  }

  const payload = await getPayload({ config })
  const profile = await payload
    .findByID({
      collection: 'profiles',
      id: state.profileId,
      depth: 0,
      user,
      overrideAccess: false,
    })
    .catch(() => null)

  if (!profile) {
    return redirectWith({ gcal: 'profile_not_found' })
  }

  const profileHouseholdId =
    typeof profile.household === 'string' ? profile.household : profile.household.id
  if (profileHouseholdId !== active.household.id) {
    return redirectWith({ gcal: 'forbidden' })
  }

  let tokens
  try {
    tokens = await exchangeCodeForTokens(oauthConfig, code)
  } catch {
    return redirectWith({ gcal: 'token' })
  }

  if (!tokens.access_token) {
    return redirectWith({ gcal: 'token' })
  }

  const label = `Google — ${profile.name}`
  const tokenExpiresAt =
    typeof tokens.expiry_date === 'number' ? new Date(tokens.expiry_date).toISOString() : null

  const existing = await payload.find({
    collection: 'synced-calendars',
    where: {
      and: [
        { household: { equals: active.household.id } },
        { profile: { equals: profile.id } },
        { provider: { equals: 'google' } },
      ],
    },
    depth: 0,
    limit: 1,
    user,
    overrideAccess: false,
  })

  const oauthData = {
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token ?? existing.docs[0]?.oauth?.refreshToken ?? null,
    tokenExpiresAt,
    syncToken: null,
  }

  let syncedCalendarId: string
  try {
    if (existing.docs[0]) {
      const updated = await payload.update({
        collection: 'synced-calendars',
        id: existing.docs[0].id,
        data: {
          label,
          active: true,
          externalCalendarId: existing.docs[0].externalCalendarId || 'primary',
          connectedBy: user.id,
          lastSyncError: null,
          oauth: oauthData,
        },
        user,
        overrideAccess: false,
      })
      syncedCalendarId = updated.id
    } else {
      const created = await payload.create({
        collection: 'synced-calendars',
        data: {
          household: active.household.id,
          provider: 'google',
          label,
          profile: profile.id,
          externalCalendarId: 'primary',
          active: true,
          connectedBy: user.id,
          lastSyncError: null,
          oauth: oauthData,
        },
        user,
        overrideAccess: false,
      })
      syncedCalendarId = created.id
    }
  } catch {
    return redirectWith({ gcal: 'save' })
  }

  // Run first sync inline — Payload autoRun only starts when getPayload({ cron: true }).
  try {
    const { syncGoogleCalendar } = await import('@/lib/google-calendar/syncCalendar')
    await syncGoogleCalendar(payload, syncedCalendarId)
    return redirectWith({ gcal: 'connected' })
  } catch {
    try {
      await payload.jobs.queue({
        task: 'syncGoogleCalendar',
        input: { syncedCalendarId },
        queue: 'default',
      })
    } catch {
      // Connection succeeded; user can retry via Sync now.
    }
    return redirectWith({ gcal: 'sync_pending' })
  }
}
