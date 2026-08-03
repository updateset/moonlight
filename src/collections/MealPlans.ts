import type { CollectionConfig } from 'payload'

import { authenticated, householdContentAccess } from '../access/householdAccess'
import { householdField } from '../fields/household'
import { withRelatedTabs } from '../fields/withRelatedTabs'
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
  fields: withRelatedTabs({
    details: [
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
    related: [
      {
        label: 'Meal Slots',
        name: 'relatedMealSlots',
        collection: 'meal-slots',
        on: 'mealPlan',
        defaultColumns: ['date', 'mealType', 'updatedAt'],
      },
    ],
  }),
}
