'use client'

import { useActionState } from 'react'

import { acceptInviteAction } from '@/lib/auth/actions'

type InviteAcceptProps = {
  token: string
}

type InviteAcceptState = {
  error: string | null
}

const INITIAL_STATE: InviteAcceptState = { error: null }

export function InviteAccept({ token }: InviteAcceptProps) {
  const [state, formAction, isPending] = useActionState(
    async (_previousState: InviteAcceptState) => {
      const result = await acceptInviteAction(token)
      return { error: result?.error ?? null }
    },
    INITIAL_STATE,
  )

  return (
    <section className="auth-card invite-accept">
      <div className="auth-card__heading">
        <h2>Join household</h2>
      </div>
      <p className="invite-accept__copy">
        Accept this invitation to join the shared Moonlight calendar.
      </p>
      <form action={formAction} className="auth-form">
        {state.error ? <p className="auth-form__error">{state.error}</p> : null}
        <button className="auth-form__submit" type="submit" disabled={isPending}>
          {isPending ? 'Accepting...' : 'Accept invite'}
        </button>
      </form>
    </section>
  )
}
