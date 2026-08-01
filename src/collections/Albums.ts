import type { CollectionConfig } from 'payload'

import { authenticated, householdContentAccess } from '../access/householdAccess'
import { householdField } from '../fields/household'

export const Albums: CollectionConfig = {
  slug: 'albums',
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'household', 'updatedAt'],
  },
  access: {
    create: authenticated,
    read: householdContentAccess,
    update: householdContentAccess,
    delete: householdContentAccess,
  },
  fields: [
    householdField(),
    {
      name: 'name',
      type: 'text',
      required: true,
    },
    {
      name: 'items',
      type: 'relationship',
      relationTo: 'media',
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
}
