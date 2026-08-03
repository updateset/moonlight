# Household People Hub — Design

**Date:** 2026-08-01  
**Status:** Approved for implementation

## Problem

Household profile management and invite/share-access already exist at `/settings/members` and `/invite/[token]`, but the main UI barely links to them. Normal users should never need the Payload admin panel for family or invite operations. Interfaces must link clearly to one another.

## Goals

- Discoverable **Settings** entry on the main display shell
- One **Family & invites** hub at `/settings/members` covering profiles and account access
- Owners can invite (link), revoke pending invites, and remove members
- Members can view the access roster and manage profiles
- Clear navigation between calendar ↔ hub ↔ invite accept flow
- No product links into `/admin`

## Non-goals

- Email invites
- Role promotion / demotion UI
- Multi-household switcher
- Payload admin changes
- Granular per-profile permissions

## Concepts

| Concept | Meaning |
|---|---|
| **Profile** | Display face on the calendar (name, color, emoji). Not a login. |
| **Membership** | Account access to a household (`owner` \| `member`, `pending` \| `accepted`). |

## Navigation & linkages

```text
Home (calendar)
  └─ header Settings menu
       └─ Family & invites → /settings/members
              ├─ Profiles (CRUD)
              ├─ Shared access (roster / invites)
              │     └─ Create invite → copy /invite/{token}
              └─ Back to calendar → /

Invite accept (/invite/{token})
  ├─ logged out → login/register ?next=… → accept → /
  └─ logged in → accept → /
```

- Add a **Settings** overflow/menu control in `DisplayShell` header (used by calendar and members pages).
- Menu item: **Family & invites** → `/settings/members`.
- Members page includes **Back to calendar**.
- Remove the orphan home-page-only “Family members” link so Settings is the single entry path.
- Do not expose Payload admin in the product UI.

## People hub layout (`/settings/members`)

### Profiles (all accepted members)

- List/edit/delete existing profiles; add-profile form (existing behavior).
- Copy clarifying these are calendar display faces, not login accounts.

### Shared access (roster visible to all; mutations owner-only)

- **Accepted:** user email, role badge (`owner` / `member`).
- **Pending:** “Invite pending” rows with owner revoke.
- **Owners:** create invite link (copy URL), revoke pending, remove `member`.
- **Guards:** cannot remove the last owner; cannot remove yourself if you are the only owner.
- **Members:** read-only roster + note: “Ask an owner to invite or remove account access.”

Invite acceptance remains `/invite/[token]` (link share only).

## Permissions

| Action | Owner | Member |
|---|---|---|
| View profiles / access roster | ✓ | ✓ |
| Create / edit / delete profiles | ✓ | ✓ |
| Create invite link | ✓ | ✗ |
| Revoke pending invite | ✓ | ✗ |
| Remove accepted member | ✓ | ✗ |

## Data & actions

### Page load

- `requireOnboarded()` → user, household, role
- Load household profiles (existing)
- Load household memberships (pending + accepted), with user email when present
- Pass `{ role, profiles, memberships }` into the settings UI

### Server actions

- Reuse `createInviteAction`, `acceptInviteAction`, profile CRUD
- Add `revokeInviteAction(membershipId)` — owner; target `pending` in household; delete membership
- Add `removeMemberAction(membershipId)` — owner; target accepted `member` in household; enforce last-owner guards

Owner checks live in server actions (same pattern as `createInviteAction`). No schema changes.

### Errors (inline)

- Not owner → “Only owners can …”
- Wrong household / missing → “Member not found.”
- Last-owner guard → “Households need at least one owner.”

## Testing (manual / smoke)

1. Owner: Settings → Family & invites → profiles + access lists  
2. Member: same path → roster visible; no invite/revoke/remove; can edit profiles  
3. Owner creates invite → second browser accepts → appears Accepted  
4. Owner revokes pending → link fails  
5. Owner removes member → member loses access  
6. Last-owner remove blocked with clear error  
7. Calendar ↔ members via Settings and Back to calendar  
8. Logged-out invite → register/login `?next=` → accept → home  

## Principle

All day-to-day household management stays in the frontend app. Admin is for debug/data repair only.
