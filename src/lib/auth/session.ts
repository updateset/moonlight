import { headers as getHeaders } from 'next/headers.js'
import { redirect } from 'next/navigation'
import { getPayload } from 'payload'
import config from '@/payload.config'
import type { Household, Membership, User } from '@/payload-types'

export async function getSessionUser(): Promise<User | null> {
  const headers = await getHeaders()
  const payload = await getPayload({ config: await config })
  const { user } = await payload.auth({ headers })
  return (user as User) ?? null
}

export async function getActiveHousehold(user: User): Promise<{
  household: Household
  role: Membership['role']
  membership: Membership
} | null> {
  const payload = await getPayload({ config: await config })
  const { docs } = await payload.find({
    collection: 'memberships',
    where: {
      and: [
        { user: { equals: user.id } },
        { inviteStatus: { equals: 'accepted' } },
      ],
    },
    depth: 1,
    limit: 1,
    user,
    overrideAccess: false,
  })
  const membership = docs[0] as Membership | undefined
  if (!membership) return null
  const household =
    typeof membership.household === 'object'
      ? membership.household
      : null
  if (!household) return null
  return { household, role: membership.role, membership }
}

export async function requireUser(): Promise<User> {
  const user = await getSessionUser()
  if (!user) redirect('/login')
  return user
}

export async function requireOnboarded() {
  const user = await requireUser()
  const active = await getActiveHousehold(user)
  if (!active) redirect('/register')
  return { user, ...active }
}
