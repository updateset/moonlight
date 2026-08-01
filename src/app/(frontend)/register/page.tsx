import React from 'react'

import { AuthForm } from '@/components/frontend/AuthForm'
import { DisplayShell } from '@/components/frontend/DisplayShell'
import { getActiveHousehold, getSessionUser } from '@/lib/auth/session'

type RegisterPageProps = {
  searchParams?: Promise<{
    next?: string
  }>
}

export default async function RegisterPage({ searchParams }: RegisterPageProps) {
  const sessionUser = await getSessionUser()
  const nextPath = (await searchParams)?.next ?? null
  const householdOnly = sessionUser
    ? !(await getActiveHousehold(sessionUser))
    : false

  return (
    <DisplayShell householdName="Skylight" profiles={[]}>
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
