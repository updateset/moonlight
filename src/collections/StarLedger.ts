import type { CollectionConfig } from 'payload'

import { authenticated, householdContentAccess } from '../access/householdAccess'
import { householdField } from '../fields/household'
import { withRelatedTabs } from '../fields/withRelatedTabs'
import { householdCreateGuard } from '../hooks/householdCreateGuard'

export const StarLedger: CollectionConfig = {
  slug: 'star-ledger',
  admin: {
    useAsTitle: 'reason',
    defaultColumns: ['profile', 'delta', 'reason', 'household', 'createdAt'],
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
        index: true,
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
        name: 'delta',
        type: 'number',
        required: true,
      },
      {
        name: 'reason',
        type: 'text',
      },
      {
        name: 'taskCompletion',
        type: 'relationship',
        relationTo: 'task-completions',
      },
      {
        name: 'reward',
        type: 'relationship',
        relationTo: 'rewards',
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
    ],
  }),
}
