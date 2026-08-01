'use server'

import config from '@payload-config'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getPayload } from 'payload'

import { getActiveHousehold, getSessionUser } from '@/lib/auth/session'
import {
  createRewardForUser,
  deleteRewardForUser,
  type RewardWriteInput,
  updateRewardForUser,
} from '@/lib/rewards/rewardWrite'
import { adjustStarsForUser, redeemRewardForUser } from '@/lib/rewards/starWrite'
import type { RewardDTO } from '@/lib/rewards/types'

type RewardActionResult =
  | {
      error: string
    }
  | {
      reward: RewardDTO
    }

type DeleteRewardActionResult =
  | {
      error: string
    }
  | {
      ok: true
    }

type RedeemRewardActionResult =
  | {
      error: string
    }
  | {
      starBalance: number
      rewardRemoved: boolean
      reward: RewardDTO | null
    }

type AdjustStarsActionResult =
  | {
      error: string
    }
  | {
      starBalance: number
    }

function messageFromError(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message.trim()) {
    return error.message
  }
  return fallback
}

export async function createRewardAction(input: RewardWriteInput): Promise<RewardActionResult> {
  const user = await getSessionUser()
  if (!user) {
    redirect('/login')
  }

  const active = await getActiveHousehold(user)
  if (!active) {
    redirect('/register')
  }

  try {
    const payload = await getPayload({ config })
    const reward = await createRewardForUser(
      payload,
      user,
      active.household.id,
      active.role,
      input,
    )
    revalidatePath('/')
    revalidatePath('/settings/rewards')
    return { reward }
  } catch (error) {
    return { error: messageFromError(error, 'Unable to create reward.') }
  }
}

export async function updateRewardAction(
  id: string,
  input: RewardWriteInput,
): Promise<RewardActionResult> {
  const user = await getSessionUser()
  if (!user) {
    redirect('/login')
  }

  const active = await getActiveHousehold(user)
  if (!active) {
    redirect('/register')
  }

  try {
    const payload = await getPayload({ config })
    const reward = await updateRewardForUser(
      payload,
      user,
      active.household.id,
      active.role,
      id,
      input,
    )
    revalidatePath('/')
    revalidatePath('/settings/rewards')
    return { reward }
  } catch (error) {
    return { error: messageFromError(error, 'Unable to update reward.') }
  }
}

export async function deleteRewardAction(id: string): Promise<DeleteRewardActionResult> {
  const user = await getSessionUser()
  if (!user) {
    redirect('/login')
  }

  const active = await getActiveHousehold(user)
  if (!active) {
    redirect('/register')
  }

  try {
    const payload = await getPayload({ config })
    await deleteRewardForUser(payload, user, active.household.id, active.role, id)
    revalidatePath('/')
    revalidatePath('/settings/rewards')
    return { ok: true }
  } catch (error) {
    return { error: messageFromError(error, 'Unable to delete reward.') }
  }
}

export async function redeemRewardAction(rewardId: string): Promise<RedeemRewardActionResult> {
  const user = await getSessionUser()
  if (!user) {
    redirect('/login')
  }

  const active = await getActiveHousehold(user)
  if (!active) {
    redirect('/register')
  }

  try {
    const payload = await getPayload({ config })
    const result = await redeemRewardForUser(payload, user, active.household.id, rewardId)
    revalidatePath('/')
    return result
  } catch (error) {
    return { error: messageFromError(error, 'Unable to redeem reward.') }
  }
}

export async function adjustStarsAction(input: {
  profileId: string
  delta: number
  reason: string
}): Promise<AdjustStarsActionResult> {
  const user = await getSessionUser()
  if (!user) {
    redirect('/login')
  }

  const active = await getActiveHousehold(user)
  if (!active) {
    redirect('/register')
  }

  try {
    const payload = await getPayload({ config })
    const result = await adjustStarsForUser(
      payload,
      user,
      active.household.id,
      active.role,
      input,
    )
    revalidatePath('/')
    return result
  } catch (error) {
    return { error: messageFromError(error, 'Unable to adjust stars.') }
  }
}
