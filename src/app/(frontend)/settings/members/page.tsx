import React from 'react'

import Link from 'next/link'
import config from '@payload-config'
import { getPayload } from 'payload'

import { MembersSettings } from '@/components/frontend/MembersSettings'
import { DisplayShell } from '@/components/frontend/DisplayShell'
import { requireOnboarded } from '@/lib/auth/session'

type MembershipRow = {
  id: string
  role: 'owner' | 'member'
  inviteStatus: 'pending' | 'accepted'
  email: string | null
}

type GoogleConnection = {
  id: string
  active: boolean
  lastSyncedAt: string | null
  lastSyncError: string | null
}

type MembersSettingsPageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>
}

export default async function MembersSettingsPage({ searchParams }: MembersSettingsPageProps) {
  const { user, household, role } = await requireOnboarded()
  const payload = await getPayload({ config })
  const params = (await searchParams) ?? {}
  const gcalRaw = params.gcal
  const gcalStatus = typeof gcalRaw === 'string' ? gcalRaw : null

  const { docs: profiles } = await payload.find({
    collection: 'profiles',
    where: {
      household: { equals: household.id },
    },
    depth: 0,
    limit: 100,
    sort: 'name',
    user,
    overrideAccess: false,
  })
  const { docs: memberships } = await payload.find({
    collection: 'memberships',
    where: {
      household: { equals: household.id },
    },
    depth: 1,
    limit: 100,
    sort: '-createdAt',
    user,
    overrideAccess: false,
  })
  const { docs: syncedCalendars } = await payload.find({
    collection: 'synced-calendars',
    where: {
      and: [
        { household: { equals: household.id } },
        { provider: { equals: 'google' } },
        { active: { equals: true } },
      ],
    },
    depth: 0,
    limit: 100,
    user,
    overrideAccess: false,
  })

  const profileRows = profiles.map((profile) => ({
    id: String(profile.id),
    name: profile.name,
    color: profile.color ?? null,
    emoji: profile.emoji ?? null,
    ntfy: {
      enabled: profile.ntfy?.enabled ?? false,
      serverUrl: profile.ntfy?.serverUrl?.trim() || 'https://ntfy.sh',
      topic: profile.ntfy?.topic?.trim() ?? '',
      accessToken: profile.ntfy?.accessToken?.trim() ?? '',
    },
    workSchedule: (profile.workSchedule ?? [])
      .filter((entry) => entry?.day && entry?.startTime && entry?.endTime)
      .map((entry) => ({
        day: String(entry.day),
        startTime: String(entry.startTime),
        endTime: String(entry.endTime),
      })),
  }))

  const membershipRows: MembershipRow[] = memberships.map((membership) => ({
    id: String(membership.id),
    role: membership.role,
    inviteStatus: membership.inviteStatus ?? 'accepted',
    email:
      typeof membership.user === 'object' && membership.user && 'email' in membership.user
        ? (membership.user.email as string)
        : null,
  }))

  const googleByProfileId: Record<string, GoogleConnection | undefined> = {}
  for (const calendar of syncedCalendars) {
    const profileId =
      typeof calendar.profile === 'string'
        ? calendar.profile
        : calendar.profile && typeof calendar.profile === 'object'
          ? calendar.profile.id
          : null
    if (!profileId) continue
    googleByProfileId[profileId] = {
      id: String(calendar.id),
      active: calendar.active !== false,
      lastSyncedAt: calendar.lastSyncedAt ?? null,
      lastSyncError: calendar.lastSyncError ?? null,
    }
  }

  return (
    <DisplayShell
      householdName={household.name}
      profiles={profileRows}
      isOwner={role === 'owner'}
    >
      <div className="auth-stage">
        <p className="auth-card__alternate">
          <Link href="/">Back to calendar</Link>
        </p>
        <MembersSettings
          role={role}
          profiles={profileRows}
          memberships={membershipRows}
          googleByProfileId={googleByProfileId}
          gcalStatus={gcalStatus}
        />
      </div>
    </DisplayShell>
  )
}
