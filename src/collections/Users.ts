import type { CollectionConfig } from 'payload'

import { withRelatedTabs } from '../fields/withRelatedTabs'

export const Users: CollectionConfig = {
  slug: 'users',
  admin: {
    useAsTitle: 'email',
  },
  auth: true,
  fields: withRelatedTabs({
    details: [
      // Email added by default
      // Add more fields as needed
    ],
    related: [
      {
        label: 'Memberships',
        name: 'relatedMemberships',
        collection: 'memberships',
        on: 'user',
        defaultColumns: ['household', 'role', 'updatedAt'],
      },
      {
        label: 'Profiles',
        name: 'relatedProfiles',
        collection: 'profiles',
        on: 'user',
        defaultColumns: ['name', 'household', 'updatedAt'],
      },
    ],
  }),
}
