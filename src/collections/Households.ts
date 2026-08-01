import type { CollectionConfig } from 'payload'

import { authenticated, householdsAccess } from '../access/householdAccess'

export const Households: CollectionConfig = {
  slug: 'households',
  admin: {
    useAsTitle: 'name',
  },
  access: {
    create: authenticated,
    read: householdsAccess,
    update: householdsAccess,
    delete: householdsAccess,
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
    },
  ],
}
