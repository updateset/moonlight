import React from 'react'
import { redirect } from 'next/navigation'

import { AuthForm } from '@/components/frontend/AuthForm'
import { DisplayShell } from '@/components/frontend/DisplayShell'
import { getActiveHousehold, getSessionUser } from '@/lib/auth/session'

type RegisterPageProps = {
  searchParams?: Promise<{
    next?: string
  }>
}

function safeNextPath(raw: string | undefined): string | null {
  if (!raw) return null
  const trimmed = raw.trim()
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return null
  return trimmed
}

export default async function RegisterPage({ searchParams }: RegisterPageProps) {
  const sessionUser = await getSessionUser()
  const nextPath = safeNextPath((await searchParams)?.next)

  // A signed-in user following an invite link joins by accepting the invite,
  // not by creating a household, so send them straight there.
  if (sessionUser && nextPath?.startsWith('/invite/')) {
    redirect(nextPath)
  }

  const householdOnly = sessionUser
    ? !(await getActiveHousehold(sessionUser))
    : false

  return (
    <DisplayShell householdName="Moonlight" profiles={[]}>
      <div className="auth-stage">
        <AuthForm
          mode="register"
          householdOnly={householdOnly}
          sessionEmail={householdOnly ? sessionUser?.email ?? null : null}
          nextPath={nextPath}
        />
      </div>
    </DisplayShell>
  )
}
