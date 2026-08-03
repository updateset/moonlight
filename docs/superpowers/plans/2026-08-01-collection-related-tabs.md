# Collection Related Tabs Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Payload admin tabs + reverse join fields so every collection edit view shows related records in dedicated tabs.

**Architecture:** A shared `withRelatedTabs()` helper wraps each collection’s existing fields in a Details tab and appends one join tab per reverse relationship. Collections are updated in reviewable batches; joins are virtual (no DB migration).

**Tech Stack:** Payload CMS 3.x, TypeScript, existing `src/collections/*` and `src/fields/*`

## Global Constraints

- Tab layout: Details + one tab per related collection (never a single stacked Related tab)
- Coverage: every reverse relationship from the approved join map
- All joins: `admin.allowCreate: true`
- Join field names: `related` + PascalCase collection label (e.g. `relatedProfiles`)
- Do not change access control, hooks, or forward relationship fields
- Do not register or modify `IoJobs`
- Pause for user code review after each task before starting the next
- Do not commit unless the user explicitly asks

---

### Task 1: `withRelatedTabs` helper

**Files:**
- Create: `src/fields/withRelatedTabs.ts`

**Interfaces:**
- Produces: `withRelatedTabs({ details, related }) => Field[]`

- [ ] **Step 1: Create the helper**

```ts
import type { CollectionSlug, Field, Tab } from 'payload'

export type RelatedJoinConfig = {
  label: string
  name: string
  collection: CollectionSlug | CollectionSlug[]
  on: string
  defaultColumns?: string[]
}

export type WithRelatedTabsArgs = {
  details: Field[]
  related?: RelatedJoinConfig[]
}

export const withRelatedTabs = ({
  details,
  related = [],
}: WithRelatedTabsArgs): Field[] => {
  const relatedTabs: Tab[] = related.map((join) => ({
    label: join.label,
    fields: [
      {
        name: join.name,
        type: 'join',
        collection: join.collection,
        on: join.on,
        admin: {
          allowCreate: true,
          ...(join.defaultColumns
            ? { defaultColumns: join.defaultColumns }
            : {}),
        },
      },
    ],
  }))

  return [
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Details',
          fields: details,
        },
        ...relatedTabs,
      ],
    },
  ]
}
```

- [ ] **Step 2: Typecheck the new file**

Run: `rtk pnpm exec tsc --noEmit -p tsconfig.json 2>&1 | head -50`  
Expected: no errors referencing `withRelatedTabs.ts` (project may have unrelated errors — ignore those)

- [ ] **Step 3: Pause for user review**

Stop. Show the helper file path and wait for approval before Task 2.

---

### Task 2: Hubs — Households, Users, Profiles

**Files:**
- Modify: `src/collections/Households.ts`
- Modify: `src/collections/Users.ts`
- Modify: `src/collections/Profiles.ts`

**Interfaces:**
- Consumes: `withRelatedTabs` from `../fields/withRelatedTabs`

- [ ] **Step 1: Update Households**

Wrap existing fields; add every household reverse join:

```ts
import { withRelatedTabs } from '../fields/withRelatedTabs'

// fields:
fields: withRelatedTabs({
  details: [
    {
      name: 'name',
      type: 'text',
      required: true,
    },
  ],
  related: [
    { label: 'Memberships', name: 'relatedMemberships', collection: 'memberships', on: 'household', defaultColumns: ['user', 'role', 'updatedAt'] },
    { label: 'Profiles', name: 'relatedProfiles', collection: 'profiles', on: 'household', defaultColumns: ['name', 'color', 'updatedAt'] },
    { label: 'Devices', name: 'relatedDevices', collection: 'devices', on: 'household', defaultColumns: ['name', 'uniqueEmail', 'updatedAt'] },
    { label: 'Media', name: 'relatedMedia', collection: 'media', on: 'household' },
    { label: 'Synced Calendars', name: 'relatedSyncedCalendars', collection: 'synced-calendars', on: 'household', defaultColumns: ['label', 'provider', 'active', 'updatedAt'] },
    { label: 'Events', name: 'relatedEvents', collection: 'events', on: 'household', defaultColumns: ['title', 'start', 'source', 'updatedAt'] },
    { label: 'Tasks', name: 'relatedTasks', collection: 'tasks', on: 'household', defaultColumns: ['title', 'kind', 'starValue', 'updatedAt'] },
    { label: 'Task Completions', name: 'relatedTaskCompletions', collection: 'task-completions', on: 'household', defaultColumns: ['task', 'profile', 'date', 'status'] },
    { label: 'Star Ledger', name: 'relatedStarLedger', collection: 'star-ledger', on: 'household', defaultColumns: ['profile', 'delta', 'reason', 'createdAt'] },
    { label: 'Lists', name: 'relatedLists', collection: 'lists', on: 'household', defaultColumns: ['name', 'type', 'updatedAt'] },
    { label: 'List Items', name: 'relatedListItems', collection: 'list-items', on: 'household', defaultColumns: ['text', 'list', 'checked', 'updatedAt'] },
    { label: 'Recipes', name: 'relatedRecipes', collection: 'recipes', on: 'household', defaultColumns: ['title', 'category', 'source', 'updatedAt'] },
    { label: 'Meal Plans', name: 'relatedMealPlans', collection: 'meal-plans', on: 'household', defaultColumns: ['weekStart', 'updatedAt'] },
    { label: 'Meal Slots', name: 'relatedMealSlots', collection: 'meal-slots', on: 'household', defaultColumns: ['date', 'mealType', 'mealPlan', 'updatedAt'] },
    { label: 'Planned Meals', name: 'relatedPlannedMeals', collection: 'planned-meals', on: 'household', defaultColumns: ['title', 'mealSlot', 'recipe', 'updatedAt'] },
    { label: 'Rewards', name: 'relatedRewards', collection: 'rewards', on: 'household', defaultColumns: ['name', 'profile', 'starCost', 'updatedAt'] },
    { label: 'Albums', name: 'relatedAlbums', collection: 'albums', on: 'household', defaultColumns: ['name', 'updatedAt'] },
  ],
}),
```

- [ ] **Step 2: Update Users**

```ts
import { withRelatedTabs } from '../fields/withRelatedTabs'

fields: withRelatedTabs({
  details: [
    // Email added by default
    // Add more fields as needed
  ],
  related: [
    { label: 'Memberships', name: 'relatedMemberships', collection: 'memberships', on: 'user', defaultColumns: ['household', 'role', 'updatedAt'] },
    { label: 'Profiles', name: 'relatedProfiles', collection: 'profiles', on: 'user', defaultColumns: ['name', 'household', 'updatedAt'] },
  ],
}),
```

- [ ] **Step 3: Update Profiles**

Keep all existing detail fields (including `householdField()`, name, emoji, color, user, starBalance). Add joins:

```ts
related: [
  { label: 'Events', name: 'relatedEvents', collection: 'events', on: 'assignees', defaultColumns: ['title', 'start', 'household', 'updatedAt'] },
  { label: 'Tasks', name: 'relatedTasks', collection: 'tasks', on: 'assignees', defaultColumns: ['title', 'kind', 'household', 'updatedAt'] },
  { label: 'Task Completions', name: 'relatedTaskCompletions', collection: 'task-completions', on: 'profile', defaultColumns: ['task', 'date', 'status', 'updatedAt'] },
  { label: 'Star Ledger', name: 'relatedStarLedger', collection: 'star-ledger', on: 'profile', defaultColumns: ['delta', 'reason', 'createdAt'] },
  { label: 'Rewards', name: 'relatedRewards', collection: 'rewards', on: 'profile', defaultColumns: ['name', 'starCost', 'updatedAt'] },
],
```

- [ ] **Step 4: Generate types**

Run: `rtk pnpm types`  
Expected: success; `payload-types.ts` includes new join fields on Household, User, Profile

- [ ] **Step 5: Pause for user review**

---

### Task 3: Calendar / tasks cluster

**Files:**
- Modify: `src/collections/SyncedCalendars.ts`
- Modify: `src/collections/Tasks.ts`
- Modify: `src/collections/TaskCompletions.ts`
- Modify: `src/collections/Rewards.ts`
- Modify: `src/collections/StarLedger.ts`

- [ ] **Step 1: SyncedCalendars** — wrap details; related: Events on `syncedCalendar`
- [ ] **Step 2: Tasks** — wrap details; related: Task Completions on `task`
- [ ] **Step 3: TaskCompletions** — wrap details; related: Star Ledger on `taskCompletion`
- [ ] **Step 4: Rewards** — wrap details; related: Star Ledger on `reward`
- [ ] **Step 5: StarLedger** — Details-only wrapper (`related: []` or omit)
- [ ] **Step 6: `rtk pnpm types`** then pause for review

Exact join configs:

```ts
// SyncedCalendars
{ label: 'Events', name: 'relatedEvents', collection: 'events', on: 'syncedCalendar', defaultColumns: ['title', 'start', 'source', 'updatedAt'] }

// Tasks
{ label: 'Task Completions', name: 'relatedTaskCompletions', collection: 'task-completions', on: 'task', defaultColumns: ['profile', 'date', 'status', 'updatedAt'] }

// TaskCompletions
{ label: 'Star Ledger', name: 'relatedStarLedger', collection: 'star-ledger', on: 'taskCompletion', defaultColumns: ['profile', 'delta', 'reason', 'createdAt'] }

// Rewards
{ label: 'Star Ledger', name: 'relatedStarLedger', collection: 'star-ledger', on: 'reward', defaultColumns: ['profile', 'delta', 'reason', 'createdAt'] }
```

---

### Task 4: Lists / meals cluster

**Files:**
- Modify: `src/collections/Lists.ts`
- Modify: `src/collections/Recipes.ts`
- Modify: `src/collections/MealPlans.ts`
- Modify: `src/collections/MealSlots.ts`
- Modify: `src/collections/PlannedMeals.ts`
- Modify: `src/collections/ListItems.ts`

```ts
// Lists
{ label: 'List Items', name: 'relatedListItems', collection: 'list-items', on: 'list', defaultColumns: ['text', 'checked', 'updatedAt'] }

// Recipes
{ label: 'Planned Meals', name: 'relatedPlannedMeals', collection: 'planned-meals', on: 'recipe', defaultColumns: ['title', 'mealSlot', 'updatedAt'] },
{ label: 'List Items', name: 'relatedListItems', collection: 'list-items', on: 'sourceRecipe', defaultColumns: ['text', 'list', 'checked', 'updatedAt'] }

// MealPlans
{ label: 'MealSlots', name: 'relatedMealSlots', collection: 'meal-slots', on: 'mealPlan', defaultColumns: ['date', 'mealType', 'updatedAt'] }

// MealSlots
{ label: 'Planned Meals', name: 'relatedPlannedMeals', collection: 'planned-meals', on: 'mealSlot', defaultColumns: ['title', 'recipe', 'updatedAt'] }

// PlannedMeals
{ label: 'List Items', name: 'relatedListItems', collection: 'list-items', on: 'sourceMeal', defaultColumns: ['text', 'list', 'checked', 'updatedAt'] }

// ListItems — Details-only
```

- [ ] Wrap each file with `withRelatedTabs` using the configs above
- [ ] `rtk pnpm types` then pause for review

---

### Task 5: Media / devices + remaining Details-only

**Files:**
- Modify: `src/collections/Albums.ts`
- Modify: `src/collections/Media.ts`
- Modify: `src/collections/Devices.ts`
- Modify: `src/collections/Memberships.ts`
- Modify: `src/collections/Events.ts`

```ts
// Albums
{ label: 'Devices', name: 'relatedDevices', collection: 'devices', on: 'screensaver.albums', defaultColumns: ['name', 'household', 'uniqueEmail', 'updatedAt'] }

// Media
{ label: 'Albums', name: 'relatedAlbums', collection: 'albums', on: 'items', defaultColumns: ['name', 'household', 'updatedAt'] }

// Devices, Memberships, Events — Details-only
```

- [ ] Wrap each file
- [ ] `rtk pnpm types`
- [ ] Spot-check admin: Households (many tabs), Profiles (assignees joins), Albums (nested `screensaver.albums`), Lists (list items)
- [ ] Pause for final review

---

## Spec Coverage Checklist

| Spec requirement | Task |
|---|---|
| `withRelatedTabs` helper | 1 |
| Details + per-collection tabs | 1–5 |
| Full join map | 2–5 |
| `allowCreate: true` | 1 (helper default) |
| Leaf Details-only wrappers | 3 (StarLedger), 4 (ListItems), 5 (Devices, Memberships, Events) |
| Skip IoJobs | Global constraint |
| generate types | 2–5 |
| Nested screensaver.albums | 5 |
