# Frontend UI Design — Roadmap & Phase 0 Foundations

**Date:** 2026-07-31  
**Status:** Approved for implementation planning  
**Stack:** Payload CMS 3.87, Next.js App Router (`src/app/(frontend)`), SQLite  
**Depends on:** `docs/superpowers/specs/2026-07-31-payload-data-architecture-design.md`

## Goal

Define the phased frontend build order for the Moonlight calendar web app, and specify Phase 0 (auth, household onboarding, profiles, stub invites, display shell) in enough detail to write an implementation plan.

## Decisions

| Topic | Choice |
| --- | --- |
| Planning scope | Full product roadmap (phases 0–5) + detailed design for Phase 0 only |
| Onboarding | Hybrid — auto-create household + owner membership + default device on signup, then optional “add family profiles” step |
| Primary UI surface | Display-first shell (tablet/frame calendar chrome); auth and setup live inside that shell |
| Invites (Phase 0) | Stub only — pending `memberships` + copy-paste `/invite/[token]` link; no email |
| Backend in Phase 0 | Custom onboard endpoint + household create-guard (not frontend-only creates) |
| Architecture approach | Display shell + onboard API (Approach 1) |
| Multi-household | One household per user in Phase 0; no switcher |
| Styling | Extend existing frontend CSS for Phase 0; no Tailwind/design-system migration yet |
| Out of scope (product) | Device linking (11), Disney Mode (23), billing |

## Product roadmap

| Phase | Focus | Research features | Primary collections / work |
| --- | --- | --- | --- |
| **0** | Auth + household foundations | 12 (stub), 16 | `users`, `households`, `memberships`, `profiles`, `devices`; onboard API; create-guard; display shell |
| **1** | Calendar core | 01 stub, 02, 03, 08 placeholder, 14 | `events`, `synced-calendars` (manual/stub); day/week/month/schedule views |
| **2** | Tasks & lists | 04, 05, 06, 20 partial | `tasks`, `task-completions`, `lists`, `list-items` |
| **3** | Rewards & meals | 17, 18, 19 | `rewards`, `star-ledger`, `recipes`, meal-plans / slots / planned-meals |
| **4** | Device & media | 09, 10, 13 field UI, 21 | Device settings UI, `media`, `albums` |
| **5** | Connectors | 01 live, 13 ingest, 20 Instacart, 22, 27 | `io-jobs` + `skylight-io` producers |

Each phase is independently shippable. Later phases drop into the Phase 0 display shell.

## Current state (ground truth)

- Schema and household-scoped read access exist (`src/collections/*`, `src/access/householdAccess.ts`).
- `users` auth is Payload built-in (`auth: true`); roles live on `memberships`, not `users`.
- Frontend is the default Payload blank template (`src/app/(frontend)/page.tsx`, `layout.tsx`).
- Missing vs architecture spec: onboard transaction (household + owner membership + device), create-guard / auto-set `household` on write, any real frontend UI, route protection.

## Phase 0 architecture

```
Browser (display shell)
  → Next.js (frontend) routes + server actions
  → Payload Local API / REST
  → SQLite

Onboard path:
  register user → POST /api/onboard
    → household + membership(owner, accepted) + device
  → /onboarding/profiles → profiles
  → / (empty calendar home)
```

### Route map

| Route | Purpose | Access |
| --- | --- | --- |
| `/login` | Email/password login | Public |
| `/register` | Create account + household name → onboard | Public |
| `/onboarding/profiles` | Add family profiles (name, color, emoji); skip allowed | Authenticated + has accepted membership |
| `/invite/[token]` | Accept stub invite → bind user to membership | Public entry; completes after auth |
| `/` | Empty calendar home (placeholder stage + profile chips) | Authenticated + onboarded |
| `/settings/members` | Profile CRUD + copy invite link (owner) | Authenticated + onboarded |

**Onboarded** means: authenticated user with at least one accepted `membership`. Empty profiles is valid (skip allowed).

### Backend additions

1. **`POST /api/onboard`** (Payload custom endpoint or Next route using Local API):
   - Auth required.
   - Body: `{ householdName: string }`.
   - If user already has an accepted membership → return existing household (idempotent).
   - Else atomically (or ordered Local API creates): create `household` → owner `membership` (`role: owner`, `inviteStatus: accepted`) → default `device` (name derived from household, timezone default, unique `uniqueEmail`).
   - Does not create profiles (that is the hybrid follow-up step).

2. **Create-guard + auto-set household** on household-scoped collections:
   - On create, if `household` omitted and user has exactly one accepted membership, set it from that membership.
   - Reject create if user is not an accepted member of the target `household`.
   - Closes the gap where `create: authenticated` alone allows writing any household ID.

3. **Invite accept**:
   - Owner creates pending `membership` with generated `inviteToken` and `inviteStatus: pending` (user may be unset until accept — implementation must match Payload required-field constraints; if `user` is required, use a two-step pattern: token-only pending row via optional user field change, or store invite on a dedicated pending shape already allowed by schema).
   - Schema today requires `user` on `memberships`. Phase 0 implementation must either (a) make `user` optional until accept, or (b) create the invite only after the invitee registers and the owner links them. **Chosen approach:** make `memberships.user` optional when `inviteStatus` is `pending`; required when `accepted`. Accept flow sets `user` + `inviteStatus: accepted`.
   - `/invite/[token]` looks up membership by token; after login/register, binds current user and accepts.

### Auth gating

- Prefer layout-level checks with `payload.auth({ headers })` and redirects (no middleware required for Phase 0).
- Unauthenticated → `/login`.
- Authenticated with zero accepted memberships → `/register` (re-collect household name and call `/api/onboard`; register page detects existing session and skips user creation).
- Authenticated + onboarded → app routes.

### Household context

- Phase 0 assumes one household. Authed layout loads the sole accepted membership’s household + role and passes it into the display shell.
- No household switcher.

## Phase 0 UX

### Register

1. Form: email, password, household name.
2. Create user via Payload auth API.
3. `POST /api/onboard` with household name.
4. Redirect to `/onboarding/profiles`.

### Profiles step

- Prompt: “Who’s in your family?”
- Fields per profile: name, color, optional emoji.
- Seed one editable row defaulting toward the owner (optional `profile.user` → current user).
- Actions: Add another, Continue, Skip for now.
- Skip lands on `/` with zero or one profile; further edits under `/settings/members`.

### Login

- Standard email/password.
- After auth, apply gating rules above.

### Empty calendar home

- Display chrome: household name, date header, profile color chips.
- Main stage: empty week/month placeholder (“No events yet”).
- One subtle entry point to `/settings/members`.
- One composition — not a management dashboard.

### Members & invites

- List/create/edit/delete profiles.
- Owner: generate invite → show copyable `/invite/[token]` URL.
- Accept: open link → login or register → membership accepted → redirect `/`.

### Errors (user-visible)

- Duplicate email, auth failures, validation errors.
- Onboard idempotency surfaced as success with existing household (not a hard error).
- Invalid/unknown invite token → clear error state on `/invite/[token]`.

## Frontend units

| Unit | Responsibility |
| --- | --- |
| `DisplayShell` | Frame chrome: header (household, date), profile chips slot, main stage |
| `AuthForm` | Shared login/register fields + inline errors |
| `OnboardProfilesForm` | Profile rows during onboarding |
| `ProfileChip` / `ProfileEditor` | Color + emoji + name presentation/edit |
| `InviteAccept` | Token resolve + bind membership |
| `MembersSettings` | Profile CRUD + invite link copy |
| `EmptyCalendarStage` | Phase 0 placeholder calendar plane |

### Server helpers

- `getSessionUser()` — Payload auth from request headers
- `getActiveHousehold(user)` — sole accepted membership → household + role
- `requireOnboarded()` — redirect helpers for protected layouts

### File layout (Phase 0 target)

```
src/app/(frontend)/
  layout.tsx              # DisplayShell chrome + session bootstrap
  page.tsx                # Empty calendar home
  styles.css              # Extended display styles
  login/page.tsx
  register/page.tsx
  onboarding/profiles/page.tsx
  invite/[token]/page.tsx
  settings/members/page.tsx
src/components/frontend/  # units listed above
src/lib/auth/             # getSessionUser, getActiveHousehold, requireOnboarded
src/endpoints/onboard.ts  # or app/api/onboard/route.ts — register in payload.config
src/hooks/householdCreateGuard.ts
```

Exact endpoint registration style should follow existing Payload 3 custom endpoint patterns in this repo when implemented.

## Data flow

```
Register → Payload users auth → POST /api/onboard
  → household + membership(owner) + device
  → /onboarding/profiles → create profiles
  → / (DisplayShell + EmptyCalendarStage)

Login → session cookie → layout loads household + profiles → /

Invite link → /invite/[token] → auth → accept membership → /
```

Create order for onboard: `household` → `membership` → `device` (device hook already enforces one device per household).

## Testing

### Integration

- Onboard creates household + owner membership + device; second call is idempotent.
- Create-guard rejects create with a foreign `household` ID.
- Pending membership with token can be accepted by a second user; both users then read the same household-scoped docs.

### E2E (Playwright)

- Register → profiles (or skip) → home shows household name and profile chips when profiles exist.
- Owner copies invite link → second user accepts → lands in same household.

## Explicitly not in Phase 0

- Event CRUD and calendar views (Phase 1)
- Tailwind / component-library migration
- Email sending for invites
- Multi-household switcher
- Parental lock API enforcement
- Live connectors (`io-jobs` producers)
- Device linking, Disney Mode, billing

## Success criteria

- New user can register, receive a household + device, optionally add profiles, and land on the display shell home.
- Second user can join via stub invite link.
- Household write guard prevents cross-tenant creates.
- Roadmap phases 1–5 are documented for later specs/plans; only Phase 0 is specified for immediate implementation planning.

## Relationship to data architecture spec

This document implements the architecture spec’s data-flow step 1 (owner registers → household + membership + device) and the deferred frontend UI called out as out of scope there. Schema stubs for connectors remain unchanged; Phase 0 does not add connector UI.
