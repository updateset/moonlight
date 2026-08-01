import type { CollectionConfig } from 'payload'

import { authenticated, householdContentAccess } from '../access/householdAccess'
import { householdField } from '../fields/household'
import { householdCreateGuard } from '../hooks/householdCreateGuard'

export const MealPlans: CollectionConfig = {
  slug: 'meal-plans',
  admin: {
    useAsTitle: 'weekStart',
    defaultColumns: ['weekStart', 'household', 'updatedAt'],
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
  fields: [
    householdField(),
    {
      name: 'weekStart',
      type: 'date',
      required: true,
      admin: {
        date: { pickerAppearance: 'dayOnly' },
      },
    },
  ],
}
