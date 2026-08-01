'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'

import { loginAction, registerAction } from '@/lib/auth/actions'

type AuthFormProps = {
  mode: 'login' | 'register'
}

export function AuthForm({ mode }: AuthFormProps) {
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const isRegister = mode === 'register'

  const title = isRegister ? 'Create your household' : 'Welcome back'
  const submitLabel = isRegister ? 'Create account' : 'Sign in'
  const alternateHref = isRegister ? '/login' : '/register'
  const alternateLabel = isRegister
    ? 'Already have an account? Sign in'
    : 'Need an account? Register'

  return (
    <div className="auth-card">
      <div className="auth-card__heading">
        <h2>{title}</h2>
      </div>

      <form
        className="auth-form"
        onSubmit={(event) => {
          event.preventDefault()
          const formData = new FormData(event.currentTarget)
          const email = String(formData.get('email') ?? '')
          const password = String(formData.get('password') ?? '')
          const householdName = String(formData.get('householdName') ?? '')

          startTransition(async () => {
            setError(null)

            const result = isRegister
              ? await registerAction({ email, password, householdName })
              : await loginAction({ email, password })

            if (result?.error) {
              setError(result.error)
            }
          })
        }}
      >
        <div className="auth-form__field">
          <label htmlFor="email">Email</label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            disabled={isPending}
          />
        </div>

        <div className="auth-form__field">
          <label htmlFor="password">Password</label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete={isRegister ? 'new-password' : 'current-password'}
            required
            disabled={isPending}
          />
        </div>

        {isRegister ? (
          <div className="auth-form__field">
            <label htmlFor="householdName">Household</label>
            <input
              id="householdName"
              name="householdName"
              type="text"
              autoComplete="organization"
              required
              disabled={isPending}
            />
          </div>
        ) : null}

        {error ? (
          <p className="auth-form__error" role="alert">
            {error}
          </p>
        ) : null}

        <button type="submit" className="auth-form__submit" disabled={isPending}>
          {isPending ? 'Please wait...' : submitLabel}
        </button>
      </form>

      <p className="auth-card__alternate">
        <Link href={alternateHref}>{alternateLabel}</Link>
      </p>
    </div>
  )
}
