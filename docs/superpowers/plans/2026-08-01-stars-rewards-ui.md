# Stars & Rewards UI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Rewards home mode (overview → profile detail with redeem + owner star adjust) and owner Settings catalog for reward CRUD.

**Architecture:** Mirror tasks pattern — `rewardWrite` / `starWrite` helpers + thin server actions; `RewardsApp` client orchestrator; `HomeShell` gains a Rewards tab; catalog at `/settings/rewards`.

**Tech Stack:** Payload 3.87, Next.js App Router, React 19, Vitest, existing frontend CSS.

## Global Constraints

- Spec: `docs/superpowers/specs/2026-08-01-stars-rewards-ui-design.md`
- Match `src/lib/tasks/taskWrite.ts` + `actions.ts` patterns
- Imports at file top only; minimal diffs; prefix shell with `rtk`
- Do not change task-completion star award logic
- Owners only: catalog CRUD + star adjust; any member: redeem + view
- Balance never goes negative

## File structure

| File | Responsibility |
| --- | --- |
| `src/collections/Rewards.ts` | Add `repeatable` field |
| `src/lib/rewards/types.ts` | DTOs |
| `src/lib/rewards/progress.ts` | Progress helpers |
| `src/lib/rewards/rewardWrite.ts` | Reward CRUD helpers |
| `src/lib/rewards/starWrite.ts` | Redeem + adjust helpers |
| `src/lib/rewards/actions.ts` | Server actions |
| `src/components/frontend/RewardsApp.tsx` | Mode orchestrator |
| `src/components/frontend/rewards/RewardsOverview.tsx` | Profile cards |
| `src/components/frontend/rewards/RewardsProfileDetail.tsx` | Detail + redeem + adjust |
| `src/components/frontend/RewardsCatalogSettings.tsx` | Settings CRUD UI |
| `src/app/(frontend)/settings/rewards/page.tsx` | Catalog route |
| `src/components/frontend/HomeShell.tsx` | Add Rewards tab |
| `src/components/frontend/SettingsMenu.tsx` | Link for owners |
| `src/app/(frontend)/page.tsx` | Load rewards + starBalance |
| `src/lib/calendar/types.ts` | Optional: extend profile DTO or pass rewards profile DTO separately |
| `src/app/(frontend)/styles.css` | Rewards styles |
| `tests/unit/rewards-progress.unit.spec.ts` | Progress unit tests |
| `tests/int/rewards-actions.int.spec.ts` | Write/redeem/adjust int tests |

---

### Task 1: Schema `repeatable` + progress helpers (TDD)

**Files:**
- Modify: `src/collections/Rewards.ts`
- Create: `src/lib/rewards/types.ts`, `src/lib/rewards/progress.ts`
- Test: `tests/unit/rewards-progress.unit.spec.ts`

**Produces:**

```ts
// types.ts
export type RewardDTO = {
  id: string
  profileId: string
  name: string
  emoji: string | null
  starCost: number
  repeatable: boolean
}

export type RewardsProfileDTO = {
  id: string
  name: string
  color: string | null
  emoji: string | null
  starBalance: number
}

// progress.ts
export function rewardProgressRatio(balance: number, starCost: number): number
// returns 0 if starCost <= 0; else clamp balance/starCost to [0, 1]

export function starsRemaining(balance: number, starCost: number): number
// max(0, starCost - balance)

export function sortRewardsByNearest(
  rewards: RewardDTO[],
  balance: number,
): RewardDTO[]
// ascending by starsRemaining, then starCost, then name
```

**Schema:** Add to Rewards details fields after `starCost`:

```ts
{
  name: 'repeatable',
  type: 'checkbox',
  defaultValue: true,
}
```

Regenerate types if the project has a typegen script (`pnpm payload generate:types` or existing package script); otherwise update `payload-types.ts` Reward interface to include `repeatable?: boolean | null`.

- [ ] **Step 1:** Write unit tests for `rewardProgressRatio`, `starsRemaining`, `sortRewardsByNearest`
- [ ] **Step 2:** Run `rtk pnpm exec vitest run tests/unit/rewards-progress.unit.spec.ts` — expect FAIL
- [ ] **Step 3:** Implement types + progress + schema field (+ types regen)
- [ ] **Step 4:** Re-run vitest — expect PASS
- [ ] **Step 5:** Commit `feat: add rewards progress helpers and repeatable field`

---

### Task 2: Reward + star write helpers + server actions (TDD)

**Files:**
- Create: `src/lib/rewards/rewardWrite.ts`, `src/lib/rewards/starWrite.ts`, `src/lib/rewards/actions.ts`
- Test: `tests/int/rewards-actions.int.spec.ts`

**Interfaces:**

```ts
// rewardWrite.ts
export type RewardWriteInput = {
  profileId: string
  name: string
  emoji?: string | null
  starCost: number
  repeatable: boolean
}

export function mapRewardToDTO(doc: Reward): RewardDTO
export function validateRewardWrite(input: RewardWriteInput): string | null
// empty name → error; starCost not finite int >= 1 → error

export async function createRewardForUser(
  payload: Payload,
  user: User,
  householdId: string,
  role: Membership['role'],
  input: RewardWriteInput,
): Promise<RewardDTO>
// throw if role !== 'owner'; verify profile in household; create

export async function updateRewardForUser(...): Promise<RewardDTO>
export async function deleteRewardForUser(...): Promise<void>
// load existing; household match; owner only

// starWrite.ts
export async function redeemRewardForUser(
  payload: Payload,
  user: User,
  householdId: string,
  rewardId: string,
): Promise<{ starBalance: number; rewardRemoved: boolean; reward: RewardDTO | null }>
// any accepted member; check balance; ledger delta -cost; update balance;
// if !repeatable delete reward and return rewardRemoved true, reward null

export async function adjustStarsForUser(
  payload: Payload,
  user: User,
  householdId: string,
  role: Membership['role'],
  input: { profileId: string; delta: number; reason: string },
): Promise<{ starBalance: number }>
// owner only; reason trim non-empty; delta !== 0 int;
// reject if balance + delta < 0; ledger + update balance
```

**Actions** (`'use server'`), mirror tasks:

- `createRewardAction`, `updateRewardAction`, `deleteRewardAction` — owner via helpers; `revalidatePath('/')` + `revalidatePath('/settings/rewards')`
- `redeemRewardAction(rewardId)` — revalidate `/`
- `adjustStarsAction({ profileId, delta, reason })` — revalidate `/`

**Int tests** (create users/households/memberships/profiles like `tests/int/membership-actions.int.spec.ts`):

1. Owner creates reward → DTO ok
2. Member createRewardForUser throws / returns owner error
3. Redeem with enough stars → balance decreases; ledger row exists
4. Redeem with insufficient stars → throws; balance unchanged
5. One-time redeem → reward deleted
6. Member adjustStars throws; owner adjust +5 works; adjust that would go negative throws

Call helpers directly with Payload (not HTTP) for speed — same as membership guard tests / task int tests if present.

- [ ] **Step 1:** Write int tests (fail)
- [ ] **Step 2:** Implement write helpers + actions
- [ ] **Step 3:** Tests pass
- [ ] **Step 4:** Commit `feat: add rewards and star ledger server actions`

---

### Task 3: RewardsApp overview + profile detail UI

**Files:**
- Create: `RewardsApp.tsx`, `rewards/RewardsOverview.tsx`, `rewards/RewardsProfileDetail.tsx`
- Modify: `styles.css`

**Consumes:** `RewardsProfileDTO[]`, `RewardDTO[]`, `isOwner: boolean`, actions from Task 2.

**RewardsApp:**
- State: `selectedProfileId: string | null`, local `profiles` / `rewards` copies from props
- Overview when null; Detail when set
- On redeem/adjust success, patch local balance and rewards list

**Overview card:** name, emoji, balance, top 3 `sortRewardsByNearest` progress bars (label = emoji+name, width = ratio).

**Detail:**
- Back button
- Balance
- Each reward: progress, cost, Redeem button (`disabled` if balance < cost); confirm optional simple `window.confirm` before redeem
- If `isOwner`: form number delta + reason text + Submit → `adjustStarsAction`

Reuse existing card/button CSS variables where possible; add `.rewards-*` classes only as needed.

- [ ] **Step 1:** Build components + styles
- [ ] **Step 2:** Smoke-check TypeScript on new files (`rtk pnpm exec tsc --noEmit` if affordable, or rely on later task)
- [ ] **Step 3:** Commit `feat: add rewards overview and profile detail UI`

---

### Task 4: Settings catalog page + Settings menu link

**Files:**
- Create: `src/app/(frontend)/settings/rewards/page.tsx`, `RewardsCatalogSettings.tsx`
- Modify: `SettingsMenu.tsx` (accept `isOwner` prop or fetch-free: pass from DisplayShell — simplest: SettingsMenu takes optional `showRewardsCatalog?: boolean`)

**Page:**
- `requireOnboarded()`; if `role !== 'owner'` redirect `/`
- Load profiles + rewards for household
- Render `DisplayShell` + back link + `RewardsCatalogSettings`

**Catalog UI:**
- List rewards with profile name, emoji, cost, repeatable badge
- Add / Edit form fields matching `RewardWriteInput`
- Delete button → `deleteRewardAction`

**SettingsMenu:** Add “Rewards catalog” link to `/settings/rewards` when `showRewardsCatalog` true.

Find where `SettingsMenu` is rendered (`DisplayShell`) and pass `showRewardsCatalog={role === 'owner'}` — may require threading `role` into DisplayShell from pages that have it, or only show the link on pages that know role. Prefer: extend `DisplayShell` props with optional `isOwner?: boolean` default false; home page and settings pages pass it from `requireOnboarded`.

- [ ] Implement page + catalog + menu wiring
- [ ] Commit `feat: add owner rewards catalog settings`

---

### Task 5: HomeShell + home page data load

**Files:**
- Modify: `HomeShell.tsx`, `page.tsx`, styles for third tab if needed

**page.tsx:**
- Include `starBalance` on profiles passed to Rewards (either extend calendar profile type with optional `starBalance?: number` default 0, or pass separate `rewardsProfiles` prop — prefer extending `CalendarProfileDTO` with `starBalance: number` so one profiles array works)
- Load rewards: `collection: 'rewards'`, household, limit 200, map via `mapRewardToDTO`
- Pass `role === 'owner'` as `isOwner` into HomeShell
- Pass `isOwner` into DisplayShell for Settings menu

**HomeShell:**
- Mode `'calendar' | 'tasks' | 'rewards'`
- Third tab Rewards
- Render `<RewardsApp profiles={...} initialRewards={...} isOwner={...} />`

- [ ] Wire data + tabs
- [ ] Manual sanity: app loads; Rewards tab shows profiles
- [ ] Commit `feat: wire rewards mode into home shell`

---

### Task 6: Verification

- [ ] Run `rtk pnpm exec vitest run tests/unit/rewards-progress.unit.spec.ts tests/int/rewards-actions.int.spec.ts`
- [ ] Fix any failures
- [ ] Confirm success criteria from spec mentally against UI code paths
- [ ] Commit any fixes `test: fix rewards edge cases` if needed

---

## Spec coverage checklist

| Spec requirement | Task |
| --- | --- |
| `repeatable` field | 1 |
| Progress helpers | 1 |
| Reward CRUD owner-only | 2, 4 |
| Redeem any member | 2, 3 |
| One-time delete on redeem | 2 |
| Adjust owner-only, no negative | 2, 3 |
| Overview → detail | 3 |
| Settings catalog | 4 |
| HomeShell Rewards tab | 5 |
| Settings menu owner link | 4–5 |
| Tests | 1, 2, 6 |
