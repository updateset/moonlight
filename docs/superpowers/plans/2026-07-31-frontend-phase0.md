# Frontend Phase 0 Foundations Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship auth, hybrid household onboarding, profiles, stub invites, and an empty display-shell home under `src/app/(frontend)`, backed by `/api/onboard` and a household create-guard.

**Architecture:** Display-first Next.js shell with layout-level Payload auth. Registration creates a user then calls a root Payload endpoint that creates `household` + owner `membership` + default `device`. Profiles are a separate optional step. Invites are copy-paste token links (no email).

**Tech Stack:** Payload 3.87, Next.js 16 App Router, React 19, Vitest integration tests, Playwright e2e, plain CSS (extend existing frontend styles).

**Spec:** `docs/superpowers/specs/2026-07-31-frontend-phase0-design.md`

## Global Constraints

- One household per user in Phase 0; no switcher.
- Display-first shell; auth/onboarding use the same chrome.
- Stub invites only — no email provider.
- No Tailwind / design-system migration in this plan.
- No event CRUD (Phase 1).
- Prefer Payload Local API in Server Components/Actions; REST for browser login/register/onboard where cookies matter.
- Thread `req` through Local API writes inside endpoint handlers for transactions.
- Pause after each task for human code review before starting the next (project preference).

---

## File structure (create / modify)

| Path | Responsibility |
| --- | --- |
| `src/collections/Memberships.ts` | Optional `user` when pending; validate accepted ⇒ user required |
| `src/access/householdAccess.ts` | Only **accepted** memberships grant household IDs |
| `src/hooks/householdCreateGuard.ts` | Auto-set household + reject foreign household on create |
| `src/collections/{Profiles,Devices,Events,...}.ts` | Attach create-guard hook (all household content collections) |
| `src/endpoints/onboard.ts` | `POST /api/onboard` handler |
| `src/payload.config.ts` | Register `endpoints: [onboardEndpoint]` |
| `src/lib/auth/session.ts` | `getSessionUser`, `getActiveHousehold`, redirect helpers |
| `src/lib/auth/actions.ts` | Server actions: login, logout, register+onboard, profiles, invite, accept |
| `src/components/frontend/DisplayShell.tsx` | Frame chrome |
| `src/components/frontend/AuthForm.tsx` | Login/register fields |
| `src/components/frontend/OnboardProfilesForm.tsx` | Onboarding profile rows |
| `src/components/frontend/ProfileChip.tsx` | Chip display |
| `src/components/frontend/EmptyCalendarStage.tsx` | Placeholder calendar plane |
| `src/components/frontend/MembersSettings.tsx` | Profiles CRUD + invite copy |
| `src/components/frontend/InviteAccept.tsx` | Token accept UI |
| `src/app/(frontend)/layout.tsx` | Shell + session bootstrap |
| `src/app/(frontend)/page.tsx` | Empty home |
| `src/app/(frontend)/styles.css` | Display shell styles |
| `src/app/(frontend)/login/page.tsx` | Login |
| `src/app/(frontend)/register/page.tsx` | Register + household name |
| `src/app/(frontend)/onboarding/profiles/page.tsx` | Profiles step |
| `src/app/(frontend)/invite/[token]/page.tsx` | Accept invite |
| `src/app/(frontend)/settings/members/page.tsx` | Members settings |
| `tests/int/onboard.int.spec.ts` | Onboard + create-guard + invite accept |
| `tests/e2e/frontend.e2e.spec.ts` | Replace blank-template assertions |
| `tests/e2e/phase0-onboarding.e2e.spec.ts` | Register → home; invite flow |

**Create-guard attach list** (household content; not `users` / `households` / `memberships`):  
`Profiles`, `Devices`, `Events`, `SyncedCalendars`, `Tasks`, `TaskCompletions`, `StarLedger`, `Lists`, `ListItems`, `Recipes`, `MealPlans`, `MealSlots`, `PlannedMeals`, `Rewards`, `Albums`, `Media`, `IoJobs`.

---

### Task 1: Pending memberships — optional `user`

**Files:**
- Modify: `src/collections/Memberships.ts`
- Test: `tests/int/onboard.int.spec.ts` (create file; first test only)

**Interfaces:**
- Consumes: existing `Memberships` collection
- Produces: pending memberships may omit `user`; accepted memberships require `user`

- [ ] **Step 1: Write the failing test**

Create `tests/int/onboard.int.spec.ts`:

```ts
import { getPayload, type Payload } from 'payload'
import config from '@/payload.config'
import { beforeAll, describe, expect, it } from 'vitest'

let payload: Payload

describe('phase 0 onboard foundations', () => {
  beforeAll(async () => {
    payload = await getPayload({ config: await config })
  })

  it('allows pending membership without user', async () => {
    const stamp = Date.now()
    const owner = await payload.create({
      collection: 'users',
      data: { email: `owner-pending-${stamp}@test.com`, password: 'testtest' },
    })
    const household = await payload.create({
      collection: 'households',
      data: { name: 'Invite House' },
      overrideAccess: true,
    })
    await payload.create({
      collection: 'memberships',
      data: {
        household: household.id,
        user: owner.id,
        role: 'owner',
        inviteStatus: 'accepted',
      },
      overrideAccess: true,
    })

    const pending = await payload.create({
      collection: 'memberships',
      data: {
        household: household.id,
        role: 'member',
        inviteStatus: 'pending',
        inviteToken: `tok-${stamp}`,
      },
      overrideAccess: true,
    })

    expect(pending.inviteStatus).toBe('pending')
    expect(pending.user).toBeFalsy()
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `rtk pnpm test:int -- tests/int/onboard.int.spec.ts`  
Expected: FAIL — `user` is required

- [ ] **Step 3: Make `user` optional with validate**

Replace `src/collections/Memberships.ts` with:

```ts
import type { CollectionConfig } from 'payload'

import { authenticated, membershipsAccess } from '../access/householdAccess'
import { householdField } from '../fields/household'

export const Memberships: CollectionConfig = {
  slug: 'memberships',
  admin: {
    useAsTitle: 'id',
  },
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
      required: false,
      index: true,
      validate: (value, { data }) => {
        const status = data?.inviteStatus ?? 'accepted'
        if (status === 'accepted' && !value) {
          return 'Accepted memberships require a user'
        }
        return true
      },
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
    {
      name: 'inviteToken',
      type: 'text',
      index: true,
    },
  ],
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `rtk pnpm test:int -- tests/int/onboard.int.spec.ts`  
Expected: PASS

- [ ] **Step 5: Commit**

```bash
rtk git add src/collections/Memberships.ts tests/int/onboard.int.spec.ts
rtk git commit -m "feat: allow pending memberships without user"
```

**Review gate:** pause for human review before Task 2.

---

### Task 2: Accepted-only household IDs in access control

**Files:**
- Modify: `src/access/householdAccess.ts`
- Modify: `tests/int/onboard.int.spec.ts`

**Interfaces:**
- Consumes: `memberships` with `inviteStatus`
- Produces: `householdIdsForUser` returns only households from `inviteStatus: accepted` rows that have a `user`

- [ ] **Step 1: Write the failing test**

Append to `tests/int/onboard.int.spec.ts`:

```ts
  it('pending membership does not grant event read access', async () => {
    const stamp = Date.now()
    const owner = await payload.create({
      collection: 'users',
      data: { email: `owner-acc-${stamp}@test.com`, password: 'testtest' },
    })
    const invitee = await payload.create({
      collection: 'users',
      data: { email: `invitee-acc-${stamp}@test.com`, password: 'testtest' },
    })
    const household = await payload.create({
      collection: 'households',
      data: { name: 'Pending Access' },
      overrideAccess: true,
    })
    await payload.create({
      collection: 'memberships',
      data: {
        household: household.id,
        user: owner.id,
        role: 'owner',
        inviteStatus: 'accepted',
      },
      overrideAccess: true,
    })
    await payload.create({
      collection: 'memberships',
      data: {
        household: household.id,
        user: invitee.id,
        role: 'member',
        inviteStatus: 'pending',
        inviteToken: `pending-${stamp}`,
      },
      overrideAccess: true,
    })
    const event = await payload.create({
      collection: 'events',
      data: {
        household: household.id,
        title: 'Private',
        start: new Date().toISOString(),
      },
      overrideAccess: true,
    })

    const found = await payload.find({
      collection: 'events',
      where: { id: { equals: event.id } },
      user: invitee,
      overrideAccess: false,
    })

    expect(found.docs).toHaveLength(0)
  })
```

- [ ] **Step 2: Run test — expect FAIL** (pending currently grants access)

Run: `rtk pnpm test:int -- tests/int/onboard.int.spec.ts`

- [ ] **Step 3: Filter accepted memberships**

In `src/access/householdAccess.ts`, change the `find` `where` to:

```ts
  const { docs } = await req.payload.find({
    collection: 'memberships',
    where: {
      and: [
        { user: { equals: req.user.id } },
        { inviteStatus: { equals: 'accepted' } },
      ],
    },
    depth: 0,
    limit: 200,
    overrideAccess: true,
  })
```

- [ ] **Step 4: Run test — expect PASS**

- [ ] **Step 5: Commit**

```bash
rtk git add src/access/householdAccess.ts tests/int/onboard.int.spec.ts
rtk git commit -m "fix: grant household access only for accepted memberships"
```

**Review gate:** pause for human review before Task 3.

---

### Task 3: Household create-guard hook

**Files:**
- Create: `src/hooks/householdCreateGuard.ts`
- Modify: every household content collection listed above (add `hooks.beforeChange`)
- Modify: `tests/int/onboard.int.spec.ts`

**Interfaces:**
- Consumes: `req.user`, optional `data.household`, user's accepted memberships
- Produces: `householdCreateGuard` — `CollectionBeforeChangeHook` that auto-sets household from sole membership and rejects non-member creates

- [ ] **Step 1: Write the failing test**

```ts
  it('rejects create when user is not a member of target household', async () => {
    const stamp = Date.now()
    const userA = await payload.create({
      collection: 'users',
      data: { email: `guard-a-${stamp}@test.com`, password: 'testtest' },
    })
    const userB = await payload.create({
      collection: 'users',
      data: { email: `guard-b-${stamp}@test.com`, password: 'testtest' },
    })
    const houseA = await payload.create({
      collection: 'households',
      data: { name: 'A' },
      overrideAccess: true,
    })
    const houseB = await payload.create({
      collection: 'households',
      data: { name: 'B' },
      overrideAccess: true,
    })
    await payload.create({
      collection: 'memberships',
      data: {
        household: houseA.id,
        user: userA.id,
        role: 'owner',
        inviteStatus: 'accepted',
      },
      overrideAccess: true,
    })
    await payload.create({
      collection: 'memberships',
      data: {
        household: houseB.id,
        user: userB.id,
        role: 'owner',
        inviteStatus: 'accepted',
      },
      overrideAccess: true,
    })

    await expect(
      payload.create({
        collection: 'profiles',
        data: { household: houseB.id, name: 'Nope' },
        user: userA,
        overrideAccess: false,
      }),
    ).rejects.toThrow()
  })
```

- [ ] **Step 2: Run test — expect FAIL**

- [ ] **Step 3: Implement hook**

Create `src/hooks/householdCreateGuard.ts`:

```ts
import type { CollectionBeforeChangeHook, PayloadRequest } from 'payload'

function relationId(value: unknown): string | undefined {
  if (typeof value === 'string') return value
  if (value && typeof value === 'object' && 'id' in value) {
    return String((value as { id: string | number }).id)
  }
  return undefined
}

async function acceptedHouseholdIds(req: PayloadRequest): Promise<string[]> {
  if (!req.user) return []
  const { docs } = await req.payload.find({
    collection: 'memberships',
    where: {
      and: [
        { user: { equals: req.user.id } },
        { inviteStatus: { equals: 'accepted' } },
      ],
    },
    depth: 0,
    limit: 200,
    overrideAccess: true,
  })
  return docs.map((m) =>
    typeof m.household === 'string' ? m.household : m.household.id,
  )
}

export const householdCreateGuard: CollectionBeforeChangeHook = async ({
  data,
  operation,
  req,
}) => {
  if (operation !== 'create') return data
  if (req.context?.skipHouseholdGuard) return data
  if (!req.user) {
    throw new Error('Authentication required to create household content')
  }

  const ids = await acceptedHouseholdIds(req)
  let householdId = relationId(data?.household)

  if (!householdId && ids.length === 1) {
    householdId = ids[0]
    return { ...data, household: householdId }
  }

  if (!householdId) {
    throw new Error('household is required')
  }

  if (!ids.includes(householdId)) {
    throw new Error('You are not a member of this household')
  }

  return data
}
```

- [ ] **Step 4: Attach hook to each content collection**

For each collection in the attach list, merge:

```ts
import { householdCreateGuard } from '../hooks/householdCreateGuard'

// inside CollectionConfig:
hooks: {
  beforeChange: [
    ...(existingBeforeChangeArrayIfAny),
    householdCreateGuard,
  ],
  // keep any existing beforeValidate / afterChange
},
```

For `TaskCompletions` and `Devices`, preserve existing hooks and append `householdCreateGuard` to `beforeChange` (add `beforeChange` if missing).  
For `Media`, guard still runs; optional household stays optional only when omitted and user has no sole membership — if omitted with one membership, auto-set (desired).

- [ ] **Step 5: Run tests — expect PASS**

Run: `rtk pnpm test:int -- tests/int/onboard.int.spec.ts`  
Also run: `rtk pnpm test:int -- tests/int/household-isolation.int.spec.ts`  
Expected: both PASS

- [ ] **Step 6: Commit**

```bash
rtk git add src/hooks/householdCreateGuard.ts src/collections tests/int/onboard.int.spec.ts
rtk git commit -m "feat: enforce household membership on content create"
```

**Review gate:** pause for human review before Task 4.

---

### Task 4: `POST /api/onboard` endpoint

**Files:**
- Create: `src/endpoints/onboard.ts`
- Modify: `src/payload.config.ts`
- Modify: `tests/int/onboard.int.spec.ts`

**Interfaces:**
- Consumes: authenticated `req.user`, JSON `{ householdName: string }`
- Produces: `{ household, membership, device }` — idempotent if user already has accepted membership

- [ ] **Step 1: Write failing tests**

```ts
  it('onboard creates household, owner membership, and device', async () => {
    const stamp = Date.now()
    const user = await payload.create({
      collection: 'users',
      data: { email: `onboard-${stamp}@test.com`, password: 'testtest' },
    })

    // Simulate endpoint logic via shared helper once extracted;
    // first implement helper `runOnboard` tested here, called by endpoint.
    const { runOnboard } = await import('@/endpoints/onboard')
    const result = await runOnboard({
      payload,
      user,
      householdName: `Family ${stamp}`,
    })

    expect(result.household.name).toBe(`Family ${stamp}`)
    expect(result.membership.role).toBe('owner')
    expect(result.membership.inviteStatus).toBe('accepted')
    expect(result.device.household).toBeTruthy()
    expect(result.device.uniqueEmail).toMatch(/@/)
  })

  it('onboard is idempotent for existing members', async () => {
    const stamp = Date.now()
    const user = await payload.create({
      collection: 'users',
      data: { email: `onboard-idemp-${stamp}@test.com`, password: 'testtest' },
    })
    const { runOnboard } = await import('@/endpoints/onboard')
    const first = await runOnboard({
      payload,
      user,
      householdName: `Once ${stamp}`,
    })
    const second = await runOnboard({
      payload,
      user,
      householdName: `Twice ${stamp}`,
    })
    expect(second.household.id).toBe(first.household.id)
  })
```

- [ ] **Step 2: Run — expect FAIL** (module missing)

- [ ] **Step 3: Implement `runOnboard` + endpoint**

Create `src/endpoints/onboard.ts`:

```ts
import type { Endpoint, Payload, User } from 'payload'
import { APIError } from 'payload'
import { randomBytes } from 'crypto'

type OnboardArgs = {
  payload: Payload
  user: User
  householdName: string
  req?: Parameters<Payload['create']>[0]['req']
}

export async function runOnboard({
  payload,
  user,
  householdName,
  req,
}: OnboardArgs) {
  const existing = await payload.find({
    collection: 'memberships',
    where: {
      and: [
        { user: { equals: user.id } },
        { inviteStatus: { equals: 'accepted' } },
      ],
    },
    depth: 1,
    limit: 1,
    overrideAccess: true,
  })

  if (existing.docs[0]) {
    const membership = existing.docs[0]
    const householdId =
      typeof membership.household === 'string'
        ? membership.household
        : membership.household.id
    const household =
      typeof membership.household === 'object'
        ? membership.household
        : await payload.findByID({
            collection: 'households',
            id: householdId,
            overrideAccess: true,
          })
    const devices = await payload.find({
      collection: 'devices',
      where: { household: { equals: householdId } },
      limit: 1,
      overrideAccess: true,
    })
    return {
      household,
      membership,
      device: devices.docs[0] ?? null,
      created: false,
    }
  }

  const name = householdName?.trim()
  if (!name) {
    throw new APIError('householdName is required', 400)
  }

  const household = await payload.create({
    collection: 'households',
    data: { name },
    overrideAccess: true,
    req,
  })

  const membership = await payload.create({
    collection: 'memberships',
    data: {
      household: household.id,
      user: user.id,
      role: 'owner',
      inviteStatus: 'accepted',
    },
    overrideAccess: true,
    req,
  })

  const emailLocal = randomBytes(8).toString('hex')
  const device = await payload.create({
    collection: 'devices',
    data: {
      household: household.id,
      name: `${name} Calendar`,
      uniqueEmail: `${emailLocal}@import.moonlight.local`,
      timezone: 'America/New_York',
    },
    overrideAccess: true,
    req,
    context: { skipHouseholdGuard: true },
  })

  return { household, membership, device, created: true }
}

export const onboardEndpoint: Endpoint = {
  path: '/onboard',
  method: 'post',
  handler: async (req) => {
    if (!req.user) {
      throw new APIError('Unauthorized', 401)
    }
    const body = (await req.json?.()) as { householdName?: string } | undefined
    const result = await runOnboard({
      payload: req.payload,
      user: req.user as User,
      householdName: body?.householdName ?? '',
      req,
    })
    return Response.json(result)
  },
}
```

Register in `src/payload.config.ts`:

```ts
import { onboardEndpoint } from './endpoints/onboard'

export default buildConfig({
  // ...existing
  endpoints: [onboardEndpoint],
})
```

Fix TypeScript imports as needed (`User` from generated types if Payload export differs — use `import type { User } from './payload-types'`).

- [ ] **Step 4: Run int tests — expect PASS**

Run: `rtk pnpm generate:types && rtk pnpm test:int -- tests/int/onboard.int.spec.ts`

- [ ] **Step 5: Commit**

```bash
rtk git add src/endpoints/onboard.ts src/payload.config.ts src/payload-types.ts tests/int/onboard.int.spec.ts
rtk git commit -m "feat: add idempotent /api/onboard endpoint"
```

**Review gate:** pause for human review before Task 5.

---

### Task 5: Session helpers

**Files:**
- Create: `src/lib/auth/session.ts`

**Interfaces:**
- Produces:
  - `getSessionUser(): Promise<User | null>`
  - `getActiveHousehold(user): Promise<{ household, role, membership } | null>`
  - `requireUser()` / `requireOnboarded()` — redirect via `next/navigation`

- [ ] **Step 1: Implement helpers** (no separate unit test; covered by e2e later)

```ts
import { headers as getHeaders } from 'next/headers.js'
import { redirect } from 'next/navigation'
import { getPayload } from 'payload'
import config from '@/payload.config'
import type { Household, Membership, User } from '@/payload-types'

export async function getSessionUser(): Promise<User | null> {
  const headers = await getHeaders()
  const payload = await getPayload({ config: await config })
  const { user } = await payload.auth({ headers })
  return (user as User) ?? null
}

export async function getActiveHousehold(user: User): Promise<{
  household: Household
  role: Membership['role']
  membership: Membership
} | null> {
  const payload = await getPayload({ config: await config })
  const { docs } = await payload.find({
    collection: 'memberships',
    where: {
      and: [
        { user: { equals: user.id } },
        { inviteStatus: { equals: 'accepted' } },
      ],
    },
    depth: 1,
    limit: 1,
    user,
    overrideAccess: false,
  })
  const membership = docs[0] as Membership | undefined
  if (!membership) return null
  const household =
    typeof membership.household === 'object'
      ? membership.household
      : null
  if (!household) return null
  return { household, role: membership.role, membership }
}

export async function requireUser(): Promise<User> {
  const user = await getSessionUser()
  if (!user) redirect('/login')
  return user
}

export async function requireOnboarded() {
  const user = await requireUser()
  const active = await getActiveHousehold(user)
  if (!active) redirect('/register')
  return { user, ...active }
}
```

- [ ] **Step 2: Commit**

```bash
rtk git add src/lib/auth/session.ts
rtk git commit -m "feat: add frontend session and household helpers"
```

**Review gate:** pause for human review before Task 6.

---

### Task 6: Display shell layout + styles

**Files:**
- Create: `src/components/frontend/DisplayShell.tsx`
- Create: `src/components/frontend/ProfileChip.tsx`
- Create: `src/components/frontend/EmptyCalendarStage.tsx`
- Modify: `src/app/(frontend)/layout.tsx`
- Modify: `src/app/(frontend)/styles.css`
- Modify: `src/app/(frontend)/page.tsx` (minimal placeholder until Task 9 — redirect logic can wait)

**Interfaces:**
- `DisplayShell` props: `{ householdName?: string; profiles?: { id: string; name: string; color?: string | null; emoji?: string | null }[]; children: React.ReactNode }`

- [ ] **Step 1: Implement components + CSS**

`DisplayShell.tsx` — header with household name + date, profile chips row, main stage children.  
`ProfileChip.tsx` — colored chip with optional emoji + name.  
`EmptyCalendarStage.tsx` — full-bleed placeholder with “No events yet”.

Replace layout metadata title to `Moonlight` and wrap children in `DisplayShell` only when appropriate — **auth pages should still use the shell chrome but may pass empty household**. Simplest Phase 0 approach: layout always renders shell frame; pages fill the stage.

Update `styles.css`: landscape-friendly frame, soft atmospheric background (not flat white), large stage area, no card grid dashboard. Avoid purple/cream-terracotta AI clichés per project design rules.

- [ ] **Step 2: Smoke the page in browser** (`pnpm dev`) — shell renders

- [ ] **Step 3: Commit**

```bash
rtk git add src/components/frontend src/app/(frontend)/layout.tsx src/app/(frontend)/styles.css
rtk git commit -m "feat: add display shell chrome for frontend"
```

**Review gate:** pause for human review before Task 7.

---

### Task 7: Login + register + auth actions

**Files:**
- Create: `src/lib/auth/actions.ts`
- Create: `src/components/frontend/AuthForm.tsx`
- Create: `src/app/(frontend)/login/page.tsx`
- Create: `src/app/(frontend)/register/page.tsx`

**Interfaces:**
- `loginAction({ email, password })` → Payload login, redirect `/` or `/register` if no membership
- `registerAction({ email, password, householdName })` → create user → login → `POST /api/onboard` → redirect `/onboarding/profiles`
- `logoutAction()` → logout → `/login`

- [ ] **Step 1: Implement server actions using `@payloadcms/next/auth` `login` / `logout` where available, else REST with cookies**

Prefer:

```ts
'use server'
import { login, logout } from '@payloadcms/next/auth'
import config from '@payload-config' // or @/payload.config — match repo tsconfig paths
```

Check `tsconfig` paths — this repo uses `@/*` → `src/*`. Use:

```ts
import config from '@payload-config'
```

If `@payload-config` is not mapped, use `import config from '@/payload.config'`.

Register flow:

1. `payload.create({ collection: 'users', data: { email, password } })` via Local API from a server action (getPayload).
2. `login({ collection: 'users', config, email, password })`.
3. `fetch` absolute onboard URL is awkward server-side — call `runOnboard` directly from the action instead of HTTP.
4. `redirect('/onboarding/profiles')`.

If session already exists on `/register` with no membership: skip user create; only collect `householdName` and `runOnboard`.

- [ ] **Step 2: Build `AuthForm` client component** with email/password (+ householdName for register) and error display; call server actions.

- [ ] **Step 3: Manual verify** — register new user, confirm DB has household/membership/device

- [ ] **Step 4: Commit**

```bash
rtk git add src/lib/auth/actions.ts src/components/frontend/AuthForm.tsx src/app/(frontend)/login src/app/(frontend)/register
rtk git commit -m "feat: add frontend login and register with onboard"
```

**Review gate:** pause for human review before Task 8.

---

### Task 8: Onboarding profiles step

**Files:**
- Create: `src/components/frontend/OnboardProfilesForm.tsx`
- Create: `src/app/(frontend)/onboarding/profiles/page.tsx`
- Modify: `src/lib/auth/actions.ts` — `createProfilesAction`, `skipProfilesAction`

**Interfaces:**
- Page uses `requireUser` + `getActiveHousehold`; if none → `/register`; if already has profiles, still allow add or continue
- Action creates one or more `profiles` with `user` overrideAccess false (create-guard auto-set household)

- [ ] **Step 1: Implement form** — rows of name/color/emoji; seed one row from email local-part; Continue / Skip

- [ ] **Step 2: Actions redirect to `/`**

- [ ] **Step 3: Manual verify**

- [ ] **Step 4: Commit**

```bash
rtk git add src/components/frontend/OnboardProfilesForm.tsx src/app/(frontend)/onboarding src/lib/auth/actions.ts
rtk git commit -m "feat: add family profiles onboarding step"
```

**Review gate:** pause for human review before Task 9.

---

### Task 9: Empty calendar home

**Files:**
- Modify: `src/app/(frontend)/page.tsx`
- Use: `EmptyCalendarStage`, `ProfileChip`, `requireOnboarded`

- [ ] **Step 1: Implement home**

```tsx
import Link from 'next/link'
import { DisplayShell } from '@/components/frontend/DisplayShell'
import { EmptyCalendarStage } from '@/components/frontend/EmptyCalendarStage'
import { requireOnboarded } from '@/lib/auth/session'
import { getPayload } from 'payload'
import config from '@/payload.config'

export default async function HomePage() {
  const { user, household } = await requireOnboarded()
  const payload = await getPayload({ config: await config })
  const { docs: profiles } = await payload.find({
    collection: 'profiles',
    where: { household: { equals: household.id } },
    limit: 50,
    user,
    overrideAccess: false,
  })

  return (
    <DisplayShell householdName={household.name} profiles={profiles}>
      <EmptyCalendarStage />
      <p className="shell-settings-link">
        <Link href="/settings/members">Family members</Link>
      </p>
    </DisplayShell>
  )
}
```

Adjust if `DisplayShell` is already in layout — then page only renders stage + link (avoid double shell). **Decision locked here:** put `DisplayShell` in the **page** (and other app pages), keep root layout as `<html>/<body>/<main>` only. Update Task 6 if shell was incorrectly placed in layout — move shell into pages.

- [ ] **Step 2: Commit**

```bash
rtk git add src/app/(frontend)/page.tsx src/app/(frontend)/layout.tsx src/components/frontend
rtk git commit -m "feat: add empty calendar home for onboarded users"
```

**Review gate:** pause for human review before Task 10.

---

### Task 10: Members settings + stub invite

**Files:**
- Create: `src/components/frontend/MembersSettings.tsx`
- Create: `src/app/(frontend)/settings/members/page.tsx`
- Modify: `src/lib/auth/actions.ts` — `createProfileAction`, `createInviteAction`

**Interfaces:**
- `createInviteAction`: owner only; creates membership `{ role: 'member', inviteStatus: 'pending', inviteToken: randomBytes(16).hex }`; returns path `/invite/${token}`
- UI shows copyable absolute URL via `window.location.origin`

- [ ] **Step 1: Int test for invite accept prep** (token create)

Append to `tests/int/onboard.int.spec.ts`:

```ts
  it('accepts invite token by binding user', async () => {
    const stamp = Date.now()
    const owner = await payload.create({
      collection: 'users',
      data: { email: `inv-owner-${stamp}@test.com`, password: 'testtest' },
    })
    const invitee = await payload.create({
      collection: 'users',
      data: { email: `inv-join-${stamp}@test.com`, password: 'testtest' },
    })
    const { runOnboard } = await import('@/endpoints/onboard')
    const { household } = await runOnboard({
      payload,
      user: owner,
      householdName: `Invite ${stamp}`,
    })
    const token = `accept-${stamp}`
    const pending = await payload.create({
      collection: 'memberships',
      data: {
        household: household.id,
        role: 'member',
        inviteStatus: 'pending',
        inviteToken: token,
      },
      overrideAccess: true,
    })
    const accepted = await payload.update({
      collection: 'memberships',
      id: pending.id,
      data: { user: invitee.id, inviteStatus: 'accepted' },
      overrideAccess: true,
    })
    expect(accepted.inviteStatus).toBe('accepted')
    const eventsVisible = await payload.find({
      collection: 'profiles',
      user: invitee,
      overrideAccess: false,
    })
    // invitee can query profiles collection (may be empty list but not forbidden)
    expect(eventsVisible).toBeTruthy()
  })
```

- [ ] **Step 2: Implement settings UI + actions**

- [ ] **Step 3: Commit**

```bash
rtk git add src/components/frontend/MembersSettings.tsx src/app/(frontend)/settings src/lib/auth/actions.ts tests/int/onboard.int.spec.ts
rtk git commit -m "feat: add members settings and stub invite links"
```

**Review gate:** pause for human review before Task 11.

---

### Task 11: Invite accept page

**Files:**
- Create: `src/components/frontend/InviteAccept.tsx`
- Create: `src/app/(frontend)/invite/[token]/page.tsx`
- Modify: `src/lib/auth/actions.ts` — `acceptInviteAction(token)`

**Interfaces:**
- If logged out: show login/register links with `?next=/invite/[token]`
- If logged in: `acceptInviteAction` finds membership by token where pending, sets user + accepted (reject if token missing/invalid/already accepted by other user)
- Redirect `/`

- [ ] **Step 1: Implement accept action with conflict checks**

```ts
// Pseudocode locked as behavior:
// find memberships where inviteToken equals token, limit 1
// if none → error
// if accepted && user === current → ok redirect
// if accepted && user !== current → error
// if pending → update user + accepted
```

- [ ] **Step 2: Wire page**

- [ ] **Step 3: Commit**

```bash
rtk git add src/components/frontend/InviteAccept.tsx src/app/(frontend)/invite src/lib/auth/actions.ts
rtk git commit -m "feat: accept household invites by token"
```

**Review gate:** pause for human review before Task 12.

---

### Task 12: E2E coverage + update blank-template test

**Files:**
- Modify: `tests/e2e/frontend.e2e.spec.ts`
- Create: `tests/e2e/phase0-onboarding.e2e.spec.ts`

- [ ] **Step 1: Replace homepage test**

```ts
import { test, expect } from '@playwright/test'

test.describe('Frontend auth gate', () => {
  test('redirects anonymous users to login', async ({ page }) => {
    await page.goto('http://localhost:3000/')
    await expect(page).toHaveURL(/\/login/)
  })
})
```

- [ ] **Step 2: Onboarding e2e**

```ts
import { test, expect } from '@playwright/test'

test.describe('Phase 0 onboarding', () => {
  test('register through profiles to home', async ({ page }) => {
    const stamp = Date.now()
    const email = `e2e-${stamp}@test.com`
    await page.goto('http://localhost:3000/register')
    await page.getByLabel(/email/i).fill(email)
    await page.getByLabel(/password/i).fill('testtest')
    await page.getByLabel(/household/i).fill(`E2E House ${stamp}`)
    await page.getByRole('button', { name: /create|register|sign up/i }).click()
    await expect(page).toHaveURL(/onboarding\/profiles/)
    await page.getByLabel(/name/i).first().fill('Alex')
    await page.getByRole('button', { name: /continue/i }).click()
    await expect(page).toHaveURL('http://localhost:3000/')
    await expect(page.getByText(`E2E House ${stamp}`)).toBeVisible()
    await expect(page.getByText('Alex')).toBeVisible()
  })
})
```

Adjust selectors to match the labels implemented in Tasks 7–9.

- [ ] **Step 3: Run e2e**

Run: `rtk pnpm test:e2e`  
Expected: PASS (dev server via playwright webServer)

- [ ] **Step 4: Commit**

```bash
rtk git add tests/e2e/frontend.e2e.spec.ts tests/e2e/phase0-onboarding.e2e.spec.ts
rtk git commit -m "test: cover phase 0 register and auth gate in e2e"
```

---

## Self-review checklist (plan author)

1. **Spec coverage:** Roadmap is documentation-only (done in spec). Phase 0 routes, onboard API, create-guard, optional pending user, stub invites, display shell, profiles step, tests — each maps to a task.
2. **Placeholders:** No TBD steps; Task 6/7 note path-alias/`DisplayShell` placement explicitly.
3. **Types:** `runOnboard` return shape reused by actions; session helpers use `User` / `Household` / `Membership` from `payload-types`.

---

## Execution handoff

Plan complete and saved to `docs/superpowers/plans/2026-07-31-frontend-phase0.md`. Two execution options:

**1. Subagent-Driven (recommended)** — dispatch a fresh subagent per task, review between tasks, fast iteration  

**2. Inline Execution** — execute tasks in this session using executing-plans, with checkpoints for review  

Which approach?
