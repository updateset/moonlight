'use client'

import type { CSSProperties } from 'react'

import { resolveColorOption } from '@/components/frontend/ColorSwatchPicker'
import {
  rewardProgressRatio,
  sortRewardsByNearest,
  starsRemaining,
} from '@/lib/rewards/progress'
import type { RewardDTO, RewardsProfileDTO } from '@/lib/rewards/types'

type RewardsOverviewProps = {
  profiles: RewardsProfileDTO[]
  rewards: RewardDTO[]
  onSelectProfile: (profileId: string) => void
}

function profileAccentStyle(color: string | null): CSSProperties | undefined {
  const resolved = resolveColorOption(color)
  return { '--rewards-accent': resolved } as React.CSSProperties
}

export function RewardsOverview({ profiles, rewards, onSelectProfile }: RewardsOverviewProps) {
  if (profiles.length === 0) {
    return (
      <div className="rewards-app">
        <p className="rewards-app__empty">No profiles yet. Add family members in Settings.</p>
      </div>
    )
  }

  return (
    <div className="rewards-app">
      <div className="rewards-overview">
        {profiles.map((profile) => {
          const profileRewards = rewards.filter((reward) => reward.profileId === profile.id)
          const nearestGoals = sortRewardsByNearest(profileRewards, profile.starBalance).slice(0, 3)

          return (
            <button
              key={profile.id}
              type="button"
              className="rewards-overview__card"
              style={profileAccentStyle(profile.color)}
              onClick={() => onSelectProfile(profile.id)}
            >
              <div className="rewards-overview__card-header">
                <span className="rewards-overview__identity">
                  {profile.emoji ? (
                    <span className="rewards-overview__emoji" aria-hidden="true">
                      {profile.emoji}
                    </span>
                  ) : null}
                  <span className="rewards-overview__name">{profile.name}</span>
                </span>
                <span className="rewards-overview__balance">
                  {profile.starBalance} {profile.starBalance === 1 ? 'star' : 'stars'}
                </span>
              </div>

              {nearestGoals.length === 0 ? (
                <p className="rewards-overview__no-goals">No rewards yet.</p>
              ) : (
                <ul className="rewards-overview__goals">
                  {nearestGoals.map((reward) => {
                    const ratio = rewardProgressRatio(profile.starBalance, reward.starCost)
                    const remaining = starsRemaining(profile.starBalance, reward.starCost)

                    return (
                      <li key={reward.id} className="rewards-overview__goal">
                        <div className="rewards-overview__goal-label">
                          <span aria-hidden="true">{reward.emoji ?? '⭐'}</span>
                          <span>{reward.name}</span>
                          <span className="rewards-overview__goal-cost">{reward.starCost}★</span>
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
                      </li>
                    )
                  })}
                </ul>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
