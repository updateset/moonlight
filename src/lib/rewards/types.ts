export type RewardDTO = {
  id: string
  profileId: string
  name: string
  emoji: string | null
  starCost: number
  repeatable: boolean
}

export type RewardsProfileDTO = {
  id: string
  name: string
  color: string | null
  emoji: string | null
  starBalance: number
}
