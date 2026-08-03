import Link from 'next/link'
import React from 'react'

import { DisplayShell } from '@/components/frontend/DisplayShell'
import { InviteAccept } from '@/components/frontend/InviteAccept'
import { getSessionUser } from '@/lib/auth/session'

type InvitePageProps = {
  params: Promise<{
    token: string
  }>
}

export default async function InvitePage({ params }: InvitePageProps) {
  const { token } = await params
  const sessionUser = await getSessionUser()
  const nextPath = `/invite/${token}`
  const nextQuery = `?${new URLSearchParams({ next: nextPath }).toString()}`

  return (
    <DisplayShell householdName="Moonlight" profiles={[]}>
      <div className="auth-stage">
        {sessionUser ? (
          <InviteAccept token={token} />
        ) : (
          <section className="auth-card invite-logged-out">
            <div className="auth-card__heading">
              <h2>Sign in to accept invite</h2>
            </div>
            <p>
              This invite link is ready. Log in or create an account to join this household
              calendar.
            </p>
            <div className="invite-logged-out__actions">
              <Link className="auth-form__submit invite-logged-out__button" href={`/login${nextQuery}`}>
                Log in
              </Link>
              <Link className="invite-logged-out__link" href={`/register${nextQuery}`}>
                Create account
              </Link>
            </div>
          </section>
        )}
      </div>
    </DisplayShell>
  )
}
