import type { CollectionConfig } from 'payload'

import { authenticated, householdContentAccess } from '../access/householdAccess'
import { householdField } from '../fields/household'
import { withRelatedTabs } from '../fields/withRelatedTabs'
import { householdCreateGuard } from '../hooks/householdCreateGuard'

export const Rewards: CollectionConfig = {
  slug: 'rewards',
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'profile', 'starCost', 'household', 'updatedAt'],
  },
  access: {
    create: authenticated,
    read: householdContentAccess,
    update: householdContentAccess,
    delete: householdContentAccess,
  },
  hooks: {
    beforeChange: [householdCreateGuard],
  },
  fields: withRelatedTabs({
    details: [
      householdField(),
      {
        name: 'profile',
        type: 'relationship',
        relationTo: 'profiles',
        required: true,
        filterOptions: ({ data }) => {
          const householdId =
            typeof data?.household === 'string'
              ? data.household
              : data?.household && typeof data.household === 'object' && 'id' in data.household
                ? data.household.id
                : undefined

          if (!householdId) return true
          return { household: { equals: householdId } }
        },
      },
      {
        name: 'name',
        type: 'text',
        required: true,
      },
      {
        name: 'emoji',
        type: 'text',
      },
      {
        name: 'starCost',
        type: 'number',
        required: true,
        min: 1,
      },
      {
        name: 'repeatable',
        type: 'checkbox',
        defaultValue: true,
      },
    ],
    related: [
      {
        label: 'Star Ledger',
        name: 'relatedStarLedger',
        collection: 'star-ledger',
        on: 'reward',
        defaultColumns: ['profile', 'delta', 'reason', 'createdAt'],
      },
    ],
  }),
}
