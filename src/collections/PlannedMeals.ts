import type { CollectionConfig } from 'payload'

import { authenticated, householdContentAccess } from '../access/householdAccess'
import { householdField } from '../fields/household'
import { withRelatedTabs } from '../fields/withRelatedTabs'
import { householdCreateGuard } from '../hooks/householdCreateGuard'

export const PlannedMeals: CollectionConfig = {
  slug: 'planned-meals',
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'mealSlot', 'recipe', 'updatedAt'],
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
        name: 'mealSlot',
        type: 'relationship',
        relationTo: 'meal-slots',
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
        name: 'recipe',
        type: 'relationship',
        relationTo: 'recipes',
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
        name: 'title',
        type: 'text',
        admin: {
          description: 'Free-text meal title when no recipe is linked.',
        },
      },
    ],
    related: [
      {
        label: 'List Items',
        name: 'relatedListItems',
        collection: 'list-items',
        on: 'sourceMeal',
        defaultColumns: ['text', 'list', 'checked', 'updatedAt'],
      },
    ],
  }),
}
