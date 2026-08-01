import React from 'react'

import config from '@payload-config'
import { redirect } from 'next/navigation'
import { getPayload } from 'payload'

import { OnboardProfilesForm } from '@/components/frontend/OnboardProfilesForm'
import { DisplayShell } from '@/components/frontend/DisplayShell'
import { getActiveHousehold, requireUser } from '@/lib/auth/session'

function seedNameFromEmail(email?: string | null): string {
  const localPart = (email ?? '').split('@')[0]?.trim()
  if (!localPart) return ''

  return localPart
    .replace(/[._-]+/g, ' ')
    .trim()
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
}

export default async function OnboardingProfilesPage() {
  const user = await requireUser()
  const active = await getActiveHousehold(user)

  if (!active) {
    redirect('/register')
  }

  const payload = await getPayload({ config })
  const existingProfiles = await payload.find({
    collection: 'profiles',
    where: {
      household: { equals: active.household.id },
    },
    depth: 0,
    limit: 10,
    sort: 'name',
    user,
    overrideAccess: false,
  })

  return (
    <DisplayShell
      householdName={active.household.name}
      profiles={existingProfiles.docs.map((profile) => ({
        id: String(profile.id),
        name: profile.name,
        color: profile.color ?? null,
        emoji: profile.emoji ?? null,
      }))}
    >
      <div className="auth-stage">
        <OnboardProfilesForm
          householdId={String(active.household.id)}
          initialName={seedNameFromEmail(user.email)}
        />
      </div>
    </DisplayShell>
  )
}
