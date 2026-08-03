# Payload Data Architecture Design — Moonlight Calendar Web App

**Date:** 2026-07-31  
**Status:** Approved for implementation planning  
**Stack:** Payload CMS 3.87, Next.js, SQLite (`@payloadcms/db-sqlite`)

## Goal

Define the Payload collection schema and tenancy model so the web app can support the researched Skylight Calendar features (see `research/features/`), without multi-device linking, Disney Mode, or live external connectors in phase 1.

## Decisions

| Topic | Choice |
| --- | --- |
| Tenant | `households` as root; required `household` on content collections |
| Identity | Separate `users` (auth) and `profiles` (calendar members); optional link |
| Billing | None — all features free; no subscription collections |
| Settings | Per-`devices` (sleep, parental lock, screensaver, email, timezone, location) |
| Schema breadth | Full domain schema now |
| Disney | Out of scope for now |
| External I/O | Custom `skylight-io` plugin later; `io-jobs` collection stub in phase 1 |
| Multi-device | Out of phase 1 — web app, one SQLite DB, assume one device per household |
| Architecture | Approach 1: Household FK + first-class collections + I/O plugin |

## Architecture

```
Web app  →  Payload Local/REST API  →  SQLite
                 │
                 ├─ Domain collections (household-scoped)
                 └─ skylight-io plugin (stub) → io-jobs
                      (connectors: later phase)
```

- One server database; no client DB sync; no linking multiple physical devices.
- Row-level access: users only access households where they have a membership.
- External calendar sync, email ingest, Magic Import, list export, and Instacart are **not** implemented in phase 1, but schema stubs exist so connectors write into the same domain model later.

## Collection map

### Tenancy & identity

| Collection | Purpose | Key fields |
| --- | --- | --- |
| `households` | Tenant root | name |
| `users` | Auth accounts | email, password (Payload auth) |
| `memberships` | User ↔ Household | household, user, role (`owner` \| `member`), inviteStatus, inviteToken |
| `profiles` | Calendar family members | household, name, color, emoji, optional user |
| `devices` | Calendar surface + settings | household, name, uniqueEmail, timezone, location, sleepTime, wakeTime, parentalLock, screensaver group |

Phase 1: **one device per household** (enforced by convention or validation; no link/unlink APIs).

### Calendar & sync stubs

| Collection | Purpose | Key fields |
| --- | --- | --- |
| `events` | Calendar events | household, title, start, end, allDay, location, color, notes, assignees→profiles, countdownEnabled, source (`local` \| `synced` \| `imported`), externalId, syncedCalendar |
| `synced-calendars` | External calendar connections (connectors later) | household, provider, label, publicLink, active |

### Tasks & lists

| Collection | Purpose | Key fields |
| --- | --- | --- |
| `tasks` | Chores & routines | household, kind (`chore` \| `routine`), title, emoji, description, color, assignees→profiles (empty = Up for Grabs for chores), recurrence, chore: dueDate/dueTime, routine: timeOfDay + habitTracking, starValue |
| `task-completions` | Per-day completion | household, task, profile, date, status (`complete` \| `skipped` \| `incomplete`) |
| `lists` | Shared checklists | household, name, color, type (`grocery` \| `todo` \| `custom`) |
| `list-items` | Checklist rows | household, list, text, checked, optional sourceRecipe / sourceMeal |

### Meals

| Collection | Purpose | Key fields |
| --- | --- | --- |
| `recipes` | Recipe box | household, title, category, description, ingredients[{name, quantity, unit}], steps, servings, cookTime, source (`manual` \| `preloaded` \| `imported` \| `ai`) |
| `meal-plans` | Weekly plan | household, weekStart |
| `meal-slots` | Day + meal type | household, mealPlan, date, mealType (`breakfast` \| `lunch` \| `dinner` \| `snack`), notes |
| `planned-meals` | Slot contents | household, mealSlot, recipe and/or title |

### Rewards

| Collection | Purpose | Key fields |
| --- | --- | --- |
| `rewards` | Redeemable rewards | household, profile, name, emoji, starCost |
| `star-ledger` | Star transactions | household, profile, delta, reason, taskCompletion?, reward? |

Optional cached `starBalance` on `profiles` (maintained by hook); source of truth is ledger sum.

### Media

| Collection | Purpose | Key fields |
| --- | --- | --- |
| `media` | Uploads (existing) | + household, caption, mediaKind (`photo` \| `video`) |
| `albums` | Screensaver groupings | household, name, items→media |

Device screensaver settings: enabled, idleMinutes, selected albums.

### I/O stub

| Collection | Purpose | Key fields |
| --- | --- | --- |
| `io-jobs` | Import/export job log | household, kind (`calendar-sync` \| `email-ingest` \| `magic-import` \| `list-export` \| `instacart`), status, request/result JSON, createdRefs, undoToken |

No live connector endpoints in phase 1. Plugin package scaffolds registration only.

## Feature → schema coverage

| Feature | Support in phase 1 schema |
| --- | --- |
| 01 Calendar sync | `synced-calendars` + event source/externalId stubs; connector later |
| 02 Color coding | color on profiles, events, lists, tasks |
| 03 Customized views | UI only; routine `timeOfDay` supports task views |
| 04 Tasks / chores / routines | `tasks` + `task-completions` |
| 05 Up for grabs | chore with empty assignees |
| 06 Custom lists | `lists` / `list-items` |
| 08 Weather | device/event location; forecast not stored |
| 09 Sleep mode | device sleepTime / wakeTime |
| 10 Parental lock | device parentalLock (UI/API guard later) |
| 11 Device linking | **Deferred** — one device per household |
| 12 Share access | memberships + roles |
| 13 Unique email | device.uniqueEmail; ingest via I/O later |
| 14 Countdown events | event.countdownEnabled |
| 16 Profiles | `profiles` |
| 17 Rewards | `rewards` + `star-ledger` + task.starValue |
| 18 Meal planning | meal-plans / slots / planned-meals |
| 19 Recipe box | `recipes` |
| 20 Grocery / Instacart | grocery lists + list-item sources; Instacart via io-jobs later |
| 21 Photo screensaver | media + albums + device screensaver |
| 22 Sidekick / Magic Import | io-jobs stub; connector later |
| 23 Disney Mode | **Out of scope** |
| 27 AnyList export | io-jobs stub; connector later |

## Access control

- App data requires authentication.
- Collection access returns a `Where` constraint: `household` in the set of households from the user’s `memberships`.
- `create`: user must be a member; `beforeChange` sets `household` from request context when omitted.
- Roles:
  - `owner`: manage memberships, delete household, full content CRUD
  - `member`: content CRUD within household
- Parental lock is a device setting for client (and optional later API) enforcement, not Payload field-level ACL in phase 1.

## Hooks (phase 1)

1. Auto-set `household` on create for household-scoped collections.
2. On `task-completions` create/update to `complete`, if task has `starValue` > 0, append `star-ledger` credit (pass `req`; use context flag to avoid loops).
3. Membership invite fields ready; email send deferred.

## Shared field factories

- `colorField` — select or text hex used by profiles, events, lists, tasks
- `recurrenceFields` — frequency, interval, endDate (tasks; reusable later for meals)
- `householdField` — required relationship to `households`, indexed

## File layout

```
src/collections/
  Households.ts
  Memberships.ts
  Profiles.ts
  Devices.ts
  Events.ts
  SyncedCalendars.ts
  Tasks.ts
  TaskCompletions.ts
  Lists.ts
  ListItems.ts
  Recipes.ts
  MealPlans.ts
  MealSlots.ts
  PlannedMeals.ts
  Rewards.ts
  StarLedger.ts
  Albums.ts
  IoJobs.ts
  Users.ts
  Media.ts
src/access/
  householdAccess.ts
src/fields/
  color.ts
  recurrence.ts
  household.ts
src/plugins/skylight-io/
  index.ts
src/payload.config.ts  # register collections + stub plugin
```

## Data flow

1. Owner registers → creates household + owner membership + default device (+ optional default grocery list).
2. Owner invites members → memberships; creates profiles for family (with or without user link).
3. App CRUD for events, tasks, lists, meals, media goes through Payload with household scoping.
4. Later: `skylight-io` connectors create/update domain docs and record `io-jobs` (with undo refs for Magic Import).

## Error handling

- Missing/invalid household on create → validation error.
- Cross-household relationship (e.g. profile from another household) → `filterOptions` + validate on relationship fields.
- Duplicate device for household in phase 1 → reject create if one already exists (optional hook).
- Star ledger writes must be in the same transaction as completion (`req` threaded).

## Testing

- Integration: user A cannot read/update household B documents.
- Integration: create household → profile → event/task/list round-trip.
- Integration: completing a starred chore creates a positive star-ledger entry.
- No connector e2e in phase 1.

## Out of scope (phase 1)

- Multi-device linking / device sync
- Live calendar provider sync, email pipeline, Magic Import AI, Instacart, AnyList
- Disney Mode
- Billing / Plus gating
- Weather provider integration (location fields only)
- Frontend calendar UI (schema only / Payload admin usable for inspection)

## Success criteria

- All collections above registered in `payload.config.ts` with generated types.
- Household isolation enforced in access control and covered by at least one integration test.
- Domain model covers researched features per the mapping table (stubs where connectors are deferred).
- No Disney fields; no subscription collections; devices not linkable across households beyond membership of a single web tenant.
