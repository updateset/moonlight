import type { CollectionConfig } from 'payload'

import { authenticated, householdContentAccess } from '../access/householdAccess'
import { colorField } from '../fields/color'
import { householdField } from '../fields/household'
import { withRelatedTabs } from '../fields/withRelatedTabs'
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
  fields: withRelatedTabs({
    details: [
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
      {
        name: 'ntfy',
        type: 'group',
        fields: [
          {
            name: 'enabled',
            type: 'checkbox',
            defaultValue: false,
          },
          {
            name: 'serverUrl',
            type: 'text',
            defaultValue: 'https://ntfy.sh',
          },
          {
            name: 'topic',
            type: 'text',
          },
          {
            name: 'accessToken',
            type: 'text',
            admin: {
              description: 'Optional Bearer token for private topics.',
            },
          },
        ],
      },
      {
        name: 'workSchedule',
        type: 'array',
        labels: { singular: 'Work day', plural: 'Work schedule' },
        fields: [
          {
            name: 'day',
            type: 'select',
            required: true,
            options: [
              { label: 'Sunday', value: '0' },
              { label: 'Monday', value: '1' },
              { label: 'Tuesday', value: '2' },
              { label: 'Wednesday', value: '3' },
              { label: 'Thursday', value: '4' },
              { label: 'Friday', value: '5' },
              { label: 'Saturday', value: '6' },
            ],
            admin: { description: 'JS getDay(): Sunday=0 … Saturday=6' },
          },
          {
            name: 'startTime',
            type: 'text',
            required: true,
            admin: { description: 'Local wall-clock HH:mm (e.g. 09:00)' },
          },
          {
            name: 'endTime',
            type: 'text',
            required: true,
            admin: { description: 'Local wall-clock HH:mm (e.g. 17:00). Must be after startTime.' },
          },
        ],
      },
    ],
    related: [
      {
        label: 'Events',
        name: 'relatedEvents',
        collection: 'events',
        on: 'assignees',
        defaultColumns: ['title', 'start', 'household', 'updatedAt'],
      },
      {
        label: 'Tasks',
        name: 'relatedTasks',
        collection: 'tasks',
        on: 'assignees',
        defaultColumns: ['title', 'kind', 'household', 'updatedAt'],
      },
      {
        label: 'Task Completions',
        name: 'relatedTaskCompletions',
        collection: 'task-completions',
        on: 'profile',
        defaultColumns: ['task', 'date', 'status', 'updatedAt'],
      },
      {
        label: 'Star Ledger',
        name: 'relatedStarLedger',
        collection: 'star-ledger',
        on: 'profile',
        defaultColumns: ['delta', 'reason', 'createdAt'],
      },
      {
        label: 'Rewards',
        name: 'relatedRewards',
        collection: 'rewards',
        on: 'profile',
        defaultColumns: ['name', 'starCost', 'updatedAt'],
      },
    ],
  }),
}
