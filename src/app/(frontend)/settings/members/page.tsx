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

export default async function MembersSettingsPage() {
  const { user, household, role } = await requireOnboarded()
  const payload = await getPayload({ config })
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

  const profileRows = profiles.map((profile) => ({
    id: String(profile.id),
    name: profile.name,
    color: profile.color ?? null,
    emoji: profile.emoji ?? null,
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
        <MembersSettings role={role} profiles={profileRows} memberships={membershipRows} />
      </div>
    </DisplayShell>
  )
}
