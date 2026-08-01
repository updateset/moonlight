'use client'

import { useState, type CSSProperties, type FormEvent } from 'react'

import { resolveColorOption } from '@/components/frontend/ColorSwatchPicker'
import { adjustStarsAction, redeemRewardAction } from '@/lib/rewards/actions'
import {
  rewardProgressRatio,
  sortRewardsByNearest,
  starsRemaining,
} from '@/lib/rewards/progress'
import type { RewardDTO, RewardsProfileDTO } from '@/lib/rewards/types'

type RewardsProfileDetailProps = {
  profile: RewardsProfileDTO
  rewards: RewardDTO[]
  isOwner: boolean
  onBack: () => void
  onRedeemed: (payload: {
    profileId: string
    rewardId: string
    starBalance: number
    rewardRemoved: boolean
  }) => void
  onAdjusted: (payload: { profileId: string; starBalance: number }) => void
}

function profileAccentStyle(color: string | null): CSSProperties | undefined {
  const resolved = resolveColorOption(color)
  return { '--rewards-accent': resolved } as React.CSSProperties
}

export function RewardsProfileDetail({
  profile,
  rewards,
  isOwner,
  onBack,
  onRedeemed,
  onAdjusted,
}: RewardsProfileDetailProps) {
  const [redeemingId, setRedeemingId] = useState<string | null>(null)
  const [redeemError, setRedeemError] = useState<string | null>(null)
  const [adjustError, setAdjustError] = useState<string | null>(null)
  const [adjustPending, setAdjustPending] = useState(false)
  const [delta, setDelta] = useState('')
  const [reason, setReason] = useState('')

  const sortedRewards = sortRewardsByNearest(rewards, profile.starBalance)

  const handleRedeem = async (reward: RewardDTO) => {
    if (profile.starBalance < reward.starCost) {
      return
    }

    const confirmed = window.confirm(
      `Redeem ${reward.starCost} stars for "${reward.name}"?`,
    )
    if (!confirmed) {
      return
    }

    setRedeemError(null)
    setRedeemingId(reward.id)

    const result = await redeemRewardAction(reward.id)

    setRedeemingId(null)

    if ('error' in result) {
      setRedeemError(result.error)
      return
    }

    onRedeemed({
      profileId: profile.id,
      rewardId: reward.id,
      starBalance: result.starBalance,
      rewardRemoved: result.rewardRemoved,
    })
  }

  const handleAdjustSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setAdjustError(null)

    const parsedDelta = Number(delta)
    if (!Number.isFinite(parsedDelta) || parsedDelta === 0 || !Number.isInteger(parsedDelta)) {
      setAdjustError('Enter a non-zero whole number of stars.')
      return
    }

    const trimmedReason = reason.trim()
    if (!trimmedReason) {
      setAdjustError('A reason is required.')
      return
    }

    setAdjustPending(true)

    const result = await adjustStarsAction({
      profileId: profile.id,
      delta: parsedDelta,
      reason: trimmedReason,
    })

    setAdjustPending(false)

    if ('error' in result) {
      setAdjustError(result.error)
      return
    }

    setDelta('')
    setReason('')
    onAdjusted({ profileId: profile.id, starBalance: result.starBalance })
  }

  return (
    <div className="rewards-app">
      <div className="rewards-detail" style={profileAccentStyle(profile.color)}>
        <div className="rewards-detail__header">
          <button type="button" className="rewards-detail__back" onClick={onBack}>
            ← Back
          </button>
          <div className="rewards-detail__title">
            {profile.emoji ? (
              <span className="rewards-detail__emoji" aria-hidden="true">
                {profile.emoji}
              </span>
            ) : null}
            <h2>{profile.name}</h2>
          </div>
          <p className="rewards-detail__balance">
            {profile.starBalance} {profile.starBalance === 1 ? 'star' : 'stars'}
          </p>
        </div>

        {redeemError ? (
          <p className="rewards-app__error" role="status">
            {redeemError}
          </p>
        ) : null}

        {sortedRewards.length === 0 ? (
          <p className="rewards-detail__empty">No rewards for this profile yet.</p>
        ) : (
          <ul className="rewards-detail__list">
            {sortedRewards.map((reward) => {
              const ratio = rewardProgressRatio(profile.starBalance, reward.starCost)
              const remaining = starsRemaining(profile.starBalance, reward.starCost)
              const canRedeem = profile.starBalance >= reward.starCost
              const isRedeeming = redeemingId === reward.id

              return (
                <li key={reward.id} className="rewards-detail__row">
                  <div className="rewards-detail__row-main">
                    <div className="rewards-detail__row-label">
                      <span aria-hidden="true">{reward.emoji ?? '⭐'}</span>
                      <span className="rewards-detail__row-name">{reward.name}</span>
                      <span className="rewards-detail__row-cost">{reward.starCost}★</span>
                    </div>
                    <div
                      className="rewards-progress"
                      role="progressbar"
                      aria-valuemin={0}
                      aria-valuemax={reward.starCost}
                      aria-valuenow={Math.min(profile.starBalance, reward.starCost)}
                      aria-label={`${reward.name}: ${remaining === 0 ? 'ready to redeem' : `${remaining} stars to go`}`}
                    >
                      <div
                        className="rewards-progress__fill"
                        style={{ width: `${Math.round(ratio * 100)}%` }}
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    className="rewards-detail__redeem"
                    disabled={!canRedeem || isRedeeming}
                    onClick={() => handleRedeem(reward)}
                  >
                    {isRedeeming ? 'Redeeming…' : 'Redeem'}
                  </button>
                </li>
              )
            })}
          </ul>
        )}

        {isOwner ? (
          <form className="rewards-detail__adjust" onSubmit={handleAdjustSubmit}>
            <h3>Adjust stars</h3>
            <div className="rewards-detail__adjust-fields">
              <div className="auth-form__field">
                <label htmlFor="rewards-adjust-delta">Change (+/−)</label>
                <input
                  id="rewards-adjust-delta"
                  type="number"
                  step={1}
                  value={delta}
                  onChange={(event) => setDelta(event.target.value)}
                  placeholder="e.g. 5 or -2"
                />
              </div>
              <div className="auth-form__field">
                <label htmlFor="rewards-adjust-reason">Reason</label>
                <input
                  id="rewards-adjust-reason"
                  type="text"
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  placeholder="Why are stars changing?"
                />
              </div>
            </div>
            {adjustError ? <p className="auth-form__error">{adjustError}</p> : null}
            <button className="auth-form__submit" type="submit" disabled={adjustPending}>
              {adjustPending ? 'Saving…' : 'Apply adjustment'}
            </button>
          </form>
        ) : null}
      </div>
    </div>
  )
}
