import config from '@payload-config'
import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { getPayload } from 'payload'

import {
  OAUTH_STATE_COOKIE,
  OAUTH_STATE_MAX_AGE_SEC,
  buildGoogleAuthUrl,
  createOAuthState,
  getGoogleOAuthConfig,
} from '@/lib/google-calendar/oauth'
import { membersSettingsRedirect } from '@/lib/google-calendar/paths'
import { getActiveHousehold, getSessionUser } from '@/lib/auth/session'

export async function GET(request: Request) {
  const oauthConfig = getGoogleOAuthConfig()
  if (!oauthConfig) {
    return NextResponse.redirect(
      new URL(membersSettingsRedirect({ gcal: 'config' }), request.url),
    )
  }

  const user = await getSessionUser()
  if (!user) {
    const login = new URL('/login', request.url)
    login.searchParams.set('next', `/api/google-calendar/connect?${new URL(request.url).searchParams.toString()}`)
    return NextResponse.redirect(login)
  }

  const active = await getActiveHousehold(user)
  if (!active) {
    return NextResponse.redirect(new URL('/register', request.url))
  }

  const profileId = new URL(request.url).searchParams.get('profileId')?.trim()
  if (!profileId) {
    return NextResponse.redirect(
      new URL(membersSettingsRedirect({ gcal: 'missing_profile' }), request.url),
    )
  }

  const payload = await getPayload({ config })
  const profile = await payload
    .findByID({
      collection: 'profiles',
      id: profileId,
      depth: 0,
      user,
      overrideAccess: false,
    })
    .catch(() => null)

  if (!profile) {
    return NextResponse.redirect(
      new URL(membersSettingsRedirect({ gcal: 'profile_not_found' }), request.url),
    )
  }

  const profileHouseholdId =
    typeof profile.household === 'string' ? profile.household : profile.household.id
  if (profileHouseholdId !== active.household.id) {
    return NextResponse.redirect(
      new URL(membersSettingsRedirect({ gcal: 'forbidden' }), request.url),
    )
  }

  const { token } = createOAuthState(profileId)
  const cookieStore = await cookies()
  cookieStore.set(OAUTH_STATE_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: OAUTH_STATE_MAX_AGE_SEC,
  })

  return NextResponse.redirect(buildGoogleAuthUrl(oauthConfig, token))
}
