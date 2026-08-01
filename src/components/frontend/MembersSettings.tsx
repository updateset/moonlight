'use client'

import { useActionState, useMemo, useState } from 'react'

import { COLOR_OPTIONS } from '@/fields/color'
import {
  createInviteAction,
  createProfileAction,
  deleteProfileAction,
  updateProfileAction,
} from '@/lib/auth/actions'

type Profile = {
  id: string
  name: string
  color: string | null
  emoji: string | null
}

type MembersSettingsProps = {
  role: 'owner' | 'member'
  profiles: Profile[]
}

type MembersFormState = {
  error: string | null
}

type InviteFormState = {
  error: string | null
  path: string | null
  token: string | null
}

const INITIAL_MEMBERS_STATE: MembersFormState = { error: null }
const INITIAL_INVITE_STATE: InviteFormState = { error: null, path: null, token: null }

export function MembersSettings({ role, profiles }: MembersSettingsProps) {
  const [copied, setCopied] = useState(false)

  const [createState, createAction, createPending] = useActionState(
    async (_previousState: MembersFormState, formData: FormData) => {
      const result = await createProfileAction(formData)
      return { error: result?.error ?? null }
    },
    INITIAL_MEMBERS_STATE,
  )

  const [inviteState, inviteAction, invitePending] = useActionState(
    async (_previousState: InviteFormState) => {
      const result = await createInviteAction()
      if ('error' in result) {
        return { error: result.error, path: null, token: null }
      }
      return { error: null, path: result.path, token: result.token }
    },
    INITIAL_INVITE_STATE,
  )

  const inviteUrl = useMemo(() => {
    if (!inviteState.path || typeof window === 'undefined') {
      return ''
    }
    return `${window.location.origin}${inviteState.path}`
  }, [inviteState.path])

  return (
    <section className="members-settings-card">
      <div className="members-settings-card__heading">
        <h2>Family members</h2>
        <p>Create and manage profiles for your household.</p>
      </div>

      <form action={createAction} className="members-settings-form">
        <h3>Add profile</h3>
        <div className="members-settings-grid">
          <div className="auth-form__field">
            <label htmlFor="new-profile-name">Name</label>
            <input id="new-profile-name" name="name" type="text" required />
          </div>
          <div className="auth-form__field">
            <label htmlFor="new-profile-color">Color</label>
            <select id="new-profile-color" name="color" defaultValue={COLOR_OPTIONS[0]}>
              {COLOR_OPTIONS.map((colorValue) => (
                <option key={colorValue} value={colorValue}>
                  {colorValue}
                </option>
              ))}
            </select>
          </div>
          <div className="auth-form__field">
            <label htmlFor="new-profile-emoji">Emoji (optional)</label>
            <input id="new-profile-emoji" name="emoji" type="text" />
          </div>
        </div>
        {createState.error ? <p className="auth-form__error">{createState.error}</p> : null}
        <button className="auth-form__submit" type="submit" disabled={createPending}>
          Add profile
        </button>
      </form>

      <div className="members-settings-list">
        <h3>Existing profiles</h3>
        {profiles.length === 0 ? (
          <p className="members-settings-list__empty">No profiles yet.</p>
        ) : (
          <ul>
            {profiles.map((profile) => (
              <ProfileRow key={profile.id} profile={profile} />
            ))}
          </ul>
        )}
      </div>

      {role === 'owner' ? (
        <form action={inviteAction} className="members-settings-invite">
          <h3>Invite someone</h3>
          <p>Create a pending invite link for a new household member.</p>
          <button className="auth-form__submit" type="submit" disabled={invitePending}>
            Create invite link
          </button>
          {inviteState.error ? <p className="auth-form__error">{inviteState.error}</p> : null}
          {inviteUrl ? (
            <div className="members-settings-invite__result">
              <label htmlFor="invite-url">Invite URL</label>
              <input id="invite-url" type="text" value={inviteUrl} readOnly />
              <button
                type="button"
                className="members-settings-invite__copy"
                onClick={async () => {
                  await navigator.clipboard.writeText(inviteUrl)
                  setCopied(true)
                  setTimeout(() => setCopied(false), 2000)
                }}
              >
                Copy link
              </button>
              {copied ? <p className="members-settings-invite__copied">Copied.</p> : null}
            </div>
          ) : null}
        </form>
      ) : null}
    </section>
  )
}

function ProfileRow({ profile }: { profile: Profile }) {
  const [updateState, updateAction, updatePending] = useActionState(
    async (_previousState: MembersFormState, formData: FormData) => {
      const result = await updateProfileAction(formData)
      return { error: result?.error ?? null }
    },
    INITIAL_MEMBERS_STATE,
  )

  const [deleteState, deleteAction, deletePending] = useActionState(
    async (_previousState: MembersFormState, formData: FormData) => {
      const result = await deleteProfileAction(formData)
      return { error: result?.error ?? null }
    },
    INITIAL_MEMBERS_STATE,
  )

  return (
    <li className="members-settings-list__item">
      <form action={updateAction} className="members-settings-list__form">
        <input type="hidden" name="profileId" value={profile.id} />
        <div className="members-settings-grid">
          <div className="auth-form__field">
            <label htmlFor={`profile-name-${profile.id}`}>Name</label>
            <input
              id={`profile-name-${profile.id}`}
              name="name"
              type="text"
              defaultValue={profile.name}
              required
            />
          </div>
          <div className="auth-form__field">
            <label htmlFor={`profile-color-${profile.id}`}>Color</label>
            <select
              id={`profile-color-${profile.id}`}
              name="color"
              defaultValue={profile.color ?? COLOR_OPTIONS[0]}
            >
              {COLOR_OPTIONS.map((colorValue) => (
                <option key={colorValue} value={colorValue}>
                  {colorValue}
                </option>
              ))}
            </select>
          </div>
          <div className="auth-form__field">
            <label htmlFor={`profile-emoji-${profile.id}`}>Emoji (optional)</label>
            <input
              id={`profile-emoji-${profile.id}`}
              name="emoji"
              type="text"
              defaultValue={profile.emoji ?? ''}
            />
          </div>
        </div>
        {updateState.error ? <p className="auth-form__error">{updateState.error}</p> : null}
        <div className="members-settings-list__actions">
          <button className="auth-form__submit" type="submit" disabled={updatePending}>
            Save
          </button>
        </div>
      </form>
      <form action={deleteAction} className="members-settings-list__delete-form">
        <input type="hidden" name="profileId" value={profile.id} />
        <button
          className="members-settings-list__delete"
          type="submit"
          formNoValidate
          disabled={deletePending}
          aria-label={`Delete profile ${profile.name}`}
        >
          Delete
        </button>
        {deleteState.error ? <p className="auth-form__error">{deleteState.error}</p> : null}
      </form>
    </li>
  )
}
