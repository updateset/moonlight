import type { CollectionConfig } from 'payload'

import { authenticated, householdContentAccess } from '../access/householdAccess'
import { householdField } from '../fields/household'
import { withRelatedTabs } from '../fields/withRelatedTabs'
import { householdCreateGuard } from '../hooks/householdCreateGuard'

function relationId(value: unknown): string | undefined {
  if (typeof value === 'string') return value
  if (value && typeof value === 'object' && 'id' in value) {
    return String((value as { id: string | number }).id)
  }
  return undefined
}

export const Devices: CollectionConfig = {
  slug: 'devices',
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'household', 'uniqueEmail', 'updatedAt'],
  },
  access: {
    create: authenticated,
    read: householdContentAccess,
    update: householdContentAccess,
    delete: householdContentAccess,
  },
  hooks: {
    beforeChange: [householdCreateGuard],
    beforeValidate: [
      async ({ data, operation, req, originalDoc }) => {
        if (operation !== 'create') return data

        const householdId =
          relationId(data?.household) ?? relationId(originalDoc?.household)

        if (!householdId) return data

        const existing = await req.payload.count({
          collection: 'devices',
          where: { household: { equals: householdId } },
          overrideAccess: true,
        })

        if (existing.totalDocs >= 1) {
          throw new Error('A household may only have one device in phase 1.')
        }

        return data
      },
    ],
  },
  fields: withRelatedTabs({
    details: [
      householdField(),
      {
        name: 'name',
        type: 'text',
        required: true,
      },
      {
        name: 'uniqueEmail',
        type: 'email',
        unique: true,
        index: true,
      },
      {
        name: 'timezone',
        type: 'text',
      },
      {
        name: 'location',
        type: 'text',
        admin: {
          description: 'Used for weather forecasts.',
        },
      },
      {
        name: 'sleepTime',
        type: 'text',
        admin: {
          description: 'Local time when the display sleeps (e.g. 21:00).',
        },
      },
      {
        name: 'wakeTime',
        type: 'text',
        admin: {
          description: 'Local time when the display wakes (e.g. 07:00).',
        },
      },
      {
        name: 'parentalLock',
        type: 'checkbox',
        defaultValue: false,
      },
      {
        name: 'screensaver',
        type: 'group',
        fields: [
          {
            name: 'enabled',
            type: 'checkbox',
            defaultValue: false,
          },
          {
            name: 'idleMinutes',
            type: 'number',
            min: 1,
            max: 10,
            defaultValue: 5,
          },
          {
            name: 'albums',
            type: 'relationship',
            relationTo: 'albums',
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
        ],
      },
    ],
  }),
}
