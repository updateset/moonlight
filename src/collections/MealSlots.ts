import type { CollectionConfig } from 'payload'

import { authenticated, householdContentAccess } from '../access/householdAccess'
import { householdField } from '../fields/household'
import { withRelatedTabs } from '../fields/withRelatedTabs'
import { householdCreateGuard } from '../hooks/householdCreateGuard'

export const MealSlots: CollectionConfig = {
  slug: 'meal-slots',
  admin: {
    useAsTitle: 'date',
    defaultColumns: ['date', 'mealType', 'mealPlan', 'updatedAt'],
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
        name: 'mealPlan',
        type: 'relationship',
        relationTo: 'meal-plans',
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
        name: 'date',
        type: 'date',
        required: true,
        admin: {
          date: { pickerAppearance: 'dayOnly' },
        },
      },
      {
        name: 'mealType',
        type: 'select',
        required: true,
        options: [
          { label: 'Breakfast', value: 'breakfast' },
          { label: 'Lunch', value: 'lunch' },
          { label: 'Dinner', value: 'dinner' },
          { label: 'Snack', value: 'snack' },
        ],
      },
      {
        name: 'notes',
        type: 'textarea',
      },
    ],
    related: [
      {
        label: 'Planned Meals',
        name: 'relatedPlannedMeals',
        collection: 'planned-meals',
        on: 'mealSlot',
        defaultColumns: ['title', 'recipe', 'updatedAt'],
      },
    ],
  }),
}
