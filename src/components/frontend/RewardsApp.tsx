'use client'

import { useState } from 'react'

import { RewardsOverview } from '@/components/frontend/rewards/RewardsOverview'
import { RewardsProfileDetail } from '@/components/frontend/rewards/RewardsProfileDetail'
import type { RewardDTO, RewardsProfileDTO } from '@/lib/rewards/types'

export type RewardsAppProps = {
  profiles: RewardsProfileDTO[]
  initialRewards: RewardDTO[]
  isOwner: boolean
}

export function RewardsApp({ profiles: initialProfiles, initialRewards, isOwner }: RewardsAppProps) {
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(null)
  const [profiles, setProfiles] = useState<RewardsProfileDTO[]>(initialProfiles)
  const [rewards, setRewards] = useState<RewardDTO[]>(initialRewards)

  const selectedProfile =
    selectedProfileId === null
      ? null
      : (profiles.find((profile) => profile.id === selectedProfileId) ?? null)

  const handleRedeemed = (payload: {
    profileId: string
    rewardId: string
    starBalance: number
    rewardRemoved: boolean
  }) => {
    setProfiles((current) =>
      current.map((profile) =>
        profile.id === payload.profileId
          ? { ...profile, starBalance: payload.starBalance }
          : profile,
      ),
    )

    if (payload.rewardRemoved) {
      setRewards((current) => current.filter((reward) => reward.id !== payload.rewardId))
    }
  }

  const handleAdjusted = (payload: { profileId: string; starBalance: number }) => {
    setProfiles((current) =>
      current.map((profile) =>
        profile.id === payload.profileId
          ? { ...profile, starBalance: payload.starBalance }
          : profile,
      ),
    )
  }

  if (selectedProfile) {
    const profileRewards = rewards.filter((reward) => reward.profileId === selectedProfile.id)

    return (
      <RewardsProfileDetail
        profile={selectedProfile}
        rewards={profileRewards}
        isOwner={isOwner}
        onBack={() => setSelectedProfileId(null)}
        onRedeemed={handleRedeemed}
        onAdjusted={handleAdjusted}
      />
    )
  }

  return (
    <RewardsOverview
      profiles={profiles}
      rewards={rewards}
      onSelectProfile={setSelectedProfileId}
    />
  )
}
