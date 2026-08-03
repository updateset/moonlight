# Household People Hub Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make family profiles and household invite/access management discoverable from the main UI, with a complete people hub so users never need Payload admin for day-to-day member ops.

**Architecture:** Add a Settings menu to `DisplayShell` that links to `/settings/members`. Extend that page to load memberships and show a Shared access section. Add owner-only `revokeInviteAction` / `removeMemberAction` following existing auth action patterns.

**Tech Stack:** Next.js App Router, React client components, Payload Local API, existing `src/lib/auth/*` session/actions, frontend CSS in `styles.css`

## Global Constraints

- Product UI must not link to `/admin`
- Settings menu is the primary entry to Family & invites; remove the orphan home-page link
- Profiles = display faces; Memberships = login access — keep copy clear
- Owner-only: create invite, revoke pending, remove members
- All accepted members: view roster, manage profiles
- Last-owner guards on remove
- No schema/migration changes; no email invites
- Do not commit unless the user explicitly asks
- Match existing patterns in `MembersSettings.tsx`, `actions.ts`, `DisplayShell.tsx`

## File map

| File | Responsibility |
|---|---|
| `src/components/frontend/SettingsMenu.tsx` | Client header Settings dropdown |
| `src/components/frontend/DisplayShell.tsx` | Mount Settings menu in header |
| `src/app/(frontend)/page.tsx` | Remove orphan Family members link |
| `src/app/(frontend)/settings/members/page.tsx` | Load memberships; pass to UI; back link |
| `src/lib/auth/actions.ts` | `revokeInviteAction`, `removeMemberAction` |
| `src/components/frontend/MembersSettings.tsx` | Profiles + Shared access UI |
| `src/app/(frontend)/styles.css` | Menu + access section styles |
| `tests/int/membership-actions.int.spec.ts` | Owner/guard tests for revoke/remove |

---

### Task 1: Settings menu + navigation linkages

**Files:**
- Create: `src/components/frontend/SettingsMenu.tsx`
- Modify: `src/components/frontend/DisplayShell.tsx`
- Modify: `src/app/(frontend)/page.tsx`
- Modify: `src/app/(frontend)/styles.css` (menu styles)
- Modify: `src/app/(frontend)/settings/members/page.tsx` (Back to calendar only in this task; membership load is Task 3)

**Interfaces:**
- Produces: `<SettingsMenu />` client component
- Produces: `DisplayShell` always shows Settings in header

- [ ] **Step 1: Create `SettingsMenu.tsx`**

```tsx
'use client'

import Link from 'next/link'
import { useEffect, useId, useRef, useState } from 'react'

export function SettingsMenu() {
  const [open, setOpen] = useState(false)
  const menuId = useId()
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  return (
    <div className="settings-menu" ref={rootRef}>
      <button
        type="button"
        className="settings-menu__trigger"
        aria-expanded={open}
        aria-controls={menuId}
        aria-haspopup="menu"
        onClick={() => setOpen((value) => !value)}
      >
        Settings
      </button>
      {open ? (
        <ul id={menuId} className="settings-menu__list" role="menu">
          <li role="none">
            <Link
              role="menuitem"
              href="/settings/members"
              className="settings-menu__item"
              onClick={() => setOpen(false)}
            >
              Family & invites
            </Link>
          </li>
        </ul>
      ) : null}
    </div>
  )
}
```

- [ ] **Step 2: Mount in `DisplayShell` header**

Import `SettingsMenu`. Place it in the header after the date (or in a header actions group):

```tsx
<header className="display-shell__header">
  <div className="display-shell__title-group">
    <p className="display-shell__kicker">Family Calendar</p>
    <h1>{title}</h1>
  </div>
  <div className="display-shell__header-actions">
    <p className="display-shell__date">{dateLabel}</p>
    <SettingsMenu />
  </div>
</header>
```

- [ ] **Step 3: CSS for menu + header actions**

Add to `styles.css` near `.display-shell__header`:

```css
.display-shell__header-actions {
  display: flex;
  align-items: center;
  gap: 1rem;
}

.settings-menu {
  position: relative;
}

.settings-menu__trigger {
  border: 1px solid color-mix(in srgb, currentColor 25%, transparent);
  background: transparent;
  color: inherit;
  padding: 0.4rem 0.75rem;
  border-radius: 0.5rem;
  cursor: pointer;
  font: inherit;
}

.settings-menu__list {
  position: absolute;
  right: 0;
  top: calc(100% + 0.35rem);
  margin: 0;
  padding: 0.35rem;
  list-style: none;
  min-width: 12rem;
  background: var(--auth-card-bg, #fff);
  color: var(--auth-card-fg, #1a1a1a);
  border-radius: 0.5rem;
  box-shadow: 0 8px 24px color-mix(in srgb, #000 18%, transparent);
  z-index: 20;
}

.settings-menu__item {
  display: block;
  padding: 0.55rem 0.75rem;
  text-decoration: none;
  color: inherit;
  border-radius: 0.35rem;
}

.settings-menu__item:hover,
.settings-menu__item:focus-visible {
  background: color-mix(in srgb, currentColor 8%, transparent);
}
```

Reuse existing CSS variables if present; otherwise the fallbacks above are fine. Match nearby auth/display tokens if they already exist.

- [ ] **Step 4: Remove orphan home link**

In `src/app/(frontend)/page.tsx`, remove the `Link` import if unused and delete:

```tsx
<p className="auth-card__alternate">
  <Link href="/settings/members">Family members</Link>
</p>
```

- [ ] **Step 5: Add Back to calendar on members page**

In `settings/members/page.tsx`, wrap content:

```tsx
<div className="auth-stage">
  <p className="auth-card__alternate">
    <Link href="/">Back to calendar</Link>
  </p>
  <MembersSettings ... />
</div>
```

Import `Link` from `next/link`.

- [ ] **Step 6: Smoke-check**

Run: `rtk pnpm exec tsc --noEmit` (or project’s typecheck script). Expected: no errors from these files.

- [ ] **Step 7: Do not commit** (unless user asked)

---

### Task 2: `revokeInviteAction` + `removeMemberAction`

**Files:**
- Modify: `src/lib/auth/actions.ts`
- Create: `tests/int/membership-actions.int.spec.ts`

**Interfaces:**
- Consumes: `getSessionUser`, `getActiveHousehold`, Payload memberships collection
- Produces:

```ts
export async function revokeInviteAction(
  membershipId: string,
): Promise<{ error: string } | void>

export async function removeMemberAction(
  membershipId: string,
): Promise<{ error: string } | void>
```

Both revalidate `/` and `/settings/members` on success.

- [ ] **Step 1: Write failing integration tests**

Follow patterns in `tests/int/household-isolation.int.spec.ts` and `tests/int/onboard.int.spec.ts` for Payload test setup.

```ts
import { describe, expect, it } from 'vitest'
// use the same payload/test helpers as existing int tests

describe('membership access actions', () => {
  it('owner can revoke a pending invite in their household', async () => {
    // create household + owner + pending membership
    // call revokeInviteAction as owner (or exercise equivalent local API path the action uses)
    // assert pending membership deleted
  })

  it('non-owner cannot revoke invites', async () => {
    // expect error: Only owners can…
  })

  it('owner cannot remove the last owner', async () => {
    // expect error: Households need at least one owner.
  })

  it('owner can remove an accepted member', async () => {
    // assert membership deleted
  })
})
```

If calling server actions directly is awkward in int tests (redirect/session), extract small helpers used by the actions (e.g. `assertOwnerCanMutateMembership`) **only if needed**; prefer testing via Payload + duplicated guard logic only as last resort. Preferred: invoke the actions with a test session pattern already used in the repo. If none exists, test the guard logic by exporting pure helpers:

```ts
export function canRemoveMembership(args: {
  actorRole: 'owner' | 'member'
  target: { role: 'owner' | 'member'; inviteStatus: 'pending' | 'accepted'; id: string }
  ownerCount: number
  actorMembershipId: string
}): string | null {
  if (args.actorRole !== 'owner') return 'Only owners can remove members.'
  if (args.target.inviteStatus !== 'accepted') return 'Member not found.'
  if (args.target.role === 'owner' && args.ownerCount <= 1) {
    return 'Households need at least one owner.'
  }
  if (args.target.id === args.actorMembershipId && args.target.role === 'owner' && args.ownerCount <= 1) {
    return 'Households need at least one owner.'
  }
  return null
}
```

Keep helpers minimal; put them in `src/lib/auth/membershipGuards.ts` if extracted.

- [ ] **Step 2: Run tests — expect fail**

Run: `rtk pnpm exec vitest run tests/int/membership-actions.int.spec.ts`  
Expected: FAIL (actions/helpers missing)

- [ ] **Step 3: Implement actions**

Append to `actions.ts` (mirror `createInviteAction` style):

```ts
export async function revokeInviteAction(
  membershipId: string,
): Promise<{ error: string } | void> {
  const user = await getSessionUser()
  if (!user) redirect('/login')

  const active = await getActiveHousehold(user)
  if (!active) redirect('/register')
  if (active.role !== 'owner') {
    return { error: 'Only owners can revoke invites.' }
  }

  const id = membershipId.trim()
  if (!id) return { error: 'Member not found.' }

  try {
    const payload = await getPayload({ config })
    const membership = await payload.findByID({
      collection: 'memberships',
      id,
      depth: 0,
      user,
      overrideAccess: false,
    })

    const householdId =
      typeof membership.household === 'object'
        ? membership.household.id
        : membership.household

    if (householdId !== active.household.id || membership.inviteStatus !== 'pending') {
      return { error: 'Member not found.' }
    }

    await payload.delete({
      collection: 'memberships',
      id,
      user,
      overrideAccess: false,
    })
  } catch (error) {
    return { error: messageFromError(error, 'Unable to revoke invite.') }
  }

  revalidatePath('/')
  revalidatePath('/settings/members')
}

export async function removeMemberAction(
  membershipId: string,
): Promise<{ error: string } | void> {
  const user = await getSessionUser()
  if (!user) redirect('/login')

  const active = await getActiveHousehold(user)
  if (!active) redirect('/register')
  if (active.role !== 'owner') {
    return { error: 'Only owners can remove members.' }
  }

  const id = membershipId.trim()
  if (!id) return { error: 'Member not found.' }

  try {
    const payload = await getPayload({ config })
    const membership = await payload.findByID({
      collection: 'memberships',
      id,
      depth: 0,
      user,
      overrideAccess: false,
    })

    const householdId =
      typeof membership.household === 'object'
        ? membership.household.id
        : membership.household

    if (householdId !== active.household.id || membership.inviteStatus !== 'accepted') {
      return { error: 'Member not found.' }
    }

    if (membership.role === 'owner') {
      const { totalDocs: ownerCount } = await payload.count({
        collection: 'memberships',
        where: {
          and: [
            { household: { equals: active.household.id } },
            { inviteStatus: { equals: 'accepted' } },
            { role: { equals: 'owner' } },
          ],
        },
        user,
        overrideAccess: false,
      })
      if (ownerCount <= 1) {
        return { error: 'Households need at least one owner.' }
      }
    }

    await payload.delete({
      collection: 'memberships',
      id,
      user,
      overrideAccess: false,
    })
  } catch (error) {
    return { error: messageFromError(error, 'Unable to remove member.') }
  }

  revalidatePath('/')
  revalidatePath('/settings/members')
}
```

Verify `payload.count` exists in this Payload version; if not, use `find` with `limit: 0` / `pagination: false` and `totalDocs`.

- [ ] **Step 4: Run tests — expect pass**

Run: `rtk pnpm exec vitest run tests/int/membership-actions.int.spec.ts`  
Expected: PASS

- [ ] **Step 5: Do not commit**

---

### Task 3: People hub — load memberships + Shared access UI

**Files:**
- Modify: `src/app/(frontend)/settings/members/page.tsx`
- Modify: `src/components/frontend/MembersSettings.tsx`
- Modify: `src/app/(frontend)/styles.css`

**Interfaces:**
- Consumes: `revokeInviteAction`, `removeMemberAction`, `createInviteAction`
- Membership row shape:

```ts
type MembershipRow = {
  id: string
  role: 'owner' | 'member'
  inviteStatus: 'pending' | 'accepted'
  email: string | null
}
```

- [ ] **Step 1: Load memberships in page**

```ts
const { docs: memberships } = await payload.find({
  collection: 'memberships',
  where: { household: { equals: household.id } },
  depth: 1,
  limit: 100,
  sort: '-createdAt',
  user,
  overrideAccess: false,
})

const membershipRows = memberships.map((m) => ({
  id: String(m.id),
  role: m.role,
  inviteStatus: m.inviteStatus ?? 'accepted',
  email:
    typeof m.user === 'object' && m.user && 'email' in m.user
      ? (m.user.email as string)
      : null,
}))
```

Pass `memberships={membershipRows}` into `MembersSettings`. Keep Back to calendar from Task 1.

- [ ] **Step 2: Extend `MembersSettings`**

Update props:

```ts
type MembersSettingsProps = {
  role: 'owner' | 'member'
  profiles: Profile[]
  memberships: MembershipRow[]
}
```

Update heading copy:

- Title: `Family & invites`
- Profiles blurb: profiles are calendar faces, not login accounts
- Add Shared access section below profiles

Shared access structure:

1. Accepted list: email or “Unknown user”, role badge
2. Pending list: “Invite pending” + (owner) Revoke button
3. Owner invite form (existing create/copy UI) moved into this section
4. If `role !== 'owner'`: `<p>Ask an owner to invite or remove account access.</p>`
5. Owner remove button on accepted `member` rows (not on self if only owner — button may still show for other owners when `ownerCount > 1`; simplest: show Remove only when `role === 'member'` on the target row)

Wire revoke/remove with `useActionState` like profile delete:

```ts
const result = await revokeInviteAction(formData.get('membershipId') as string)
```

Or pass string from hidden input via form action wrapper.

- [ ] **Step 3: Styles**

Add classes for access list, role badges, section spacing — reuse `.members-settings-*` patterns; avoid new visual system.

- [ ] **Step 4: Typecheck**

Run: `rtk pnpm exec tsc --noEmit`  
Expected: clean for touched files

- [ ] **Step 5: Do not commit**

---

### Task 4: Verification pass

**Files:** none new (fix only)

- [ ] **Step 1: Run int tests**

`rtk pnpm exec vitest run tests/int/membership-actions.int.spec.ts tests/int/household-isolation.int.spec.ts`

Expected: pass

- [ ] **Step 2: Manual checklist against spec**

Walk smoke items 1–8 from the design spec if a dev server is available; otherwise note what was automated vs manual.

- [ ] **Step 3: Report completion**

Summarize files changed and remaining manual checks.

---

## Spec coverage

| Spec requirement | Task |
|---|---|
| Settings menu in DisplayShell | 1 |
| Family & invites link | 1 |
| Back to calendar | 1 |
| Remove orphan home link | 1 |
| No admin links | 1 (implicit) |
| Profiles section + clarifying copy | 3 |
| Shared access roster | 3 |
| Create/copy invite (owners) | 3 (reuse) |
| Revoke pending | 2 + 3 |
| Remove member + last-owner guard | 2 + 3 |
| Member read-only access + note | 3 |
| Tests for guards | 2 + 4 |
