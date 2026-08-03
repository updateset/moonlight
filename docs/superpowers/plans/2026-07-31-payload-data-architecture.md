# Payload Data Architecture Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Register the full Household-scoped Payload schema from the approved design so the Moonlight calendar web app can store tenancy, calendar, tasks, lists, meals, rewards, media, and I/O job stubs.

**Architecture:** First-class collections with required `household` FKs; shared field factories and access helpers; one device per household; stub `skylight-io` plugin registering `io-jobs` only (no live connectors).

**Tech Stack:** Payload 3.87, Next.js 16, `@payloadcms/db-sqlite`, Vitest integration tests, TypeScript.

## Global Constraints

- Spec: `docs/superpowers/specs/2026-07-31-payload-data-architecture-design.md`
- No Disney fields; no subscription/billing collections
- No multi-device linking; enforce at most one device per household
- No live I/O connectors in phase 1
- Keep imports at top of files (no inline imports)
- Prefer minimal focused files under `src/collections/`, `src/access/`, `src/fields/`, `src/plugins/skylight-io/`
- UUID ids already configured in `payload.config.ts` (`idType: 'uuid'`)
- After schema changes run `pnpm generate:types`
- User rule: pause for human code review after each task before starting the next

## File map

| Path | Responsibility |
| --- | --- |
| `src/fields/household.ts` | Required indexed household relationship factory |
| `src/fields/color.ts` | Shared color text field |
| `src/fields/recurrence.ts` | Shared recurrence group fields |
| `src/access/householdAccess.ts` | Membership-based access helpers |
| `src/collections/Households.ts` | Tenant root |
| `src/collections/Memberships.ts` | User ↔ Household |
| `src/collections/Profiles.ts` | Calendar members |
| `src/collections/Devices.ts` | Settings surface + one-per-household hook |
| `src/collections/Events.ts` | Calendar events |
| `src/collections/SyncedCalendars.ts` | Sync stub |
| `src/collections/Tasks.ts` | Chores & routines |
| `src/collections/TaskCompletions.ts` | Completions + star ledger hook |
| `src/collections/Lists.ts` / `ListItems.ts` | Lists |
| `src/collections/Recipes.ts` / `MealPlans.ts` / `MealSlots.ts` / `PlannedMeals.ts` | Meals |
| `src/collections/Rewards.ts` / `StarLedger.ts` | Rewards |
| `src/collections/Albums.ts` / `Media.ts` | Media |
| `src/collections/IoJobs.ts` | I/O job stub |
| `src/plugins/skylight-io/index.ts` | Stub plugin |
| `src/payload.config.ts` | Register all |
| `tests/int/household-isolation.int.spec.ts` | Isolation + star ledger tests |

---

### Task 1: Shared fields, access helpers, Households, Memberships

**Files:**
- Create: `src/fields/household.ts`, `src/fields/color.ts`, `src/fields/recurrence.ts`
- Create: `src/access/householdAccess.ts`
- Create: `src/collections/Households.ts`, `src/collections/Memberships.ts`
- Modify: `src/payload.config.ts` — register Households, Memberships
- Test: `tests/int/household-isolation.int.spec.ts` (partial — membership create; isolation expands in Task 9)

**Interfaces:**
- Produces: `householdField()`, `colorField()`, `recurrenceFields()`, `authenticated`, `householdContentAccess`, `householdsAccess`, `membershipsAccess`

- [ ] **Step 1: Create field factories**

```ts
// src/fields/household.ts
import type { RelationshipField } from 'payload'

export const householdField = (
  overrides?: Partial<RelationshipField>,
): RelationshipField => ({
  name: 'household',
  type: 'relationship',
  relationTo: 'households',
  required: true,
  index: true,
  ...overrides,
})

// src/fields/color.ts
import type { TextField } from 'payload'

export const colorField = (overrides?: Partial<TextField>): TextField => ({
  name: 'color',
  type: 'text',
  ...overrides,
})

// src/fields/recurrence.ts
import type { Field } from 'payload'

export const recurrenceFields = (): Field => ({
  name: 'recurrence',
  type: 'group',
  fields: [
    {
      name: 'frequency',
      type: 'select',
      options: [
        { label: 'None', value: 'none' },
        { label: 'Daily', value: 'daily' },
        { label: 'Weekly', value: 'weekly' },
        { label: 'Monthly', value: 'monthly' },
      ],
      defaultValue: 'none',
    },
    { name: 'interval', type: 'number', defaultValue: 1, min: 1 },
    { name: 'endDate', type: 'date' },
  ],
})
```

- [ ] **Step 2: Create access helpers**

```ts
// src/access/householdAccess.ts
import type { Access, PayloadRequest } from 'payload'

async function householdIdsForUser(req: PayloadRequest): Promise<string[]> {
  if (!req.user) return []
  const { docs } = await req.payload.find({
    collection: 'memberships',
    where: { user: { equals: req.user.id } },
    depth: 0,
    limit: 200,
    overrideAccess: true,
  })
  return docs.map((m) =>
    typeof m.household === 'string' ? m.household : m.household.id,
  )
}

export const authenticated: Access = ({ req }) => Boolean(req.user)

export const householdsAccess: Access = async ({ req }) => {
  if (!req.user) return false
  const ids = await householdIdsForUser(req)
  if (ids.length === 0) return false
  return { id: { in: ids } }
}

export const householdContentAccess: Access = async ({ req }) => {
  if (!req.user) return false
  const ids = await householdIdsForUser(req)
  if (ids.length === 0) return false
  return { household: { in: ids } }
}

export const membershipsAccess: Access = async ({ req }) => {
  if (!req.user) return false
  const ids = await householdIdsForUser(req)
  if (ids.length === 0) {
    return { user: { equals: req.user.id } }
  }
  return {
    or: [{ user: { equals: req.user.id } }, { household: { in: ids } }],
  }
}
```

- [ ] **Step 3: Create Households and Memberships collections**

```ts
// src/collections/Households.ts
import type { CollectionConfig } from 'payload'
import { authenticated, householdsAccess } from '../access/householdAccess'

export const Households: CollectionConfig = {
  slug: 'households',
  admin: { useAsTitle: 'name' },
  access: {
    create: authenticated,
    read: householdsAccess,
    update: householdsAccess,
    delete: householdsAccess,
  },
  fields: [{ name: 'name', type: 'text', required: true }],
}

// src/collections/Memberships.ts
import type { CollectionConfig } from 'payload'
import { authenticated, membershipsAccess } from '../access/householdAccess'
import { householdField } from '../fields/household'

export const Memberships: CollectionConfig = {
  slug: 'memberships',
  admin: { useAsTitle: 'id' },
  access: {
    create: authenticated,
    read: membershipsAccess,
    update: membershipsAccess,
    delete: membershipsAccess,
  },
  fields: [
    householdField(),
    {
      name: 'user',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      index: true,
    },
    {
      name: 'role',
      type: 'select',
      required: true,
      defaultValue: 'member',
      options: [
        { label: 'Owner', value: 'owner' },
        { label: 'Member', value: 'member' },
      ],
    },
    {
      name: 'inviteStatus',
      type: 'select',
      defaultValue: 'accepted',
      options: [
        { label: 'Pending', value: 'pending' },
        { label: 'Accepted', value: 'accepted' },
      ],
    },
    { name: 'inviteToken', type: 'text', index: true },
  ],
}
```

- [ ] **Step 4: Register in payload.config.ts**

Import `Households` and `Memberships`; add to `collections` array after `Users`.

- [ ] **Step 5: Run generate:types and existing int test**

Run: `pnpm generate:types && pnpm test:int`  
Expected: types include Household/Membership; existing API test still passes.

- [ ] **Step 6: Commit**

```bash
git add src/fields src/access src/collections/Households.ts src/collections/Memberships.ts src/payload.config.ts src/payload-types.ts
git commit -m "feat: add households, memberships, and shared access helpers"
```

**Stop for human review before Task 2.**

---

### Task 2: Profiles and Devices

**Files:**
- Create: `src/collections/Profiles.ts`, `src/collections/Devices.ts`
- Modify: `src/payload.config.ts`

**Interfaces:**
- Consumes: `householdField`, `colorField`, `householdContentAccess`, `authenticated`
- Produces: Profiles, Devices collections; Devices `beforeValidate` rejects second device for same household

- [ ] **Step 1: Profiles collection** — household, name (required), colorField, emoji text, optional user→users, optional starBalance number (default 0)

- [ ] **Step 2: Devices collection** — household, name, uniqueEmail (unique), timezone, location; sleepTime/wakeTime text; parentalLock checkbox; screensaver group: enabled, idleMinutes (number 1–10), albums→albums (hasMany, optional until Albums exist — use relationTo albums; collection registered in Task 7; for Task 2 omit albums field and add in Task 7)

- [ ] **Step 3: One-device-per-household hook** on Devices `beforeValidate`: if create, count devices for household; if ≥1 throw Error

- [ ] **Step 4: Register + `pnpm generate:types` + `pnpm test:int`**

- [ ] **Step 5: Commit** `feat: add profiles and devices collections`

**Stop for human review before Task 3.**

---

### Task 3: Events and SyncedCalendars

**Files:**
- Create: `src/collections/Events.ts`, `src/collections/SyncedCalendars.ts`
- Modify: `src/payload.config.ts`

- [ ] **Step 1: SyncedCalendars** — household, provider select (google|apple|outlook|yahoo|cozi|readdle|public-link|other), label, publicLink, active checkbox default true

- [ ] **Step 2: Events** — household, title, start/end date (required start), allDay, location, colorField, notes textarea, assignees→profiles hasMany, countdownEnabled, source select local|synced|imported default local, externalId, syncedCalendar→synced-calendars

- [ ] **Step 3: filterOptions on assignees** — profiles where household equals sibling household field data

- [ ] **Step 4: Register + generate types + test:int**

- [ ] **Step 5: Commit** `feat: add events and synced-calendars collections`

**Stop for human review before Task 4.**

---

### Task 4: Tasks, TaskCompletions, star ledger hook (ledger collection stub)

**Files:**
- Create: `src/collections/Tasks.ts`, `src/collections/TaskCompletions.ts`, `src/collections/StarLedger.ts` (needed by hook)
- Modify: `src/payload.config.ts`

- [ ] **Step 1: Tasks** — kind chore|routine; title; emoji; description; colorField; assignees→profiles hasMany; recurrenceFields(); admin.condition fields: dueDate/dueTime when kind=chore; timeOfDay morning|afternoon|evening + habitTracking when kind=routine; starValue number

- [ ] **Step 2: StarLedger** — household, profile, delta number required, reason text, taskCompletion→task-completions, reward→rewards (optional; Rewards registered Task 6 — omit reward field until Task 6 or use relationTo rewards and register Rewards empty first)

  Prefer: create StarLedger without reward relation in this task; add reward field in Task 6.

- [ ] **Step 3: TaskCompletions** — household, task, profile, date (day), status complete|skipped|incomplete

- [ ] **Step 4: afterChange hook on TaskCompletions** — when status becomes complete, load task; if starValue > 0 and !context.skipStarLedger, create star-ledger with delta=starValue, update profile starBalance += delta with context skip; pass `req`

- [ ] **Step 5: Register + generate types + test:int**

- [ ] **Step 6: Commit** `feat: add tasks, completions, and star ledger`

**Stop for human review before Task 5.**

---

### Task 5: Lists and ListItems

**Files:**
- Create: `src/collections/Lists.ts`, `src/collections/ListItems.ts`
- Modify: `src/payload.config.ts`

- [ ] **Step 1: Lists** — name, colorField, type grocery|todo|custom

- [ ] **Step 2: ListItems** — list→lists, text, checked checkbox, sourceRecipe→recipes (add in Task 6 if recipes not yet registered — omit until Task 6), sourceMeal→planned-meals (add Task 6)

  Phase for Task 5: list, text, checked only; extend refs in Task 6.

- [ ] **Step 3: Register + generate types + test:int**

- [ ] **Step 4: Commit** `feat: add lists and list-items collections`

**Stop for human review before Task 6.**

---

### Task 6: Recipes, meal planning, Rewards; wire deferred refs

**Files:**
- Create: `Recipes.ts`, `MealPlans.ts`, `MealSlots.ts`, `PlannedMeals.ts`, `Rewards.ts`
- Modify: `ListItems.ts`, `StarLedger.ts`, `Devices.ts` (albums later Task 7), `payload.config.ts`

- [ ] **Step 1: Recipes** — title, category, description, ingredients array {name, quantity, unit}, steps textarea, servings, cookTime, source manual|preloaded|imported|ai

- [ ] **Step 2: MealPlans** — weekStart date required

- [ ] **Step 3: MealSlots** — mealPlan, date, mealType breakfast|lunch|dinner|snack, notes

- [ ] **Step 4: PlannedMeals** — mealSlot, recipe optional, title text optional

- [ ] **Step 5: Rewards** — profile, name, emoji, starCost number required min 1

- [ ] **Step 6: Add ListItems sourceRecipe/sourceMeal; StarLedger reward field**

- [ ] **Step 7: Register + generate types + test:int**

- [ ] **Step 8: Commit** `feat: add meals, recipes, and rewards collections`

**Stop for human review before Task 7.**

---

### Task 7: Media, Albums, IoJobs, skylight-io stub

**Files:**
- Modify: `src/collections/Media.ts`
- Create: `Albums.ts`, `IoJobs.ts`, `src/plugins/skylight-io/index.ts`
- Modify: `Devices.ts` (screensaver.albums), `payload.config.ts`

- [ ] **Step 1: Extend Media** — householdField (required false for legacy uploads OR required true — use required true for new app data; access: householdContentAccess for read/update/delete, authenticated create), caption, mediaKind photo|video; keep alt + upload

- [ ] **Step 2: Albums** — name, items→media hasMany

- [ ] **Step 3: Devices screensaver albums field** hasMany→albums

- [ ] **Step 4: IoJobs** — kind calendar-sync|email-ingest|magic-import|list-export|instacart; status pending|running|succeeded|failed|undone; request json, result json, createdRefs json, undoToken text

- [ ] **Step 5: skylight-io plugin** — `(options?) => (config) => ({ ...config, collections: [...(config.collections||[]), IoJobs] })` OR just export plugin that no-ops if IoJobs already in config — prefer plugin adds IoJobs only if not present

```ts
import type { Config, Plugin } from 'payload'
import { IoJobs } from '../../collections/IoJobs'

export const skylightIoPlugin =
  (): Plugin =>
  (config: Config): Config => ({
    ...config,
    collections: [...(config.collections || []), IoJobs],
  })
```

Register plugin in payload.config; do **not** also manually add IoJobs to collections array.

- [ ] **Step 6: generate types + test:int**

- [ ] **Step 7: Commit** `feat: add media household fields, albums, and skylight-io stub`

**Stop for human review before Task 8.**

---

### Task 8: Integration tests (isolation + star ledger)

**Files:**
- Create: `tests/int/household-isolation.int.spec.ts`

- [ ] **Step 1: Write tests**

```ts
import { getPayload, type Payload } from 'payload'
import config from '@/payload.config'
import { describe, it, beforeAll, expect } from 'vitest'

let payload: Payload

describe('household isolation', () => {
  beforeAll(async () => {
    payload = await getPayload({ config: await config })
  })

  it('user B cannot read household A events', async () => {
    const userA = await payload.create({
      collection: 'users',
      data: { email: `a-${Date.now()}@test.com`, password: 'testtest' },
    })
    const userB = await payload.create({
      collection: 'users',
      data: { email: `b-${Date.now()}@test.com`, password: 'testtest' },
    })
    const householdA = await payload.create({
      collection: 'households',
      data: { name: 'House A' },
      user: userA,
      overrideAccess: false,
    })
    await payload.create({
      collection: 'memberships',
      data: {
        household: householdA.id,
        user: userA.id,
        role: 'owner',
        inviteStatus: 'accepted',
      },
      overrideAccess: true,
    })
    const event = await payload.create({
      collection: 'events',
      data: {
        household: householdA.id,
        title: 'Secret',
        start: new Date().toISOString(),
      },
      overrideAccess: true,
    })

    const found = await payload.find({
      collection: 'events',
      where: { id: { equals: event.id } },
      user: userB,
      overrideAccess: false,
    })
    expect(found.docs).toHaveLength(0)
  })

  it('completing a starred chore credits star ledger', async () => {
    const user = await payload.create({
      collection: 'users',
      data: { email: `c-${Date.now()}@test.com`, password: 'testtest' },
    })
    const household = await payload.create({
      collection: 'households',
      data: { name: 'Stars' },
      overrideAccess: true,
    })
    await payload.create({
      collection: 'memberships',
      data: {
        household: household.id,
        user: user.id,
        role: 'owner',
        inviteStatus: 'accepted',
      },
      overrideAccess: true,
    })
    const profile = await payload.create({
      collection: 'profiles',
      data: { household: household.id, name: 'Kid', starBalance: 0 },
      overrideAccess: true,
    })
    const task = await payload.create({
      collection: 'tasks',
      data: {
        household: household.id,
        kind: 'chore',
        title: 'Clean',
        starValue: 3,
      },
      overrideAccess: true,
    })
    await payload.create({
      collection: 'task-completions',
      data: {
        household: household.id,
        task: task.id,
        profile: profile.id,
        date: new Date().toISOString(),
        status: 'complete',
      },
      overrideAccess: true,
    })
    const ledger = await payload.find({
      collection: 'star-ledger',
      where: { profile: { equals: profile.id } },
      overrideAccess: true,
    })
    expect(ledger.docs.some((d) => d.delta === 3)).toBe(true)
  })
})
```

Note: Household create with `overrideAccess: false` may fail if `householdsAccess` requires existing membership — for bootstrap, create household with `overrideAccess: true` then membership (as in second test). Fix first test similarly: create household with overrideAccess true, then membership for A only.

- [ ] **Step 2: Run** `pnpm test:int` — expect PASS

- [ ] **Step 3: Commit** `test: add household isolation and star ledger integration tests`

**Stop for human review — plan complete.**

---

## Self-review

1. **Spec coverage:** All collections from design file map covered across Tasks 1–7; tests in Task 8 match success criteria.
2. **Placeholders:** None; deferred cross-refs sequenced (albums on devices in Task 7; list item sources in Task 6).
3. **Type consistency:** slugs `households`, `memberships`, `profiles`, `devices`, `events`, `synced-calendars`, `tasks`, `task-completions`, `lists`, `list-items`, `recipes`, `meal-plans`, `meal-slots`, `planned-meals`, `rewards`, `star-ledger`, `albums`, `io-jobs`, `media`, `users`.
