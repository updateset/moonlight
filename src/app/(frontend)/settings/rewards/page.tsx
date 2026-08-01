import React from 'react'

import Link from 'next/link'
import config from '@payload-config'
import { getPayload } from 'payload'
import { redirect } from 'next/navigation'

import { RewardsCatalogSettings } from '@/components/frontend/RewardsCatalogSettings'
import { DisplayShell } from '@/components/frontend/DisplayShell'
import { requireOnboarded } from '@/lib/auth/session'
import { mapRewardToDTO } from '@/lib/rewards/rewardWrite'

export default async function RewardsSettingsPage() {
  const { user, household, role } = await requireOnboarded()

  if (role !== 'owner') {
    redirect('/')
  }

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

  const { docs: rewardDocs } = await payload.find({
    collection: 'rewards',
    where: {
      household: { equals: household.id },
    },
    depth: 0,
    limit: 200,
    sort: 'name',
    user,
    overrideAccess: false,
  })

  const profileRows = profiles.map((profile) => ({
    id: String(profile.id),
    name: profile.name,
    color: profile.color ?? null,
    emoji: profile.emoji ?? null,
    starBalance: profile.starBalance ?? 0,
  }))

  const displayProfiles = profileRows.map(({ id, name, color, emoji }) => ({
    id,
    name,
    color,
    emoji,
  }))

  const rewards = rewardDocs.map(mapRewardToDTO)

  return (
    <DisplayShell householdName={household.name} profiles={displayProfiles} isOwner>
      <div className="auth-stage">
        <p className="auth-card__alternate">
          <Link href="/">Back to calendar</Link>
        </p>
        <RewardsCatalogSettings profiles={profileRows} rewards={rewards} />
      </div>
    </DisplayShell>
  )
}
