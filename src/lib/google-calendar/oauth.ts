import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'

import { google } from 'googleapis'

const GOOGLE_CALENDAR_SCOPES = [
  'https://www.googleapis.com/auth/calendar.readonly',
] as const

const OAUTH_STATE_COOKIE = 'skylight_gcal_oauth_state'
const OAUTH_STATE_MAX_AGE_SEC = 60 * 10

export { GOOGLE_CALENDAR_SCOPES, OAUTH_STATE_COOKIE, OAUTH_STATE_MAX_AGE_SEC }

export type GoogleOAuthConfig = {
  clientId: string
  clientSecret: string
  redirectUri: string
}

export type OAuthStatePayload = {
  profileId: string
  nonce: string
  exp: number
}

export function getGoogleOAuthConfig(): GoogleOAuthConfig | null {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim()
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim()
  const redirectUri =
    process.env.GOOGLE_REDIRECT_URI?.trim() ||
    (process.env.NEXT_PUBLIC_APP_URL
      ? `${process.env.NEXT_PUBLIC_APP_URL.replace(/\/$/, '')}/api/google-calendar/callback`
      : '')

  if (!clientId || !clientSecret || !redirectUri) {
    return null
  }

  return { clientId, clientSecret, redirectUri }
}

export function createOAuth2Client(config: GoogleOAuthConfig) {
  return new google.auth.OAuth2(config.clientId, config.clientSecret, config.redirectUri)
}

export function buildGoogleAuthUrl(config: GoogleOAuthConfig, state: string): string {
  const client = createOAuth2Client(config)
  return client.generateAuthUrl({
    access_type: 'offline',
    prompt: 'consent',
    scope: [...GOOGLE_CALENDAR_SCOPES],
    state,
  })
}

function stateSigningSecret(): string {
  const secret = process.env.PAYLOAD_SECRET?.trim()
  if (!secret) {
    throw new Error('PAYLOAD_SECRET is required to sign OAuth state.')
  }
  return secret
}

export function createOAuthState(profileId: string): { token: string; payload: OAuthStatePayload } {
  const payload: OAuthStatePayload = {
    profileId,
    nonce: randomBytes(16).toString('hex'),
    exp: Date.now() + OAUTH_STATE_MAX_AGE_SEC * 1000,
  }
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url')
  const sig = createHmac('sha256', stateSigningSecret()).update(body).digest('base64url')
  return { token: `${body}.${sig}`, payload }
}

export function verifyOAuthState(token: string): OAuthStatePayload | null {
  const [body, sig] = token.split('.')
  if (!body || !sig) return null

  const expected = createHmac('sha256', stateSigningSecret()).update(body).digest('base64url')
  const sigBuf = Buffer.from(sig)
  const expectedBuf = Buffer.from(expected)
  if (sigBuf.length !== expectedBuf.length || !timingSafeEqual(sigBuf, expectedBuf)) {
    return null
  }

  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as OAuthStatePayload
    if (!payload.profileId || !payload.nonce || typeof payload.exp !== 'number') {
      return null
    }
    if (payload.exp < Date.now()) {
      return null
    }
    return payload
  } catch {
    return null
  }
}

export async function exchangeCodeForTokens(config: GoogleOAuthConfig, code: string) {
  const client = createOAuth2Client(config)
  const { tokens } = await client.getToken(code)
  return tokens
}
