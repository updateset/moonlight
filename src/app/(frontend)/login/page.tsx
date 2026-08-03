import React from 'react'

import { AuthForm } from '@/components/frontend/AuthForm'
import { DisplayShell } from '@/components/frontend/DisplayShell'

type LoginPageProps = {
  searchParams?: Promise<{
    next?: string
  }>
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const nextPath = (await searchParams)?.next ?? null

  return (
    <DisplayShell householdName="Moonlight" profiles={[]}>
      <div className="auth-stage">
        <AuthForm mode="login" nextPath={nextPath} />
      </div>
    </DisplayShell>
  )
}
