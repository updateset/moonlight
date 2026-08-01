'use client'

import Link from 'next/link'
import { useActionState } from 'react'

import { loginAction, registerAction } from '@/lib/auth/actions'

type AuthFormMode = 'login' | 'register'

type AuthFormState = {
  error: string | null
}

type AuthFormProps = {
  mode: AuthFormMode
  householdOnly?: boolean
  sessionEmail?: string | null
  nextPath?: string | null
}

const INITIAL_STATE: AuthFormState = { error: null }

export function AuthForm({
  mode,
  householdOnly = false,
  sessionEmail = null,
  nextPath = null,
}: AuthFormProps) {
  const showHouseholdOnly = mode === 'register' && householdOnly
  const safeNextPath =
    nextPath && nextPath.startsWith('/') && !nextPath.startsWith('//') ? nextPath : null
  const isInviteFlow = safeNextPath?.startsWith('/invite/') ?? false
  const showHouseholdField = mode === 'register' && !isInviteFlow
  const nextQuery =
    safeNextPath ? `?${new URLSearchParams({ next: safeNextPath }).toString()}` : ''

  const [state, formAction, isPending] = useActionState(
    async (_previousState: AuthFormState, formData: FormData) => {
      if (mode === 'login') {
        const result = await loginAction({
          email: String(formData.get('email') ?? ''),
          password: String(formData.get('password') ?? ''),
          next: String(formData.get('next') ?? ''),
        })

        return { error: result?.error ?? null }
      }

      const result = await registerAction({
        email: String(formData.get('email') ?? ''),
        password: String(formData.get('password') ?? ''),
        householdName: String(formData.get('householdName') ?? ''),
        next: String(formData.get('next') ?? ''),
      })

      return { error: result?.error ?? null }
    },
    INITIAL_STATE,
  )

  const heading =
    mode === 'login'
      ? 'Sign in'
      : showHouseholdOnly
        ? 'Create your household'
        : 'Create your account'

  return (
    <section className="auth-card">
      <div className="auth-card__heading">
        <h2>{heading}</h2>
      </div>

      <form action={formAction} className="auth-form">
        {safeNextPath ? <input type="hidden" name="next" value={safeNextPath} /> : null}
        {mode === 'login' || !showHouseholdOnly ? (
          <>
            <div className="auth-form__field">
              <label htmlFor="auth-email">Email</label>
              <input
                id="auth-email"
                name="email"
                type="email"
                autoComplete="email"
                required
              />
            </div>

            <div className="auth-form__field">
              <label htmlFor="auth-password">Password</label>
              <input
                id="auth-password"
                name="password"
                type="password"
                autoComplete={
                  mode === 'login' ? 'current-password' : 'new-password'
                }
                required
              />
            </div>
          </>
        ) : null}

        {showHouseholdOnly && sessionEmail ? <p>Signed in as {sessionEmail}</p> : null}

        {showHouseholdField ? (
          <div className="auth-form__field">
            <label htmlFor="auth-household">Household</label>
            <input
              id="auth-household"
              name="householdName"
              type="text"
              autoComplete="organization"
              required
            />
          </div>
        ) : null}

        {state.error ? <p className="auth-form__error">{state.error}</p> : null}

        <button className="auth-form__submit" type="submit" disabled={isPending}>
          {mode === 'login'
            ? 'Sign in'
            : showHouseholdOnly
              ? 'Continue'
              : 'Create account'}
        </button>
      </form>

      {!showHouseholdOnly ? (
        <p className="auth-card__alternate">
          {mode === 'login' ? (
            <>
              Need an account? <Link href={`/register${nextQuery}`}>Register</Link>
            </>
          ) : (
            <>
              Already have an account? <Link href={`/login${nextQuery}`}>Log in</Link>
            </>
          )}
        </p>
      ) : null}
    </section>
  )
}
