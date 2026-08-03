'use server'

import { randomBytes } from 'node:crypto'

import { login, logout } from '@payloadcms/next/auth'
import config from '@payload-config'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getPayload } from 'payload'

import { runOnboard } from '@/endpoints/onboard'
import { COLOR_OPTIONS } from '@/fields/color'
import { parseTimeHm } from '@/lib/calendar/expandWorkSchedule'
import { validateRemoveMembership, validateRevokeInvite } from '@/lib/auth/membershipGuards'
import { getActiveHousehold, getSessionUser } from '@/lib/auth/session'
import type { User } from '@/payload-types'

type AuthActionError = { error: string }

type LoginActionArgs = {
  email: string
  password: string
  next?: string
}

type RegisterActionArgs = {
  email: string
  password: string
  householdName: string
  next?: string
}

type AcceptInviteActionResult = {
  error: string
}

type MembersActionResult = {
  error: string
}

type CreateInviteActionResult =
  | {
      error: string
    }
  | {
      path: string
      token: string
    }

function isRedirectError(error: unknown): error is { digest: string } {
  return (
    typeof error === 'object' &&
    error !== null &&
    'digest' in error &&
    typeof (error as { digest?: unknown }).digest === 'string' &&
    (error as { digest: string }).digest.startsWith('NEXT_REDIRECT')
  )
}

function messageFromError(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message.trim()) {
    return error.message
  }
  return fallback
}

function normalizeColor(rawColor: string): (typeof COLOR_OPTIONS)[number] {
  return COLOR_OPTIONS.includes(rawColor as (typeof COLOR_OPTIONS)[number])
    ? (rawColor as (typeof COLOR_OPTIONS)[number])
    : COLOR_OPTIONS[0]
}

function safeNextPath(raw: string | undefined): string | null {
  if (!raw) return null
  const trimmed = raw.trim()
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return null
  }
  return trimmed
}

function postOnboardRedirect(nextPath: string | null): string {
  if (nextPath?.startsWith('/invite/')) {
    return nextPath
  }
  return nextPath ?? '/onboarding/profiles'
}

export async function loginAction({
  email,
  password,
  next,
}: LoginActionArgs): Promise<AuthActionError | void> {
  const normalizedEmail = email.trim().toLowerCase()
  if (!normalizedEmail || !password) {
    return { error: 'Email and password are required.' }
  }

  try {
    const result = await login({
      collection: 'users',
      config,
      email: normalizedEmail,
      password,
    })

    const user = result.user as User | undefined
    if (!user) {
      return { error: 'Unable to log in. Please try again.' }
    }

    const membership = await getActiveHousehold(user)
    const nextPath = safeNextPath(next)
    redirect(
      membership
        ? (nextPath ?? '/')
        : nextPath
          ? `/register?next=${encodeURIComponent(nextPath)}`
          : '/register',
    )
  } catch (error) {
    if (isRedirectError(error)) {
      throw error
    }

    return {
      error: messageFromError(error, 'Invalid email or password.'),
    }
  }
}

export async function registerAction({
  email,
  password,
  householdName,
  next,
}: RegisterActionArgs): Promise<AuthActionError | void> {
  const normalizedEmail = email.trim().toLowerCase()
  const trimmedHouseholdName = householdName.trim()
  const nextPath = safeNextPath(next)
  const isInviteFlow = nextPath?.startsWith('/invite/') ?? false

  // Invite joins create their household membership by accepting the invite,
  // so a household name is neither required nor onboarded here.
  if (!isInviteFlow && !trimmedHouseholdName) {
    return { error: 'Household is required.' }
  }

  try {
    const payload = await getPayload({ config })
    const sessionUser = await getSessionUser()

    if (sessionUser) {
      const membership = await getActiveHousehold(sessionUser)
      if (membership) {
        redirect(nextPath ?? '/')
      }

      if (isInviteFlow) {
        redirect(nextPath as string)
      }

      await runOnboard({
        payload,
        user: sessionUser,
        householdName: trimmedHouseholdName,
      })

      redirect(postOnboardRedirect(nextPath))
    }

    if (!normalizedEmail) {
      return { error: 'Email is required.' }
    }

    if (!password) {
      return { error: 'Password is required.' }
    }

    await payload.create({
      collection: 'users',
      data: {
        email: normalizedEmail,
        password,
      },
      overrideAccess: true,
    })

    const loginResult = await login({
      collection: 'users',
      config,
      email: normalizedEmail,
      password,
    })

    const loggedInUser = loginResult.user as User | undefined
    if (!loggedInUser) {
      return { error: 'Unable to log in after registration.' }
    }

    if (isInviteFlow) {
      redirect(nextPath as string)
    }

    await runOnboard({
      payload,
      user: loggedInUser,
      householdName: trimmedHouseholdName,
    })

    redirect(postOnboardRedirect(nextPath))
  } catch (error) {
    if (isRedirectError(error)) {
      throw error
    }

    return {
      error: messageFromError(error, 'Unable to register. Please try again.'),
    }
  }
}

export async function logoutAction(): Promise<AuthActionError | void> {
  try {
    await logout({ config })
    redirect('/login')
  } catch (error) {
    if (isRedirectError(error)) {
      throw error
    }

    return {
      error: messageFromError(error, 'Unable to log out. Please try again.'),
    }
  }
}

export async function createOnboardingProfilesAction(
  formData: FormData,
): Promise<AuthActionError | void> {
  const user = await getSessionUser()
  if (!user) {
    redirect('/login')
  }

  const active = await getActiveHousehold(user)
  if (!active) {
    redirect('/register')
  }

  const formHousehold = String(formData.get('household') ?? '')
  if (formHousehold && formHousehold !== active.household.id) {
    return { error: 'Household mismatch. Refresh and try again.' }
  }

  const names = formData.getAll('name').map((value) => String(value ?? '').trim())
  const colors = formData.getAll('color').map((value) => String(value ?? '').trim())
  const emojis = formData.getAll('emoji').map((value) => String(value ?? '').trim())

  const rows = names
    .map((name, index) => ({
      name,
      color: colors[index] ?? '',
      emoji: emojis[index] ?? '',
    }))
    .filter((row) => row.name.length > 0)

  if (rows.length === 0) {
    return { error: 'Add at least one profile name to continue.' }
  }

  const payload = await getPayload({ config })
  for (const [index, row] of rows.entries()) {
    const color = COLOR_OPTIONS.includes(row.color as (typeof COLOR_OPTIONS)[number])
      ? row.color
      : COLOR_OPTIONS[0]

    await payload.create({
      collection: 'profiles',
      data: {
        household: active.household.id,
        name: row.name,
        color,
        emoji: row.emoji || undefined,
        user: index === 0 ? user.id : undefined,
      },
      user,
      overrideAccess: false,
    })
  }

  redirect('/')
}

export async function skipProfilesAction(): Promise<void> {
  const user = await getSessionUser()
  if (!user) {
    redirect('/login')
  }

  const active = await getActiveHousehold(user)
  if (!active) {
    redirect('/register')
  }

  redirect('/')
}

export async function createProfileAction(
  formData: FormData,
): Promise<MembersActionResult | void> {
  const user = await getSessionUser()
  if (!user) {
    redirect('/login')
  }

  const active = await getActiveHousehold(user)
  if (!active) {
    redirect('/register')
  }

  const name = String(formData.get('name') ?? '').trim()
  if (!name) {
    return { error: 'Profile name is required.' }
  }

  const color = normalizeColor(String(formData.get('color') ?? ''))
  const emoji = String(formData.get('emoji') ?? '').trim()

  try {
    const payload = await getPayload({ config })
    await payload.create({
      collection: 'profiles',
      data: {
        household: active.household.id,
        name,
        color,
        emoji: emoji || null,
      },
      user,
      overrideAccess: false,
    })
  } catch (error) {
    return { error: messageFromError(error, 'Unable to create profile.') }
  }

  revalidatePath('/')
  revalidatePath('/settings/members')
}

export async function updateProfileAction(
  formData: FormData,
): Promise<MembersActionResult | void> {
  const user = await getSessionUser()
  if (!user) {
    redirect('/login')
  }

  const active = await getActiveHousehold(user)
  if (!active) {
    redirect('/register')
  }

  const profileId = String(formData.get('profileId') ?? '').trim()
  const name = String(formData.get('name') ?? '').trim()
  if (!profileId || !name) {
    return { error: 'Profile id and name are required.' }
  }

  const color = normalizeColor(String(formData.get('color') ?? ''))
  const emoji = String(formData.get('emoji') ?? '').trim()
  const ntfyEnabled = formData.get('ntfyEnabled') === 'true'
  const ntfyServerUrl =
    String(formData.get('ntfyServerUrl') ?? '').trim() || 'https://ntfy.sh'
  const ntfyTopic = String(formData.get('ntfyTopic') ?? '').trim()
  const ntfyAccessToken = String(formData.get('ntfyAccessToken') ?? '').trim()

  if (ntfyEnabled && !ntfyTopic) {
    return { error: 'Topic is required when ntfy notifications are enabled.' }
  }

  const workSchedule: {
    day: '0' | '1' | '2' | '3' | '4' | '5' | '6'
    startTime: string
    endTime: string
  }[] = []
  for (let day = 0; day <= 6; day++) {
    if (formData.get(`workDay-${day}`) !== 'true') continue
    const startTime = String(formData.get(`workStart-${day}`) ?? '').trim()
    const endTime = String(formData.get(`workEnd-${day}`) ?? '').trim()
    const startHm = parseTimeHm(startTime)
    const endHm = parseTimeHm(endTime)
    if (!startHm || !endHm) {
      return { error: `Invalid work times for day ${day}. Use HH:mm.` }
    }
    if (endHm.hours * 60 + endHm.minutes <= startHm.hours * 60 + startHm.minutes) {
      return { error: 'Work end time must be after start time.' }
    }
    const pad = (n: number) => String(n).padStart(2, '0')
    workSchedule.push({
      day: String(day) as '0' | '1' | '2' | '3' | '4' | '5' | '6',
      startTime: `${pad(startHm.hours)}:${pad(startHm.minutes)}`,
      endTime: `${pad(endHm.hours)}:${pad(endHm.minutes)}`,
    })
  }

  try {
    const payload = await getPayload({ config })
    await payload.update({
      collection: 'profiles',
      id: profileId,
      data: {
        name,
        color,
        emoji: emoji || null,
        ntfy: {
          enabled: ntfyEnabled,
          serverUrl: ntfyServerUrl,
          topic: ntfyTopic || null,
          accessToken: ntfyAccessToken || null,
        },
        workSchedule,
      },
      user,
      overrideAccess: false,
    })
  } catch (error) {
    return { error: messageFromError(error, 'Unable to update profile.') }
  }

  revalidatePath('/')
  revalidatePath('/settings/members')
}

export async function deleteProfileAction(
  formData: FormData,
): Promise<MembersActionResult | void> {
  const user = await getSessionUser()
  if (!user) {
    redirect('/login')
  }

  const active = await getActiveHousehold(user)
  if (!active) {
    redirect('/register')
  }

  const profileId = String(formData.get('profileId') ?? '').trim()
  if (!profileId) {
    return { error: 'Profile id is required.' }
  }

  try {
    const payload = await getPayload({ config })
    await payload.delete({
      collection: 'profiles',
      id: profileId,
      user,
      overrideAccess: false,
    })
  } catch (error) {
    return { error: messageFromError(error, 'Unable to delete profile.') }
  }

  revalidatePath('/')
  revalidatePath('/settings/members')
}

export async function createInviteAction(): Promise<CreateInviteActionResult> {
  const user = await getSessionUser()
  if (!user) {
    redirect('/login')
  }

  const active = await getActiveHousehold(user)
  if (!active) {
    redirect('/register')
  }

  if (active.role !== 'owner') {
    return { error: 'Only owners can invite members.' }
  }

  const token = randomBytes(16).toString('hex')

  try {
    const payload = await getPayload({ config })
    await payload.create({
      collection: 'memberships',
      data: {
        household: active.household.id,
        role: 'member',
        inviteStatus: 'pending',
        inviteToken: token,
      },
      user,
      overrideAccess: false,
    })
  } catch (error) {
    return { error: messageFromError(error, 'Unable to create invite link.') }
  }

  return { path: `/invite/${token}`, token }
}

export async function acceptInviteAction(
  token: string,
): Promise<AcceptInviteActionResult | void> {
  const inviteToken = token.trim()
  if (!inviteToken) {
    return { error: 'Invite link is invalid.' }
  }

  const user = await getSessionUser()
  if (!user) {
    redirect('/login')
  }

  try {
    const payload = await getPayload({ config })
    const { docs } = await payload.find({
      collection: 'memberships',
      where: {
        inviteToken: { equals: inviteToken },
      },
      limit: 1,
      depth: 0,
      user,
      overrideAccess: true,
    })

    const membership = docs[0]
    if (!membership) {
      return { error: 'This invite link is invalid or expired.' }
    }

    const membershipUserId =
      typeof membership.user === 'object'
        ? (membership.user?.id ?? null)
        : (membership.user ?? null)

    if (membership.inviteStatus === 'accepted') {
      if (membershipUserId === user.id) {
        redirect('/')
      }

      return { error: 'This invite has already been accepted by another account.' }
    }

    await payload.update({
      collection: 'memberships',
      id: membership.id,
      data: {
        user: user.id,
        inviteStatus: 'accepted',
      },
      user,
      overrideAccess: true,
    })

    redirect('/')
  } catch (error) {
    if (isRedirectError(error)) {
      throw error
    }

    return { error: messageFromError(error, 'Unable to accept invite right now.') }
  }
}

export async function revokeInviteAction(
  membershipId: string,
): Promise<MembersActionResult | void> {
  const user = await getSessionUser()
  if (!user) {
    redirect('/login')
  }

  const active = await getActiveHousehold(user)
  if (!active) {
    redirect('/register')
  }

  const id = membershipId.trim()
  if (!id) {
    return { error: 'Member not found.' }
  }

  try {
    const payload = await getPayload({ config })
    const membership = await payload.findByID({
      collection: 'memberships',
      id,
      depth: 0,
      user,
      overrideAccess: false,
    })

    const guardError = validateRevokeInvite({
      actorRole: active.role,
      targetMembership: membership,
      activeHouseholdId: active.household.id,
    })
    if (guardError) {
      return { error: guardError }
    }

    await payload.delete({
      collection: 'memberships',
      id,
      user,
      overrideAccess: false,
    })
  } catch (error) {
    return { error: messageFromError(error, 'Unable to revoke invite.') }
  }

  revalidatePath('/')
  revalidatePath('/settings/members')
}

export async function removeMemberAction(
  membershipId: string,
): Promise<MembersActionResult | void> {
  const user = await getSessionUser()
  if (!user) {
    redirect('/login')
  }

  const active = await getActiveHousehold(user)
  if (!active) {
    redirect('/register')
  }

  const id = membershipId.trim()
  if (!id) {
    return { error: 'Member not found.' }
  }

  try {
    const payload = await getPayload({ config })
    const membership = await payload.findByID({
      collection: 'memberships',
      id,
      depth: 0,
      user,
      overrideAccess: false,
    })

    const ownersResult = await payload.find({
      collection: 'memberships',
      where: {
        and: [
          { household: { equals: active.household.id } },
          { inviteStatus: { equals: 'accepted' } },
          { role: { equals: 'owner' } },
        ],
      },
      depth: 0,
      limit: 1,
      user,
      overrideAccess: false,
    })

    const guardError = validateRemoveMembership({
      actorRole: active.role,
      targetMembership: membership,
      activeHouseholdId: active.household.id,
      ownerCount: ownersResult.totalDocs,
    })
    if (guardError) {
      return { error: guardError }
    }

    await payload.delete({
      collection: 'memberships',
      id,
      user,
      overrideAccess: false,
    })
  } catch (error) {
    return { error: messageFromError(error, 'Unable to remove member.') }
  }

  revalidatePath('/')
  revalidatePath('/settings/members')
}
