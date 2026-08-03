import type { CollectionConfig } from 'payload'

import { authenticated, householdContentAccess } from '../access/householdAccess'
import { colorField } from '../fields/color'
import { householdField } from '../fields/household'
import { withRelatedTabs } from '../fields/withRelatedTabs'
import { householdCreateGuard } from '../hooks/householdCreateGuard'

export const Lists: CollectionConfig = {
  slug: 'lists',
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'type', 'household', 'updatedAt'],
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
        name: 'name',
        type: 'text',
        required: true,
      },
      colorField(),
      {
        name: 'type',
        type: 'select',
        required: true,
        defaultValue: 'custom',
        options: [
          { label: 'Grocery', value: 'grocery' },
          { label: 'To-do', value: 'todo' },
          { label: 'Custom', value: 'custom' },
        ],
      },
    ],
    related: [
      {
        label: 'List Items',
        name: 'relatedListItems',
        collection: 'list-items',
        on: 'list',
        defaultColumns: ['text', 'checked', 'updatedAt'],
      },
    ],
  }),
}
