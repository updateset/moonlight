'use client'

import { useActionState, useState } from 'react'

import { COLOR_OPTIONS } from '@/fields/color'
import {
  createOnboardingProfilesAction,
  skipProfilesAction,
} from '@/lib/auth/actions'

type OnboardProfilesFormState = {
  error: string | null
}

type ProfileRow = {
  id: number
  name: string
  color: (typeof COLOR_OPTIONS)[number]
  emoji: string
}

type OnboardProfilesFormProps = {
  householdId: string
  initialName: string
}

const INITIAL_STATE: OnboardProfilesFormState = { error: null }

function createRow(id: number, name: string): ProfileRow {
  return {
    id,
    name,
    color: COLOR_OPTIONS[id % COLOR_OPTIONS.length],
    emoji: '',
  }
}

export function OnboardProfilesForm({
  householdId,
  initialName,
}: OnboardProfilesFormProps) {
  const [rows, setRows] = useState<ProfileRow[]>([createRow(0, initialName)])

  const [state, formAction, isPending] = useActionState(
    async (_previousState: OnboardProfilesFormState, formData: FormData) => {
      const result = await createOnboardingProfilesAction(formData)
      return { error: result?.error ?? null }
    },
    INITIAL_STATE,
  )

  return (
    <section className="onboard-profiles-card">
      <div className="onboard-profiles-card__heading">
        <h2>Add your family profiles</h2>
        <p>Each profile gets a name, color, and optional emoji.</p>
      </div>

      <form action={formAction} className="onboard-profiles-form">
        <input type="hidden" name="household" value={householdId} />

        <div className="onboard-profiles-form__rows">
          {rows.map((row, index) => (
            <div className="onboard-profiles-row" key={row.id}>
              <div className="auth-form__field">
                <label htmlFor={`profile-name-${row.id}`}>Name</label>
                <input
                  id={`profile-name-${row.id}`}
                  name="name"
                  type="text"
                  autoComplete="off"
                  required={index === 0}
                  value={row.name}
                  onChange={(event) => {
                    const nextName = event.target.value
                    setRows((previousRows) =>
                      previousRows.map((previousRow) =>
                        previousRow.id === row.id
                          ? { ...previousRow, name: nextName }
                          : previousRow,
                      ),
                    )
                  }}
                />
              </div>

              <div className="auth-form__field">
                <label htmlFor={`profile-color-${row.id}`}>Color</label>
                <select
                  id={`profile-color-${row.id}`}
                  name="color"
                  value={row.color}
                  onChange={(event) => {
                    const nextColor = event.target.value as (typeof COLOR_OPTIONS)[number]
                    setRows((previousRows) =>
                      previousRows.map((previousRow) =>
                        previousRow.id === row.id
                          ? { ...previousRow, color: nextColor }
                          : previousRow,
                      ),
                    )
                  }}
                >
                  {COLOR_OPTIONS.map((colorValue) => (
                    <option key={colorValue} value={colorValue}>
                      {colorValue}
                    </option>
                  ))}
                </select>
              </div>

              <div className="auth-form__field">
                <label htmlFor={`profile-emoji-${row.id}`}>Emoji (optional)</label>
                <input
                  id={`profile-emoji-${row.id}`}
                  name="emoji"
                  type="text"
                  inputMode="text"
                  autoComplete="off"
                  value={row.emoji}
                  onChange={(event) => {
                    const nextEmoji = event.target.value
                    setRows((previousRows) =>
                      previousRows.map((previousRow) =>
                        previousRow.id === row.id
                          ? { ...previousRow, emoji: nextEmoji }
                          : previousRow,
                      ),
                    )
                  }}
                />
              </div>
            </div>
          ))}
        </div>

        <button
          className="onboard-profiles-form__add"
          type="button"
          onClick={() => {
            setRows((previousRows) => [
              ...previousRows,
              createRow(previousRows.length, ''),
            ])
          }}
        >
          Add another row
        </button>

        {state.error ? <p className="auth-form__error">{state.error}</p> : null}

        <div className="onboard-profiles-form__actions">
          <button className="auth-form__submit" type="submit" disabled={isPending}>
            Continue
          </button>
          <button
            className="onboard-profiles-form__skip"
            type="submit"
            formAction={skipProfilesAction}
            formNoValidate
            disabled={isPending}
          >
            Skip
          </button>
        </div>
      </form>
    </section>
  )
}
