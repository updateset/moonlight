import type { Membership } from '@/payload-types'

type MembershipRole = Membership['role']
type MembershipInviteStatus = Membership['inviteStatus']

type GuardMembership = Pick<Membership, 'household'>

function membershipHouseholdId(membership: GuardMembership): string {
  return typeof membership.household === 'object'
    ? membership.household.id
    : membership.household
}

export function validateRevokeInvite({
  actorRole,
  targetMembership,
  activeHouseholdId,
}: {
  actorRole: MembershipRole
  targetMembership: Pick<Membership, 'household' | 'inviteStatus'>
  activeHouseholdId: string
}): string | null {
  if (actorRole !== 'owner') {
    return 'Only owners can revoke invites.'
  }

  if (
    membershipHouseholdId(targetMembership) !== activeHouseholdId ||
    targetMembership.inviteStatus !== ('pending' as MembershipInviteStatus)
  ) {
    return 'Member not found.'
  }

  return null
}

export function validateRemoveMembership({
  actorRole,
  targetMembership,
  activeHouseholdId,
  ownerCount,
}: {
  actorRole: MembershipRole
  targetMembership: Pick<Membership, 'household' | 'inviteStatus' | 'role'>
  activeHouseholdId: string
  ownerCount: number
}): string | null {
  if (actorRole !== 'owner') {
    return 'Only owners can remove members.'
  }

  if (
    membershipHouseholdId(targetMembership) !== activeHouseholdId ||
    targetMembership.inviteStatus !== ('accepted' as MembershipInviteStatus)
  ) {
    return 'Member not found.'
  }

  if (targetMembership.role === 'owner' && ownerCount <= 1) {
    return 'Households need at least one owner.'
  }

  return null
}
