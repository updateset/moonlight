import type { CollectionConfig } from 'payload'

import { authenticated, householdsAccess } from '../access/householdAccess'
import { withRelatedTabs } from '../fields/withRelatedTabs'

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
  fields: withRelatedTabs({
    details: [
      {
        name: 'name',
        type: 'text',
        required: true,
      },
    ],
    related: [
      {
        label: 'Memberships',
        name: 'relatedMemberships',
        collection: 'memberships',
        on: 'household',
        defaultColumns: ['user', 'role', 'updatedAt'],
      },
      {
        label: 'Profiles',
        name: 'relatedProfiles',
        collection: 'profiles',
        on: 'household',
        defaultColumns: ['name', 'color', 'updatedAt'],
      },
      {
        label: 'Devices',
        name: 'relatedDevices',
        collection: 'devices',
        on: 'household',
        defaultColumns: ['name', 'uniqueEmail', 'updatedAt'],
      },
      {
        label: 'Media',
        name: 'relatedMedia',
        collection: 'media',
        on: 'household',
      },
      {
        label: 'Synced Calendars',
        name: 'relatedSyncedCalendars',
        collection: 'synced-calendars',
        on: 'household',
        defaultColumns: ['label', 'provider', 'active', 'updatedAt'],
      },
      {
        label: 'Events',
        name: 'relatedEvents',
        collection: 'events',
        on: 'household',
        defaultColumns: ['title', 'start', 'source', 'updatedAt'],
      },
      {
        label: 'Tasks',
        name: 'relatedTasks',
        collection: 'tasks',
        on: 'household',
        defaultColumns: ['title', 'kind', 'starValue', 'updatedAt'],
      },
      {
        label: 'Task Completions',
        name: 'relatedTaskCompletions',
        collection: 'task-completions',
        on: 'household',
        defaultColumns: ['task', 'profile', 'date', 'status'],
      },
      {
        label: 'Star Ledger',
        name: 'relatedStarLedger',
        collection: 'star-ledger',
        on: 'household',
        defaultColumns: ['profile', 'delta', 'reason', 'createdAt'],
      },
      {
        label: 'Lists',
        name: 'relatedLists',
        collection: 'lists',
        on: 'household',
        defaultColumns: ['name', 'type', 'updatedAt'],
      },
      {
        label: 'List Items',
        name: 'relatedListItems',
        collection: 'list-items',
        on: 'household',
        defaultColumns: ['text', 'list', 'checked', 'updatedAt'],
      },
      {
        label: 'Recipes',
        name: 'relatedRecipes',
        collection: 'recipes',
        on: 'household',
        defaultColumns: ['title', 'category', 'source', 'updatedAt'],
      },
      {
        label: 'Meal Plans',
        name: 'relatedMealPlans',
        collection: 'meal-plans',
        on: 'household',
        defaultColumns: ['weekStart', 'updatedAt'],
      },
      {
        label: 'Meal Slots',
        name: 'relatedMealSlots',
        collection: 'meal-slots',
        on: 'household',
        defaultColumns: ['date', 'mealType', 'mealPlan', 'updatedAt'],
      },
      {
        label: 'Planned Meals',
        name: 'relatedPlannedMeals',
        collection: 'planned-meals',
        on: 'household',
        defaultColumns: ['title', 'mealSlot', 'recipe', 'updatedAt'],
      },
      {
        label: 'Rewards',
        name: 'relatedRewards',
        collection: 'rewards',
        on: 'household',
        defaultColumns: ['name', 'profile', 'starCost', 'updatedAt'],
      },
      {
        label: 'Albums',
        name: 'relatedAlbums',
        collection: 'albums',
        on: 'household',
        defaultColumns: ['name', 'updatedAt'],
      },
    ],
  }),
}
