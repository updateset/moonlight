import React from 'react'

import { AuthForm } from '@/components/frontend/AuthForm'
import { DisplayShell } from '@/components/frontend/DisplayShell'
import { getActiveHousehold, getSessionUser } from '@/lib/auth/session'

export default async function RegisterPage() {
  const sessionUser = await getSessionUser()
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
        />
      </div>
    </DisplayShell>
  )
}
