import type { CollectionConfig } from 'payload'

import { authenticated, householdContentAccess } from '../access/householdAccess'
import { householdField } from '../fields/household'
import { withRelatedTabs } from '../fields/withRelatedTabs'
import { householdCreateGuard } from '../hooks/householdCreateGuard'

export const Recipes: CollectionConfig = {
  slug: 'recipes',
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'category', 'source', 'household', 'updatedAt'],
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
        name: 'title',
        type: 'text',
        required: true,
      },
      {
        name: 'category',
        type: 'text',
      },
      {
        name: 'description',
        type: 'textarea',
      },
      {
        name: 'ingredients',
        type: 'array',
        fields: [
          { name: 'name', type: 'text', required: true },
          { name: 'quantity', type: 'text' },
          { name: 'unit', type: 'text' },
        ],
      },
      {
        name: 'steps',
        type: 'textarea',
      },
      {
        name: 'servings',
        type: 'number',
        min: 1,
      },
      {
        name: 'cookTime',
        type: 'text',
        admin: {
          description: 'e.g. 30 min',
        },
      },
      {
        name: 'source',
        type: 'select',
        defaultValue: 'manual',
        options: [
          { label: 'Manual', value: 'manual' },
          { label: 'Preloaded', value: 'preloaded' },
          { label: 'Imported', value: 'imported' },
          { label: 'AI', value: 'ai' },
        ],
      },
    ],
    related: [
      {
        label: 'Planned Meals',
        name: 'relatedPlannedMeals',
        collection: 'planned-meals',
        on: 'recipe',
        defaultColumns: ['title', 'mealSlot', 'updatedAt'],
      },
      {
        label: 'List Items',
        name: 'relatedListItems',
        collection: 'list-items',
        on: 'sourceRecipe',
        defaultColumns: ['text', 'list', 'checked', 'updatedAt'],
      },
    ],
  }),
}
