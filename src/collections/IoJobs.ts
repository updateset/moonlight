import type { CollectionConfig } from 'payload'

import { authenticated, householdContentAccess } from '../access/householdAccess'
import { householdField } from '../fields/household'
import { householdCreateGuard } from '../hooks/householdCreateGuard'

export const IoJobs: CollectionConfig = {
  slug: 'io-jobs',
  admin: {
    useAsTitle: 'kind',
    defaultColumns: ['kind', 'status', 'household', 'updatedAt'],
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
      options: [
        { label: 'Calendar sync', value: 'calendar-sync' },
        { label: 'Email ingest', value: 'email-ingest' },
        { label: 'Magic import', value: 'magic-import' },
        { label: 'List export', value: 'list-export' },
        { label: 'Instacart', value: 'instacart' },
      ],
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'pending',
      options: [
        { label: 'Pending', value: 'pending' },
        { label: 'Running', value: 'running' },
        { label: 'Succeeded', value: 'succeeded' },
        { label: 'Failed', value: 'failed' },
        { label: 'Undone', value: 'undone' },
      ],
    },
    {
      name: 'request',
      type: 'json',
    },
    {
      name: 'result',
      type: 'json',
    },
    {
      name: 'createdRefs',
      type: 'json',
      admin: {
        description: 'IDs of entities created by this job (for undo).',
      },
    },
    {
      name: 'undoToken',
      type: 'text',
      index: true,
    },
  ],
}
