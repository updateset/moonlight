import type { CollectionConfig } from 'payload'

import { authenticated, householdContentAccess } from '../access/householdAccess'
import { colorField } from '../fields/color'
import { householdField } from '../fields/household'
import { householdCreateGuard } from '../hooks/householdCreateGuard'
import { recurrenceFields } from '../fields/recurrence'

export const Tasks: CollectionConfig = {
  slug: 'tasks',
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'kind', 'household', 'starValue', 'updatedAt'],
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
      name: 'kind',
      type: 'select',
      required: true,
      defaultValue: 'chore',
      options: [
        { label: 'Chore', value: 'chore' },
        { label: 'Routine', value: 'routine' },
      ],
    },
    {
      name: 'title',
      type: 'text',
      required: true,
    },
    {
      name: 'emoji',
      type: 'text',
    },
    {
      name: 'description',
      type: 'textarea',
    },
    colorField(),
    {
      name: 'assignees',
      type: 'relationship',
      relationTo: 'profiles',
      hasMany: true,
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
      admin: {
        description: 'Leave empty on chores for Up for Grabs.',
      },
    },
    recurrenceFields(),
    {
      name: 'dueDate',
      type: 'date',
      admin: {
        condition: (_, siblingData) => siblingData?.kind === 'chore',
        date: { pickerAppearance: 'dayOnly' },
      },
    },
    {
      name: 'dueTime',
      type: 'text',
      admin: {
        condition: (_, siblingData) => siblingData?.kind === 'chore',
        description: 'Optional due time (e.g. 17:00).',
      },
    },
    {
      name: 'timeOfDay',
      type: 'select',
      options: [
        { label: 'Morning', value: 'morning' },
        { label: 'Afternoon', value: 'afternoon' },
        { label: 'Evening', value: 'evening' },
      ],
      admin: {
        condition: (_, siblingData) => siblingData?.kind === 'routine',
      },
    },
    {
      name: 'habitTracking',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        condition: (_, siblingData) => siblingData?.kind === 'routine',
      },
    },
    {
      name: 'starValue',
      type: 'number',
      min: 0,
      defaultValue: 0,
    },
  ],
}
