import type { CollectionConfig } from 'payload'

import { authenticated, membershipsAccess } from '../access/householdAccess'
import { householdField } from '../fields/household'
import { withRelatedTabs } from '../fields/withRelatedTabs'
import { membershipCreateGuard } from '../hooks/membershipCreateGuard'
import type { Membership } from '@/payload-types'

export const Memberships: CollectionConfig = {
  slug: 'memberships',
  admin: {
    useAsTitle: 'id',
  },
  access: {
    create: authenticated,
    read: membershipsAccess,
    update: membershipsAccess,
    delete: membershipsAccess,
  },
  hooks: {
    beforeChange: [membershipCreateGuard],
  },
  fields: withRelatedTabs({
    details: [
      householdField(),
      {
        name: 'user',
        type: 'relationship',
        relationTo: 'users',
        required: false,
        index: true,
        validate: (value: unknown, { data }: { data?: Partial<Membership> }) => {
          const status = data?.inviteStatus ?? 'accepted'
          if (status === 'accepted' && !value) {
            return 'Accepted memberships require a user'
          }
          return true
        },
      },
      {
        name: 'role',
        type: 'select',
        required: true,
        defaultValue: 'member',
        options: [
          { label: 'Owner', value: 'owner' },
          { label: 'Member', value: 'member' },
        ],
      },
      {
        name: 'inviteStatus',
        type: 'select',
        defaultValue: 'accepted',
        options: [
          { label: 'Pending', value: 'pending' },
          { label: 'Accepted', value: 'accepted' },
        ],
      },
      {
        name: 'inviteToken',
        type: 'text',
        index: true,
      },
    ],
  }),
}
