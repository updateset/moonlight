import React from 'react'

import config from '@payload-config'
import { getPayload } from 'payload'

import { MembersSettings } from '@/components/frontend/MembersSettings'
import { DisplayShell } from '@/components/frontend/DisplayShell'
import { requireOnboarded } from '@/lib/auth/session'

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
      <div className="auth-stage">
        <MembersSettings
          role={role}
          profiles={profiles.map((profile) => ({
            id: String(profile.id),
            name: profile.name,
            color: profile.color ?? null,
            emoji: profile.emoji ?? null,
          }))}
        />
      </div>
    </DisplayShell>
  )
}
