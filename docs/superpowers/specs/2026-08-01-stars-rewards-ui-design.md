# Stars & Rewards UI — Design

**Date:** 2026-08-01  
**Status:** Approved for implementation  
**Stack:** Payload CMS 3.87, Next.js App Router, SQLite  
**Depends on:** Tasks completions (star earn on complete already works)  
**Approach:** HomeShell third mode + Settings catalog (Approach 1)

## Problem

Stars are earned when chores complete (`task-completions` → `star-ledger` + `profiles.starBalance`), and `rewards` / `star-ledger` collections exist in Payload, but there is no product UI to define rewards, see progress toward goals, redeem stars, or adjust balances.

## Goals

- Top-level **Rewards** mode beside Calendar | Tasks
- Household overview: each profile’s balance and progress toward their rewards
- Profile detail: progress list, redeem, owner star grant/remove
- Owner-only reward catalog at `/settings/rewards` (CRUD: name, emoji, starCost, profile, repeatable)
- Redeem writes negative `star-ledger` row, updates `starBalance`; one-time rewards are deleted after redeem
- Members can redeem; only owners manage catalog and adjust stars

## Non-goals

- Disney Mode / celebration animations
- Plus gating / paywall
- Household-wide (non-profile) rewards
- Parental lock / PIN for redeem
- Full ledger history browser (adjust/redeem only need a short reason string)
- Changing how task completion awards stars

## Decisions

| Topic | Choice |
| --- | --- |
| Navigation | `Calendar \| Tasks \| Rewards` in `HomeShell` |
| Catalog location | `/settings/rewards` via Settings menu; owners mutate; members redirected or read-only note |
| Progress UX | Hybrid: overview of all profiles → tap into profile detail |
| Redeem behavior | Per-reward `repeatable` boolean (default `true`); one-time → delete after redeem |
| Permissions | Any accepted member redeems; owners only for catalog CRUD + star adjust |
| Manual stars | Owners grant/remove on profile detail (ledger + balance + reason) |
| Schema change | Add `repeatable` checkbox to `rewards` (default true) |

## Concepts

| Concept | Meaning |
| --- | --- |
| **Reward** | Per-profile goal: name, emoji, starCost, repeatable |
| **Star balance** | Cached on `profiles.starBalance`; source of truth is `star-ledger` |
| **Redeem** | Spend `starCost` stars toward a reward (negative ledger delta linked to reward) |
| **Adjust** | Owner manual delta (positive or negative) with required reason |

## Navigation

```text
Home (Calendar | Tasks | Rewards)
  └─ RewardsApp
       ├─ Overview: profile cards (balance, nearest/closest goals)
       └─ Detail: rewards list, redeem, owner adjust

Settings menu
  ├─ Family & invites → /settings/members
  └─ Rewards catalog → /settings/rewards
```

## Permissions

| Action | Owner | Member |
| --- | --- | --- |
| View Rewards mode (overview/detail) | ✓ | ✓ |
| Redeem reward (if balance ≥ cost) | ✓ | ✓ |
| Create / edit / delete rewards | ✓ | ✗ |
| Grant / remove stars | ✓ | ✗ |
| View settings catalog page | ✓ (full) | ✗ (redirect `/` or show “ask an owner”) |

## Architecture

```text
/ page loads profiles (incl. starBalance) + rewards
  → HomeShell mode calendar | tasks | rewards
       → RewardsApp
            ├─ RewardsOverview
            └─ RewardsProfileDetail (redeem / adjust)

/settings/rewards
  → RewardsCatalogSettings (owner CRUD)

lib/rewards/
  types.ts, rewardWrite.ts, starWrite.ts, actions.ts, progress.ts
```

## Data model

### Existing

- `rewards`: household, profile (required), name, emoji, starCost
- `star-ledger`: household, profile, delta, reason, taskCompletion?, reward?
- `profiles.starBalance`: cached number

### New field

- `rewards.repeatable`: checkbox, default `true`. When `false`, successful redeem deletes the reward.

### Write rules

**Redeem** (`redeemRewardForUser`):

1. Load reward; must belong to active household; profile match.
2. If `starBalance < starCost` → error.
3. Create ledger: `delta: -starCost`, `reason`, `reward`.
4. Update profile: `starBalance -= starCost`.
5. If `!repeatable`, delete reward.
6. Return updated balance + whether reward was removed.

**Adjust** (`adjustStarsForUser`, owner-only):

1. Reject if role ≠ owner.
2. Reject `delta === 0`; allow negative only if resulting balance ≥ 0 (no debt).
3. Create ledger with reason (required, non-empty).
4. Update `starBalance`.

**Reward CRUD** (owner-only): validate name non-empty, starCost ≥ 1 integer, profile in household, repeatable boolean.

Balance updates stay in write helpers (same pattern as `TaskCompletions` afterChange), not a StarLedger hook.

## UI

### Rewards overview

- One card per profile: emoji/color/name, star balance, up to 2–3 reward progress rows (nearest incomplete goals by remaining stars).
- Tap card → detail.

### Profile detail

- Header: profile + balance.
- List of rewards: emoji, name, cost, progress bar (`min(1, balance/cost)`), Redeem enabled iff balance ≥ cost.
- Owner-only: grant/remove form (delta + reason).
- Back to overview.

### Settings catalog

- List rewards grouped by profile (or flat with profile label).
- Add / edit sheet: profile, name, emoji, starCost, repeatable.
- Delete with confirm.
- Non-owners: do not link in Settings menu (owners only).

## Components / files

| File | Role |
| --- | --- |
| `src/lib/rewards/types.ts` | DTOs |
| `src/lib/rewards/progress.ts` | progress ratio helpers |
| `src/lib/rewards/rewardWrite.ts` | CRUD helpers |
| `src/lib/rewards/starWrite.ts` | redeem + adjust helpers |
| `src/lib/rewards/actions.ts` | Server actions |
| `src/components/frontend/RewardsApp.tsx` | Orchestrator |
| `src/components/frontend/rewards/RewardsOverview.tsx` | Overview |
| `src/components/frontend/rewards/RewardsProfileDetail.tsx` | Detail |
| `src/components/frontend/RewardsCatalogSettings.tsx` | Settings CRUD |
| `src/app/(frontend)/settings/rewards/page.tsx` | Catalog page |
| `HomeShell.tsx`, `SettingsMenu.tsx`, `page.tsx`, `Rewards.ts`, styles | Wiring |

## Error handling

- Actions return `{ error: string }` or success payload; UI shows inline error.
- Redeem race: re-check balance before write; if insufficient, error (no partial ledger).
- Cross-household IDs rejected in helpers.

## Success criteria

1. Switch to Rewards mode; see all profiles’ balances and goal progress.
2. Open a profile; redeem when affordable; balance and progress update.
3. One-time reward disappears after redeem; repeatable remains.
4. Owner creates/edits/deletes rewards in Settings; member cannot.
5. Owner adjusts stars with reason; member cannot; balance never goes negative.

## Testing

- Unit: progress helpers (`ratio`, remaining, sort nearest).
- Int: reward CRUD owner gate; redeem success/insufficient/one-time delete; adjust owner gate / floor at 0.
