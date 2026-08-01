import React from 'react'

import Link from 'next/link'
import config from '@payload-config'
import { getPayload } from 'payload'

import { DisplayShell } from '@/components/frontend/DisplayShell'
import { EmptyCalendarStage } from '@/components/frontend/EmptyCalendarStage'
import { requireOnboarded } from '@/lib/auth/session'

export default async function HomePage() {
  const { user, household } = await requireOnboarded()
  const payload = await getPayload({ config })
  const { docs: profiles } = await payload.find({
    collection: 'profiles',
    where: {
      household: { equals: household.id },
    },
    depth: 0,
    limit: 50,
    sort: 'name',
    user,
    overrideAccess: false,
  })

  return (
    <DisplayShell
      householdName={household.name}
      profiles={profiles.map((profile) => ({
        id: String(profile.id),
        name: profile.name,
        color: profile.color ?? null,
        emoji: profile.emoji ?? null,
      }))}
    >
      <EmptyCalendarStage />
      <p className="auth-card__alternate">
        <Link href="/settings/members">Family members</Link>
      </p>
    </DisplayShell>
  )
}
