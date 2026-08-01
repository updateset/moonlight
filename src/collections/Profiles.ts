import type { CollectionConfig } from 'payload'

import { authenticated, householdContentAccess } from '../access/householdAccess'
import { colorField } from '../fields/color'
import { householdField } from '../fields/household'
import { householdCreateGuard } from '../hooks/householdCreateGuard'

export const Profiles: CollectionConfig = {
  slug: 'profiles',
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'household', 'color', 'updatedAt'],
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
      name: 'name',
      type: 'text',
      required: true,
    },
    colorField(),
    {
      name: 'emoji',
      type: 'text',
    },
    {
      name: 'user',
      type: 'relationship',
      relationTo: 'users',
    },
    {
      name: 'starBalance',
      type: 'number',
      defaultValue: 0,
      admin: {
        description: 'Cached balance; source of truth is star-ledger.',
      },
    },
  ],
}
