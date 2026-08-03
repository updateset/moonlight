import type { CollectionConfig } from 'payload'

import { authenticated, householdContentAccess } from '../access/householdAccess'
import { householdField } from '../fields/household'
import { withRelatedTabs } from '../fields/withRelatedTabs'
import { householdCreateGuard } from '../hooks/householdCreateGuard'

export const SyncedCalendars: CollectionConfig = {
  slug: 'synced-calendars',
  admin: {
    useAsTitle: 'label',
    defaultColumns: ['label', 'provider', 'profile', 'household', 'active', 'lastSyncedAt'],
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
        name: 'profile',
        type: 'relationship',
        relationTo: 'profiles',
        index: true,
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
          description: 'Calendar face that receives synced events (required for Google OAuth).',
        },
      },
      {
        name: 'publicLink',
        type: 'text',
      },
      {
        name: 'externalCalendarId',
        type: 'text',
        defaultValue: 'primary',
        admin: {
          description: 'Provider calendar id (Google defaults to primary).',
        },
      },
      {
        name: 'active',
        type: 'checkbox',
        defaultValue: true,
      },
      {
        name: 'connectedBy',
        type: 'relationship',
        relationTo: 'users',
        admin: {
          readOnly: true,
          description: 'User who authorized the connection.',
        },
      },
      {
        name: 'lastSyncedAt',
        type: 'date',
        admin: {
          readOnly: true,
          date: {
            pickerAppearance: 'dayAndTime',
          },
        },
      },
      {
        name: 'lastSyncError',
        type: 'textarea',
        admin: {
          readOnly: true,
        },
      },
      {
        name: 'oauth',
        type: 'group',
        admin: {
          description: 'OAuth credentials — managed by connectors, not manual edit.',
        },
        fields: [
          {
            name: 'accessToken',
            type: 'text',
            admin: {
              readOnly: true,
            },
          },
          {
            name: 'refreshToken',
            type: 'text',
            admin: {
              readOnly: true,
            },
          },
          {
            name: 'tokenExpiresAt',
            type: 'date',
            admin: {
              readOnly: true,
              date: {
                pickerAppearance: 'dayAndTime',
              },
            },
          },
          {
            name: 'syncToken',
            type: 'text',
            admin: {
              readOnly: true,
              description: 'Google incremental sync token.',
            },
          },
        ],
      },
    ],
    related: [
      {
        label: 'Events',
        name: 'relatedEvents',
        collection: 'events',
        on: 'syncedCalendar',
        defaultColumns: ['title', 'start', 'source', 'updatedAt'],
      },
    ],
  }),
}
