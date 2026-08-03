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

export const TaskCompletions: CollectionConfig = {
  slug: 'task-completions',
  admin: {
    useAsTitle: 'id',
    defaultColumns: ['task', 'profile', 'date', 'status', 'updatedAt'],
  },
  access: {
    create: authenticated,
    read: householdContentAccess,
    update: householdContentAccess,
    delete: householdContentAccess,
  },
  hooks: {
    beforeChange: [householdCreateGuard],
    afterChange: [
      async ({ doc, previousDoc, operation, req, context }) => {
        if (context?.skipStarLedger) return

        const becameComplete =
          doc.status === 'complete' &&
          (operation === 'create' || previousDoc?.status !== 'complete')

        if (!becameComplete) return

        const taskId = relationId(doc.task)
        const profileId = relationId(doc.profile)
        const householdId = relationId(doc.household)

        if (!taskId || !profileId || !householdId) return

        const task = await req.payload.findByID({
          collection: 'tasks',
          id: taskId,
          depth: 0,
          overrideAccess: true,
          req,
        })

        const starValue = typeof task.starValue === 'number' ? task.starValue : 0
        if (starValue <= 0) return

        await req.payload.create({
          collection: 'star-ledger',
          data: {
            household: householdId,
            profile: profileId,
            delta: starValue,
            reason: `Completed: ${task.title}`,
            taskCompletion: doc.id,
          },
          overrideAccess: true,
          context: { skipStarLedger: true },
          req,
        })

        const profile = await req.payload.findByID({
          collection: 'profiles',
          id: profileId,
          depth: 0,
          overrideAccess: true,
          req,
        })

        const currentBalance =
          typeof profile.starBalance === 'number' ? profile.starBalance : 0

        await req.payload.update({
          collection: 'profiles',
          id: profileId,
          data: { starBalance: currentBalance + starValue },
          overrideAccess: true,
          context: { skipStarLedger: true },
          req,
        })
      },
    ],
  },
  fields: withRelatedTabs({
    details: [
      householdField(),
      {
        name: 'task',
        type: 'relationship',
        relationTo: 'tasks',
        required: true,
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
      {
        name: 'profile',
        type: 'relationship',
        relationTo: 'profiles',
        required: true,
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
      {
        name: 'date',
        type: 'date',
        required: true,
        admin: {
          date: { pickerAppearance: 'dayOnly' },
        },
      },
      {
        name: 'status',
        type: 'select',
        required: true,
        defaultValue: 'incomplete',
        options: [
          { label: 'Complete', value: 'complete' },
          { label: 'Skipped', value: 'skipped' },
          { label: 'Incomplete', value: 'incomplete' },
        ],
      },
    ],
    related: [
      {
        label: 'Star Ledger',
        name: 'relatedStarLedger',
        collection: 'star-ledger',
        on: 'taskCompletion',
        defaultColumns: ['profile', 'delta', 'reason', 'createdAt'],
      },
    ],
  }),
}
