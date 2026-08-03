import type { CollectionConfig } from 'payload'

import { authenticated, householdContentAccess } from '../access/householdAccess'
import { colorField } from '../fields/color'
import { householdField } from '../fields/household'
import { withRelatedTabs } from '../fields/withRelatedTabs'
import { householdCreateGuard } from '../hooks/householdCreateGuard'

export const Events: CollectionConfig = {
  slug: 'events',
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'start', 'household', 'source', 'updatedAt'],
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
        name: 'start',
        type: 'date',
        required: true,
        admin: {
          date: {
            pickerAppearance: 'dayAndTime',
          },
        },
      },
      {
        name: 'end',
        type: 'date',
        admin: {
          date: {
            pickerAppearance: 'dayAndTime',
          },
        },
      },
      {
        name: 'allDay',
        type: 'checkbox',
        defaultValue: false,
      },
      {
        name: 'location',
        type: 'text',
      },
      colorField(),
      {
        name: 'notes',
        type: 'textarea',
      },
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
      },
      {
        name: 'countdownEnabled',
        type: 'checkbox',
        defaultValue: false,
      },
      {
        name: 'notifyEnabled',
        type: 'checkbox',
        defaultValue: false,
        admin: {
          description: 'Notify assignees before this event.',
        },
      },
      {
        name: 'notifyMinutesBefore',
        type: 'number',
        defaultValue: 15,
        min: 0,
        admin: {
          condition: (_, siblingData) => siblingData?.notifyEnabled === true,
          description: 'Minutes before start.',
        },
      },
      {
        name: 'notifySentAt',
        type: 'date',
        admin: {
          readOnly: true,
          description: 'Set automatically when a notification is sent.',
          date: {
            pickerAppearance: 'dayAndTime',
          },
        },
      },
      {
        name: 'source',
        type: 'select',
        defaultValue: 'local',
        options: [
          { label: 'Local', value: 'local' },
          { label: 'Synced', value: 'synced' },
          { label: 'Imported', value: 'imported' },
        ],
      },
      {
        name: 'externalId',
        type: 'text',
        index: true,
      },
      {
        name: 'syncedCalendar',
        type: 'relationship',
        relationTo: 'synced-calendars',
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
