# Collection Related Tabs (Joins) Design

**Date:** 2026-08-01  
**Status:** Approved

## Goal

In the Payload admin edit view for every collection, show related records via reverse `join` fields. Use tabs: one **Details** tab for existing fields, plus a **separate tab per related collection**.

## Decisions

| Decision | Choice |
|---|---|
| Tab layout | Details + one tab per related collection |
| Join coverage | Every reverse relationship in the schema |
| Create from join | `admin.allowCreate: true` on all joins |
| Implementation | Shared `withRelatedTabs()` helper |
| Leaf collections | Still wrap fields in a Details-only tabs field |
| Out of scope | Frontend UI, IoJobs registration, DB migrations, renaming existing fields |

## Helper API

File: `src/fields/withRelatedTabs.ts`

```ts
withRelatedTabs({
  details: Field[],
  related: Array<{
    label: string
    name: string
    collection: CollectionSlug
    on: string
    defaultColumns?: string[]
  }>
}): Field[]
```

Returns a single `tabs` field:

1. **Details** — `details` fields unchanged  
2. One tab per `related` entry — single `join` with `allowCreate: true`

Empty `related` still produces a Details-only tabs wrapper for consistent admin UX.

Join field names use a `related` prefix (e.g. `relatedProfiles`) to avoid colliding with existing field names.

## Join Map

| Collection | Related tabs (`on` → joined collection) |
|---|---|
| Households | `household` → memberships, profiles, devices, media, synced-calendars, events, tasks, task-completions, star-ledger, lists, list-items, recipes, meal-plans, meal-slots, planned-meals, rewards, albums |
| Users | `user` → memberships, profiles |
| Profiles | `assignees` → events, tasks; `profile` → task-completions, star-ledger, rewards |
| SyncedCalendars | `syncedCalendar` → events |
| Tasks | `task` → task-completions |
| TaskCompletions | `taskCompletion` → star-ledger |
| Rewards | `reward` → star-ledger |
| Lists | `list` → list-items |
| Recipes | `recipe` → planned-meals; `sourceRecipe` → list-items |
| MealPlans | `mealPlan` → meal-slots |
| MealSlots | `mealSlot` → planned-meals |
| PlannedMeals | `sourceMeal` → list-items |
| Albums | `screensaver.albums` → devices |
| Media | `items` → albums |
| Memberships, Devices, Events, ListItems, StarLedger | Details-only |

`IoJobs` is not registered in `payload.config.ts` and is left unchanged.

## Rollout

1. Helper only  
2. Hubs: Households, Users, Profiles  
3. Calendar/tasks: SyncedCalendars, Tasks, TaskCompletions, Rewards, StarLedger  
4. Lists/meals: Lists, Recipes, MealPlans, MealSlots, PlannedMeals, ListItems  
5. Media/devices: Albums, Media, Devices, Memberships, Events  

Joins are virtual — no database migration. After schema field changes, run `pnpm types` (`payload generate:types`).

## Verification

- Admin edit view shows Details + expected related tabs  
- Join lists load related docs  
- Create-from-join works  
- Nested join `screensaver.albums` on Albums works  
- Types generate without errors  
