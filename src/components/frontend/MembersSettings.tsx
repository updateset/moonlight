'use client'

import { useActionState, useEffect, useMemo, useRef, useState } from 'react'

import {
  ColorSwatchPicker,
  resolveColorOption,
} from '@/components/frontend/ColorSwatchPicker'
import { COLOR_OPTIONS } from '@/fields/color'
import {
  createInviteAction,
  createProfileAction,
  deleteProfileAction,
  removeMemberAction,
  revokeInviteAction,
  updateProfileAction,
} from '@/lib/auth/actions'
import {
  disconnectGoogleCalendarAction,
  syncGoogleCalendarNowAction,
} from '@/lib/google-calendar/actions'
import { googleCalendarConnectPath } from '@/lib/google-calendar/paths'

type ProfileNtfy = {
  enabled: boolean
  serverUrl: string
  topic: string
  accessToken: string
}

type WorkScheduleEntry = {
  day: string
  startTime: string
  endTime: string
}

type Profile = {
  id: string
  name: string
  color: string | null
  emoji: string | null
  ntfy: ProfileNtfy
  workSchedule: WorkScheduleEntry[]
}

type GoogleConnection = {
  id: string
  active: boolean
  lastSyncedAt: string | null
  lastSyncError: string | null
}

type MembersSettingsProps = {
  role: 'owner' | 'member'
  profiles: Profile[]
  memberships: MembershipRow[]
  googleByProfileId: Record<string, GoogleConnection | undefined>
  gcalStatus?: string | null
}

type MembershipRow = {
  id: string
  role: 'owner' | 'member'
  inviteStatus: 'pending' | 'accepted'
  email: string | null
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

const WORK_DAY_LABELS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const

type WorkDayState = {
  enabled: boolean
  startTime: string
  endTime: string
}

function buildWorkDayState(workSchedule: WorkScheduleEntry[]): WorkDayState[] {
  const byDay = new Map(workSchedule.map((entry) => [entry.day, entry]))
  return Array.from({ length: 7 }, (_, day) => {
    const entry = byDay.get(String(day))
    return {
      enabled: Boolean(entry),
      startTime: entry?.startTime ?? '09:00',
      endTime: entry?.endTime ?? '17:00',
    }
  })
}

function gcalStatusMessage(status: string | null | undefined): { tone: 'ok' | 'error'; text: string } | null {
  if (!status) return null
  switch (status) {
    case 'connected':
      return { tone: 'ok', text: 'Google Calendar connected and synced.' }
    case 'sync_pending':
      return {
        tone: 'error',
        text: 'Google connected, but the first sync failed. Use Sync now to retry.',
      }
    case 'denied':
      return { tone: 'error', text: 'Google authorization was denied.' }
    case 'config':
      return { tone: 'error', text: 'Google Calendar is not configured on this server.' }
    case 'missing_profile':
    case 'profile_not_found':
      return { tone: 'error', text: 'That profile could not be found.' }
    case 'forbidden':
      return { tone: 'error', text: 'You do not have access to that profile.' }
    case 'state':
    case 'invalid':
    case 'token':
    case 'save':
      return { tone: 'error', text: 'Google Calendar connection failed. Try again.' }
    default:
      return null
  }
}

export function MembersSettings({
  role,
  profiles,
  memberships,
  googleByProfileId,
  gcalStatus,
}: MembersSettingsProps) {
  const [copied, setCopied] = useState(false)
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(null)
  const [newColor, setNewColor] = useState<(typeof COLOR_OPTIONS)[number]>(COLOR_OPTIONS[0])
  const gcalBanner = gcalStatusMessage(gcalStatus)
  const selectedProfile = profiles.find((profile) => profile.id === selectedProfileId) ?? null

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
  const [revokeState, revokeAction, revokePending] = useActionState(
    async (_previousState: MembersFormState, formData: FormData) => {
      const membershipId = String(formData.get('membershipId') ?? '')
      const result = await revokeInviteAction(membershipId)
      return { error: result?.error ?? null }
    },
    INITIAL_MEMBERS_STATE,
  )
  const [removeState, removeAction, removePending] = useActionState(
    async (_previousState: MembersFormState, formData: FormData) => {
      const membershipId = String(formData.get('membershipId') ?? '')
      const result = await removeMemberAction(membershipId)
      return { error: result?.error ?? null }
    },
    INITIAL_MEMBERS_STATE,
  )

  const inviteUrl = useMemo(() => {
    if (!inviteState.path || typeof window === 'undefined') {
      return ''
    }
    return `${window.location.origin}${inviteState.path}`
  }, [inviteState.path])

  const acceptedMemberships = memberships.filter((membership) => membership.inviteStatus === 'accepted')
  const pendingMemberships = memberships.filter((membership) => membership.inviteStatus === 'pending')

  return (
    <section className="members-settings-card">
      <div className="members-settings-card__heading">
        <h2>Family & invites</h2>
        <p>Profiles are calendar faces for your household, not login accounts.</p>
      </div>

      {gcalBanner ? (
        <p
          className={
            gcalBanner.tone === 'ok' ? 'members-settings-banner members-settings-banner--ok' : 'members-settings-banner'
          }
          role="status"
        >
          {gcalBanner.text}
        </p>
      ) : null}

      <form action={createAction} className="members-settings-form">
        <h3>Add profile</h3>
        <div className="members-settings-grid">
          <div className="auth-form__field">
            <label htmlFor="new-profile-name">Name</label>
            <input id="new-profile-name" name="name" type="text" required />
          </div>
          <ColorSwatchPicker
            id="new-profile-color"
            value={newColor}
            onChange={setNewColor}
          />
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
            {profiles.map((profile) => {
              const google = googleByProfileId[profile.id]
              const color = resolveColorOption(profile.color)
              return (
                <li key={profile.id}>
                  <button
                    type="button"
                    className="members-settings-list__member"
                    onClick={() => setSelectedProfileId(profile.id)}
                  >
                    <span
                      className="members-settings-list__member-swatch"
                      style={{ backgroundColor: color }}
                      aria-hidden="true"
                    >
                      {profile.emoji ?? ''}
                    </span>
                    <span className="members-settings-list__member-copy">
                      <span className="members-settings-list__member-name">{profile.name}</span>
                      <span className="members-settings-list__member-meta">
                        {google?.active ? 'Google connected' : 'No Google'}
                        {' · '}
                        {profile.ntfy.enabled ? 'Notifications on' : 'Notifications off'}
                        {profile.workSchedule.length > 0 ? ' · Work set' : ''}
                      </span>
                    </span>
                    <span className="members-settings-list__member-chevron" aria-hidden="true">
                      ›
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      {selectedProfile ? (
        <ProfileSettingsSheet
          profile={selectedProfile}
          google={googleByProfileId[selectedProfile.id]}
          onClose={() => setSelectedProfileId(null)}
        />
      ) : null}

      <section className="members-settings-access">
        <h3>Shared access</h3>

        <div className="members-settings-access__block">
          <h4>Accepted</h4>
          {acceptedMemberships.length === 0 ? (
            <p className="members-settings-list__empty">No accepted members yet.</p>
          ) : (
            <ul className="members-settings-access__list">
              {acceptedMemberships.map((membership) => (
                <li key={membership.id} className="members-settings-access__item">
                  <div className="members-settings-access__identity">
                    <span>{membership.email ?? 'Unknown user'}</span>
                    <span className="members-settings-access__badge">{membership.role}</span>
                  </div>
                  {role === 'owner' && membership.role === 'member' ? (
                    <form action={removeAction}>
                      <input type="hidden" name="membershipId" value={membership.id} />
                      <button
                        type="submit"
                        className="members-settings-list__delete"
                        disabled={removePending}
                      >
                        Remove
                      </button>
                    </form>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
          {removeState.error ? <p className="auth-form__error">{removeState.error}</p> : null}
        </div>

        <div className="members-settings-access__block">
          <h4>Pending</h4>
          {pendingMemberships.length === 0 ? (
            <p className="members-settings-list__empty">No pending invites.</p>
          ) : (
            <ul className="members-settings-access__list">
              {pendingMemberships.map((membership) => (
                <li key={membership.id} className="members-settings-access__item">
                  <span>Invite pending</span>
                  {role === 'owner' ? (
                    <form action={revokeAction}>
                      <input type="hidden" name="membershipId" value={membership.id} />
                      <button
                        type="submit"
                        className="members-settings-list__delete"
                        disabled={revokePending}
                      >
                        Revoke
                      </button>
                    </form>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
          {revokeState.error ? <p className="auth-form__error">{revokeState.error}</p> : null}
        </div>

        {role === 'owner' ? (
          <form action={inviteAction} className="members-settings-invite">
            <h4>Invite someone</h4>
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
        ) : (
          <p className="members-settings-access__note">
            Ask an owner to invite or remove account access.
          </p>
        )}
      </section>
    </section>
  )
}

function ProfileSettingsSheet({
  profile,
  google,
  onClose,
}: {
  profile: Profile
  google?: GoogleConnection
  onClose: () => void
}) {
  const [color, setColor] = useState(resolveColorOption(profile.color))
  const [workDays, setWorkDays] = useState(() => buildWorkDayState(profile.workSchedule))
  const workDaysRef = useRef(workDays)
  workDaysRef.current = workDays

  // Keep local schedule in sync after server revalidation (and recover from form resets).
  const scheduleSignature = JSON.stringify(profile.workSchedule)
  useEffect(() => {
    setWorkDays(buildWorkDayState(JSON.parse(scheduleSignature) as WorkScheduleEntry[]))
  }, [scheduleSignature])

  const [updateState, updateAction, updatePending] = useActionState(
    async (_previousState: MembersFormState, formData: FormData) => {
      // Controlled/disabled inputs are unreliable in FormData for server actions.
      // Always submit the React schedule state explicitly.
      for (let day = 0; day <= 6; day++) {
        formData.delete(`workDay-${day}`)
        formData.delete(`workStart-${day}`)
        formData.delete(`workEnd-${day}`)
      }
      for (let day = 0; day <= 6; day++) {
        const entry = workDaysRef.current[day]
        if (!entry?.enabled) continue
        formData.set(`workDay-${day}`, 'true')
        formData.set(`workStart-${day}`, entry.startTime)
        formData.set(`workEnd-${day}`, entry.endTime)
      }

      const result = await updateProfileAction(formData)
      return { error: result?.error ?? null }
    },
    INITIAL_MEMBERS_STATE,
  )

  const [deleteState, deleteAction, deletePending] = useActionState(
    async (_previousState: MembersFormState, formData: FormData) => {
      const result = await deleteProfileAction(formData)
      if (!result?.error) {
        onClose()
      }
      return { error: result?.error ?? null }
    },
    INITIAL_MEMBERS_STATE,
  )

  const [disconnectState, disconnectAction, disconnectPending] = useActionState(
    async (_previousState: MembersFormState) => {
      if (!google?.id) {
        return { error: 'No Google connection.' }
      }
      const result = await disconnectGoogleCalendarAction(google.id)
      return { error: result.error }
    },
    INITIAL_MEMBERS_STATE,
  )

  const [syncState, syncAction, syncPending] = useActionState(
    async (_previousState: MembersFormState) => {
      if (!google?.id) {
        return { error: 'No Google connection.' }
      }
      const result = await syncGoogleCalendarNowAction(google.id)
      return { error: result.error }
    },
    INITIAL_MEMBERS_STATE,
  )

  const connected = Boolean(google?.active)
  const lastSynced =
    google?.lastSyncedAt &&
    !Number.isNaN(Date.parse(google.lastSyncedAt))
      ? new Date(google.lastSyncedAt).toLocaleString()
      : null

  return (
    <div
      className="profile-settings-sheet"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-settings-sheet-title"
    >
      <button
        type="button"
        className="profile-settings-sheet__backdrop"
        aria-label="Close profile settings"
        onClick={onClose}
      />
      <aside className="profile-settings-sheet__panel">
        <header className="profile-settings-sheet__header">
          <h2 id="profile-settings-sheet-title">{profile.name}</h2>
          <button
            type="button"
            className="profile-settings-sheet__close"
            aria-label="Close"
            onClick={onClose}
          >
            ×
          </button>
        </header>

        <div className="profile-settings-sheet__body">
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
              <ColorSwatchPicker
                id={`profile-color-${profile.id}`}
                value={color}
                onChange={setColor}
              />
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
            <div className="members-settings-gcal">
              <div className="members-settings-gcal__copy">
                <h4>Notifications (ntfy)</h4>
                <p>Push reminders to this profile&apos;s ntfy topic before due events and chores.</p>
              </div>
              <div className="members-settings-grid members-settings-grid--sheet">
                <div className="auth-form__field">
                  <label htmlFor={`profile-ntfy-enabled-${profile.id}`}>
                    <input
                      id={`profile-ntfy-enabled-${profile.id}`}
                      name="ntfyEnabled"
                      type="checkbox"
                      value="true"
                      defaultChecked={profile.ntfy.enabled}
                    />{' '}
                    Enable notifications
                  </label>
                </div>
                <div className="auth-form__field">
                  <label htmlFor={`profile-ntfy-server-${profile.id}`}>Server URL</label>
                  <input
                    id={`profile-ntfy-server-${profile.id}`}
                    name="ntfyServerUrl"
                    type="url"
                    defaultValue={profile.ntfy.serverUrl}
                    placeholder="https://ntfy.sh"
                  />
                </div>
                <div className="auth-form__field">
                  <label htmlFor={`profile-ntfy-topic-${profile.id}`}>Topic</label>
                  <input
                    id={`profile-ntfy-topic-${profile.id}`}
                    name="ntfyTopic"
                    type="text"
                    defaultValue={profile.ntfy.topic}
                    placeholder="my-moonlight-topic"
                  />
                </div>
                <div className="auth-form__field">
                  <label htmlFor={`profile-ntfy-token-${profile.id}`}>Access token (optional)</label>
                  <input
                    id={`profile-ntfy-token-${profile.id}`}
                    name="ntfyAccessToken"
                    type="password"
                    defaultValue={profile.ntfy.accessToken}
                    autoComplete="off"
                  />
                </div>
              </div>
            </div>
            <div className="members-settings-gcal">
              <div className="members-settings-gcal__copy">
                <h4>Work schedule</h4>
                <p>Show Work blocks on the calendar for these days.</p>
              </div>
              <div className="members-settings-work-list" role="group" aria-label="Work schedule">
                {WORK_DAY_LABELS.map((label, day) => {
                  const dayState = workDays[day]
                  return (
                    <div
                      key={day}
                      className={
                        dayState.enabled
                          ? 'members-settings-work-day'
                          : 'members-settings-work-day members-settings-work-day--off'
                      }
                    >
                      <label
                        className="members-settings-work-day__day"
                        htmlFor={`profile-work-day-${profile.id}-${day}`}
                      >
                        <input
                          id={`profile-work-day-${profile.id}-${day}`}
                          type="checkbox"
                          checked={dayState.enabled}
                          onChange={(event) => {
                            setWorkDays((previous) =>
                              previous.map((entry, index) =>
                                index === day ? { ...entry, enabled: event.target.checked } : entry,
                              ),
                            )
                          }}
                        />
                        <span>{label}</span>
                      </label>
                      <div className="members-settings-work-day__times">
                        <input
                          id={`profile-work-start-${profile.id}-${day}`}
                          type="time"
                          value={dayState.startTime}
                          disabled={!dayState.enabled}
                          aria-label={`${label} start`}
                          onChange={(event) => {
                            setWorkDays((previous) =>
                              previous.map((entry, index) =>
                                index === day ? { ...entry, startTime: event.target.value } : entry,
                              ),
                            )
                          }}
                        />
                        <span aria-hidden="true">–</span>
                        <input
                          id={`profile-work-end-${profile.id}-${day}`}
                          type="time"
                          value={dayState.endTime}
                          disabled={!dayState.enabled}
                          aria-label={`${label} end`}
                          onChange={(event) => {
                            setWorkDays((previous) =>
                              previous.map((entry, index) =>
                                index === day ? { ...entry, endTime: event.target.value } : entry,
                              ),
                            )
                          }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
            {updateState.error ? <p className="auth-form__error">{updateState.error}</p> : null}
            <div className="members-settings-list__actions">
              <button className="auth-form__submit" type="submit" disabled={updatePending}>
                Save
              </button>
              <button
                className="members-settings-list__delete"
                type="submit"
                form={`delete-profile-${profile.id}`}
                formNoValidate
                disabled={deletePending}
                aria-label={`Delete profile ${profile.name}`}
              >
                Delete
              </button>
            </div>
          </form>

          <div className="members-settings-gcal">
            <div className="members-settings-gcal__copy">
              <h4>Google Calendar</h4>
              {connected ? (
                <p>
                  Connected
                  {lastSynced ? ` · Last synced ${lastSynced}` : ' · Waiting for first sync'}
                  {google?.lastSyncError ? ` · Error: ${google.lastSyncError}` : ''}
                </p>
              ) : (
                <p>Sync this profile’s schedule from Google (read-only).</p>
              )}
            </div>
            <div className="members-settings-list__actions">
              {connected ? (
                <>
                  <form action={syncAction}>
                    <button
                      className="auth-form__submit"
                      type="submit"
                      disabled={syncPending || disconnectPending}
                    >
                      {syncPending ? 'Syncing…' : 'Sync now'}
                    </button>
                  </form>
                  <form action={disconnectAction}>
                    <button
                      className="members-settings-list__delete"
                      type="submit"
                      disabled={disconnectPending || syncPending}
                    >
                      {disconnectPending ? 'Disconnecting…' : 'Disconnect Google'}
                    </button>
                  </form>
                </>
              ) : (
                <a
                  className="auth-form__submit members-settings-gcal__connect"
                  href={googleCalendarConnectPath(profile.id)}
                >
                  Connect Google
                </a>
              )}
            </div>
            {syncState.error ? <p className="auth-form__error">{syncState.error}</p> : null}
            {disconnectState.error ? <p className="auth-form__error">{disconnectState.error}</p> : null}
          </div>

          <form
            id={`delete-profile-${profile.id}`}
            action={deleteAction}
            className="members-settings-list__delete-form"
          >
            <input type="hidden" name="profileId" value={profile.id} />
            {deleteState.error ? <p className="auth-form__error">{deleteState.error}</p> : null}
          </form>
        </div>
      </aside>
    </div>
  )
}
