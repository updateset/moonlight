import type { RewardDTO } from './types'

export function rewardProgressRatio(balance: number, starCost: number): number {
  if (starCost <= 0) return 0
  return Math.min(1, Math.max(0, balance / starCost))
}

export function starsRemaining(balance: number, starCost: number): number {
  return Math.max(0, starCost - balance)
}

export function sortRewardsByNearest(rewards: RewardDTO[], balance: number): RewardDTO[] {
  return [...rewards].sort((a, b) => {
    const remainingDiff = starsRemaining(balance, a.starCost) - starsRemaining(balance, b.starCost)
    if (remainingDiff !== 0) return remainingDiff

    const costDiff = a.starCost - b.starCost
    if (costDiff !== 0) return costDiff

    return a.name.localeCompare(b.name)
  })
}
