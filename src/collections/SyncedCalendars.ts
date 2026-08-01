import type { CollectionConfig } from 'payload'

import { authenticated, householdContentAccess } from '../access/householdAccess'
import { householdField } from '../fields/household'
import { householdCreateGuard } from '../hooks/householdCreateGuard'

export const SyncedCalendars: CollectionConfig = {
  slug: 'synced-calendars',
  admin: {
    useAsTitle: 'label',
    defaultColumns: ['label', 'provider', 'household', 'active', 'updatedAt'],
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
      name: 'provider',
      type: 'select',
      required: true,
      options: [
        { label: 'Google', value: 'google' },
        { label: 'Apple', value: 'apple' },
        { label: 'Outlook', value: 'outlook' },
        { label: 'Yahoo', value: 'yahoo' },
        { label: 'Cozi', value: 'cozi' },
        { label: 'Readdle', value: 'readdle' },
        { label: 'Public link', value: 'public-link' },
        { label: 'Other', value: 'other' },
      ],
    },
    {
      name: 'label',
      type: 'text',
      required: true,
    },
    {
      name: 'publicLink',
      type: 'text',
    },
    {
      name: 'active',
      type: 'checkbox',
      defaultValue: true,
    },
  ],
}
