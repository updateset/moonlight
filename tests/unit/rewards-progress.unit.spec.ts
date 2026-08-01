import { describe, expect, it } from 'vitest'
import type { RewardDTO } from '@/lib/rewards/types'
import {
  rewardProgressRatio,
  sortRewardsByNearest,
  starsRemaining,
} from '@/lib/rewards/progress'

function reward(overrides: Partial<RewardDTO> & Pick<RewardDTO, 'id' | 'name' | 'starCost'>): RewardDTO {
  return {
    profileId: 'profile-1',
    emoji: null,
    repeatable: true,
    ...overrides,
  }
}

describe('rewardProgressRatio', () => {
  it('returns 0 when starCost is zero or negative', () => {
    expect(rewardProgressRatio(10, 0)).toBe(0)
    expect(rewardProgressRatio(10, -5)).toBe(0)
  })

  it('returns balance divided by starCost clamped to [0, 1]', () => {
    expect(rewardProgressRatio(0, 10)).toBe(0)
    expect(rewardProgressRatio(5, 10)).toBe(0.5)
    expect(rewardProgressRatio(10, 10)).toBe(1)
    expect(rewardProgressRatio(15, 10)).toBe(1)
  })
})

describe('starsRemaining', () => {
  it('returns max(0, starCost - balance)', () => {
    expect(starsRemaining(0, 10)).toBe(10)
    expect(starsRemaining(5, 10)).toBe(5)
    expect(starsRemaining(10, 10)).toBe(0)
    expect(starsRemaining(15, 10)).toBe(0)
  })
})

describe('sortRewardsByNearest', () => {
  it('sorts ascending by stars remaining, then starCost, then name', () => {
    const rewards = [
      reward({ id: 'c', name: 'Zebra', starCost: 10 }),
      reward({ id: 'a', name: 'Apple', starCost: 20 }),
      reward({ id: 'b', name: 'Banana', starCost: 10 }),
      reward({ id: 'd', name: 'Cherry', starCost: 5 }),
    ]

    const sorted = sortRewardsByNearest(rewards, 8)

    expect(sorted.map((r) => r.id)).toEqual(['d', 'b', 'c', 'a'])
  })

  it('breaks ties on starCost when remaining is equal', () => {
    const rewards = [
      reward({ id: 'high', name: 'High', starCost: 20 }),
      reward({ id: 'low', name: 'Low', starCost: 10 }),
    ]

    const sorted = sortRewardsByNearest(rewards, 0)

    expect(sorted.map((r) => r.id)).toEqual(['low', 'high'])
  })

  it('breaks ties on name when remaining and starCost are equal', () => {
    const rewards = [
      reward({ id: 'b', name: 'Banana', starCost: 10 }),
      reward({ id: 'a', name: 'Apple', starCost: 10 }),
    ]

    const sorted = sortRewardsByNearest(rewards, 5)

    expect(sorted.map((r) => r.id)).toEqual(['a', 'b'])
  })

  it('does not mutate the input array', () => {
    const rewards = [
      reward({ id: 'b', name: 'Banana', starCost: 10 }),
      reward({ id: 'a', name: 'Apple', starCost: 5 }),
    ]
    const copy = [...rewards]

    sortRewardsByNearest(rewards, 0)

    expect(rewards).toEqual(copy)
  })
})
