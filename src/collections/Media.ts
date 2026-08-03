import type { CollectionConfig } from 'payload'

import { authenticated, householdContentAccess } from '../access/householdAccess'
import { householdField } from '../fields/household'
import { withRelatedTabs } from '../fields/withRelatedTabs'
import { householdCreateGuard } from '../hooks/householdCreateGuard'

export const Media: CollectionConfig = {
  slug: 'media',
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
      householdField({
        required: false,
        admin: {
          description: 'Optional for legacy uploads; required for household media.',
        },
      }),
      {
        name: 'alt',
        type: 'text',
        required: true,
      },
      {
        name: 'caption',
        type: 'text',
      },
      {
        name: 'mediaKind',
        type: 'select',
        defaultValue: 'photo',
        options: [
          { label: 'Photo', value: 'photo' },
          { label: 'Video', value: 'video' },
        ],
      },
    ],
    related: [
      {
        label: 'Albums',
        name: 'relatedAlbums',
        collection: 'albums',
        on: 'items',
        defaultColumns: ['name', 'household', 'updatedAt'],
      },
    ],
  }),
  upload: true,
}
