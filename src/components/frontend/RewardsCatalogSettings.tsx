'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'

import {
  createRewardAction,
  deleteRewardAction,
  updateRewardAction,
} from '@/lib/rewards/actions'
import type { RewardDTO, RewardsProfileDTO } from '@/lib/rewards/types'

type RewardsCatalogSettingsProps = {
  profiles: RewardsProfileDTO[]
  rewards: RewardDTO[]
}

export function RewardsCatalogSettings({ profiles, rewards }: RewardsCatalogSettingsProps) {
  const router = useRouter()
  const defaultProfileId = profiles[0]?.id ?? ''

  const [createProfileId, setCreateProfileId] = useState(defaultProfileId)
  const [createRepeatable, setCreateRepeatable] = useState(true)
  const [createPending, setCreatePending] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)

  const profileNameById = new Map(profiles.map((profile) => [profile.id, profile.name]))

  const handleCreate = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setCreatePending(true)
    setCreateError(null)

    const form = event.currentTarget
    const formData = new FormData(form)
    const name = String(formData.get('name') ?? '')
    const emoji = String(formData.get('emoji') ?? '').trim() || null
    const starCost = Number(formData.get('starCost'))

    const result = await createRewardAction({
      profileId: createProfileId,
      name,
      emoji,
      starCost,
      repeatable: createRepeatable,
    })

    setCreatePending(false)

    if ('error' in result) {
      setCreateError(result.error)
      return
    }

    form.reset()
    setCreateRepeatable(true)
    router.refresh()
  }

  return (
    <section className="members-settings-card">
      <div className="members-settings-card__heading">
        <h2>Rewards catalog</h2>
        <p>Define star rewards each profile can work toward and redeem.</p>
      </div>

      {profiles.length === 0 ? (
        <p className="members-settings-list__empty">
          Add a profile under Family &amp; invites before creating rewards.
        </p>
      ) : (
        <form className="members-settings-form" onSubmit={handleCreate}>
          <h3>Add reward</h3>
          <div className="members-settings-grid">
            <div className="auth-form__field">
              <label htmlFor="new-reward-profile">Profile</label>
              <select
                id="new-reward-profile"
                name="profileId"
                value={createProfileId}
                onChange={(event) => setCreateProfileId(event.target.value)}
                required
              >
                {profiles.map((profile) => (
                  <option key={profile.id} value={profile.id}>
                    {profile.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="auth-form__field">
              <label htmlFor="new-reward-name">Name</label>
              <input id="new-reward-name" name="name" type="text" required />
            </div>
            <div className="auth-form__field">
              <label htmlFor="new-reward-emoji">Emoji (optional)</label>
              <input id="new-reward-emoji" name="emoji" type="text" />
            </div>
            <div className="auth-form__field">
              <label htmlFor="new-reward-cost">Star cost</label>
              <input
                id="new-reward-cost"
                name="starCost"
                type="number"
                min={1}
                step={1}
                defaultValue={5}
                required
              />
            </div>
            <div className="auth-form__field">
              <label htmlFor="new-reward-repeatable">
                <input
                  id="new-reward-repeatable"
                  name="repeatable"
                  type="checkbox"
                  checked={createRepeatable}
                  onChange={(event) => setCreateRepeatable(event.target.checked)}
                />{' '}
                Repeatable
              </label>
            </div>
          </div>
          {createError ? <p className="auth-form__error">{createError}</p> : null}
          <button className="auth-form__submit" type="submit" disabled={createPending}>
            Add reward
          </button>
        </form>
      )}

      <div className="members-settings-list">
        <h3>Existing rewards</h3>
        {rewards.length === 0 ? (
          <p className="members-settings-list__empty">No rewards yet.</p>
        ) : (
          <ul>
            {rewards.map((reward) => (
              <RewardRow
                key={reward.id}
                reward={reward}
                profiles={profiles}
                profileName={profileNameById.get(reward.profileId) ?? 'Unknown profile'}
              />
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}

type RewardRowProps = {
  reward: RewardDTO
  profiles: RewardsProfileDTO[]
  profileName: string
}

function RewardRow({ reward, profiles, profileName }: RewardRowProps) {
  const router = useRouter()
  const [profileId, setProfileId] = useState(reward.profileId)
  const [repeatable, setRepeatable] = useState(reward.repeatable)
  const [updatePending, setUpdatePending] = useState(false)
  const [updateError, setUpdateError] = useState<string | null>(null)
  const [deletePending, setDeletePending] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const handleUpdate = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setUpdatePending(true)
    setUpdateError(null)

    const formData = new FormData(event.currentTarget)
    const name = String(formData.get('name') ?? '')
    const emoji = String(formData.get('emoji') ?? '').trim() || null
    const starCost = Number(formData.get('starCost'))

    const result = await updateRewardAction(reward.id, {
      profileId,
      name,
      emoji,
      starCost,
      repeatable,
    })

    setUpdatePending(false)

    if ('error' in result) {
      setUpdateError(result.error)
      return
    }

    router.refresh()
  }

  const handleDelete = async () => {
    if (!window.confirm(`Delete reward "${reward.name}"?`)) {
      return
    }

    setDeletePending(true)
    setDeleteError(null)

    const result = await deleteRewardAction(reward.id)

    setDeletePending(false)

    if ('error' in result) {
      setDeleteError(result.error)
      return
    }

    router.refresh()
  }

  return (
    <li className="members-settings-list__item">
      <form className="members-settings-list__form" onSubmit={handleUpdate}>
        <div className="members-settings-access__identity">
          <span>{profileName}</span>
          <span className="members-settings-access__badge">
            {repeatable ? 'Repeatable' : 'One-time'}
          </span>
        </div>
        <div className="members-settings-grid">
          <div className="auth-form__field">
            <label htmlFor={`reward-profile-${reward.id}`}>Profile</label>
            <select
              id={`reward-profile-${reward.id}`}
              name="profileId"
              value={profileId}
              onChange={(event) => setProfileId(event.target.value)}
              required
            >
              {profiles.map((profile) => (
                <option key={profile.id} value={profile.id}>
                  {profile.name}
                </option>
              ))}
            </select>
          </div>
          <div className="auth-form__field">
            <label htmlFor={`reward-name-${reward.id}`}>Name</label>
            <input
              id={`reward-name-${reward.id}`}
              name="name"
              type="text"
              defaultValue={reward.name}
              required
            />
          </div>
          <div className="auth-form__field">
            <label htmlFor={`reward-emoji-${reward.id}`}>Emoji (optional)</label>
            <input
              id={`reward-emoji-${reward.id}`}
              name="emoji"
              type="text"
              defaultValue={reward.emoji ?? ''}
            />
          </div>
          <div className="auth-form__field">
            <label htmlFor={`reward-cost-${reward.id}`}>Star cost</label>
            <input
              id={`reward-cost-${reward.id}`}
              name="starCost"
              type="number"
              min={1}
              step={1}
              defaultValue={reward.starCost}
              required
            />
          </div>
          <div className="auth-form__field">
            <label htmlFor={`reward-repeatable-${reward.id}`}>
              <input
                id={`reward-repeatable-${reward.id}`}
                name="repeatable"
                type="checkbox"
                checked={repeatable}
                onChange={(event) => setRepeatable(event.target.checked)}
              />{' '}
              Repeatable
            </label>
          </div>
        </div>
        {updateError ? <p className="auth-form__error">{updateError}</p> : null}
        <div className="members-settings-list__actions">
          <button className="auth-form__submit" type="submit" disabled={updatePending}>
            Save
          </button>
          <button
            className="members-settings-list__delete"
            type="button"
            disabled={deletePending}
            onClick={handleDelete}
            aria-label={`Delete reward ${reward.name}`}
          >
            Delete
          </button>
        </div>
      </form>
      {deleteError ? <p className="auth-form__error">{deleteError}</p> : null}
    </li>
  )
}
