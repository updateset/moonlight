# Calendar + Event CRUD Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the empty calendar home with custom Day/Week/Month/Schedule views and local event create/edit/delete from the display shell.

**Architecture:** Server page loads household events + profiles; `CalendarApp` (client) owns view/date/filter/editor state; mutations go through `src/lib/calendar/actions.ts` into Payload Local API with existing household create-guard.

**Tech Stack:** Payload 3.87, Next.js App Router, React 19, Vitest integration tests, existing frontend CSS (no calendar library, no Tailwind migration).

## Global Constraints

- Spec: `docs/superpowers/specs/2026-08-01-calendar-event-crud-design.md`
- Pause for human code review after each task before starting the next
- No calendar sync fields in UI; force `source: 'local'` on create/update from actions
- Reuse `COLOR_OPTIONS` / `ColorSwatchPicker`; extend `ProfileChip` for filter toggles
- Match existing frontend patterns (`MembersSettings`, auth server actions)
- Minimal diffs; no unrelated refactors
- Prefer `rtk` prefix for shell commands

## File structure

| File | Responsibility |
| --- | --- |
| `src/lib/calendar/range.ts` | Date windows, overlap query helpers, visibility filter |
| `src/lib/calendar/actions.ts` | create/update/delete event server actions |
| `src/lib/calendar/types.ts` | Shared serializable event/profile types for UI |
| `src/components/frontend/CalendarApp.tsx` | Client orchestrator |
| `src/components/frontend/CalendarToolbar.tsx` | View switcher, nav, + |
| `src/components/frontend/EventEditor.tsx` | Create/edit slide-over |
| `src/components/frontend/calendar/DayView.tsx` | Day view |
| `src/components/frontend/calendar/WeekView.tsx` | Week view |
| `src/components/frontend/calendar/MonthView.tsx` | Month view |
| `src/components/frontend/calendar/ScheduleView.tsx` | Schedule list |
| `src/components/frontend/calendar/EventChip.tsx` | Event chip |
| `src/components/frontend/ProfileChip.tsx` | Toggleable filter chip |
| `src/app/(frontend)/page.tsx` | Data load + wire CalendarApp |
| `src/app/(frontend)/styles.css` | Calendar/editor/filter styles |
| `tests/int/calendar-actions.int.spec.ts` | Action integration tests |
| `tests/unit/calendar-range.unit.spec.ts` | Range + filter unit tests |

---

### Task 1: Range helpers + visibility filter (TDD)

**Files:**
- Create: `src/lib/calendar/range.ts`
- Create: `src/lib/calendar/types.ts`
- Create: `tests/unit/calendar-range.unit.spec.ts`
- Modify: `vitest.config.mts` — add `tests/unit/**/*.unit.spec.ts` to `test.include` (today only int specs run)

**Interfaces:**
- Produces:
  - `CalendarEventDTO`, `CalendarProfileDTO` types
  - `getMonthWindow(anchor: Date): { rangeStart: Date; rangeEnd: Date }`
  - `eventOverlapsRange(event: { start: string; end?: string | null }, rangeStart: Date, rangeEnd: Date): boolean`
  - `isEventVisibleForProfiles(event: { assignees: string[] }, selectedProfileIds: Set<string>): boolean`
  - `resolveEventColor(event: { color?: string | null }, profilesById: Map<string, { color?: string | null }>, assigneeIds: string[]): string`
  - `startOfWeekSunday(d: Date): Date`

- [ ] **Step 1: Write failing unit tests**

Create `tests/unit/calendar-range.unit.spec.ts`:

```ts
import { describe, expect, it } from 'vitest'
import {
  eventOverlapsRange,
  isEventVisibleForProfiles,
  resolveEventColor,
  startOfWeekSunday,
} from '@/lib/calendar/range'
import { COLOR_OPTIONS } from '@/fields/color'

describe('calendar range helpers', () => {
  it('startOfWeekSunday returns Sunday for a Wednesday', () => {
    const wed = new Date(2026, 7, 5) // Aug 5 2026 is Wednesday
    const start = startOfWeekSunday(wed)
    expect(start.getDay()).toBe(0)
    expect(start.getDate()).toBe(2)
  })

  it('eventOverlapsRange includes events that start inside range', () => {
    const rangeStart = new Date(2026, 7, 1)
    const rangeEnd = new Date(2026, 7, 31, 23, 59, 59)
    expect(
      eventOverlapsRange(
        { start: '2026-08-15T10:00:00.000Z', end: '2026-08-15T11:00:00.000Z' },
        rangeStart,
        rangeEnd,
      ),
    ).toBe(true)
  })

  it('isEventVisibleForProfiles hides events when no profiles selected', () => {
    expect(isEventVisibleForProfiles({ assignees: ['a'] }, new Set())).toBe(false)
  })

  it('isEventVisibleForProfiles shows unassigned when any profile selected', () => {
    expect(isEventVisibleForProfiles({ assignees: [] }, new Set(['a']))).toBe(true)
  })

  it('isEventVisibleForProfiles shows event when an assignee is selected', () => {
    expect(isEventVisibleForProfiles({ assignees: ['a', 'b'] }, new Set(['b']))).toBe(true)
  })

  it('resolveEventColor prefers event color then assignee then default', () => {
    const profiles = new Map([['p1', { color: COLOR_OPTIONS[1] }]])
    expect(resolveEventColor({ color: COLOR_OPTIONS[2] }, profiles, ['p1'])).toBe(COLOR_OPTIONS[2])
    expect(resolveEventColor({ color: null }, profiles, ['p1'])).toBe(COLOR_OPTIONS[1])
    expect(resolveEventColor({ color: null }, profiles, [])).toBe(COLOR_OPTIONS[0])
  })
})
```

- [ ] **Step 2: Run tests — expect FAIL**

Run: `rtk pnpm exec vitest run tests/unit/calendar-range.unit.spec.ts --config ./vitest.config.mts`  
Expected: FAIL (module not found)

- [ ] **Step 3: Implement helpers**

Create `src/lib/calendar/types.ts`:

```ts
export type CalendarProfileDTO = {
  id: string
  name: string
  color: string | null
  emoji: string | null
}

export type CalendarEventDTO = {
  id: string
  title: string
  start: string
  end: string | null
  allDay: boolean
  location: string | null
  color: string | null
  notes: string | null
  assignees: string[]
  countdownEnabled: boolean
}
```

Create `src/lib/calendar/range.ts` implementing the helpers above. Use local-date math carefully (construct with `y, m, d` not UTC string parse for week/month UI anchors). For overlap: event starts before `rangeEnd` and (end is null ? start : end) is after `rangeStart`.

- [ ] **Step 4: Run tests — expect PASS**

Run: `rtk pnpm exec vitest run tests/unit/calendar-range.unit.spec.ts --config ./vitest.config.mts`  
Expected: PASS

- [ ] **Step 5: Commit**

```bash
rtk git add src/lib/calendar/range.ts src/lib/calendar/types.ts tests/unit/calendar-range.unit.spec.ts
rtk git commit -m "$(cat <<'EOF'
feat: add calendar range and visibility helpers

EOF
)"
```

**Review gate:** pause for human review before Task 2.

---

### Task 2: Event server actions + integration tests (TDD)

**Files:**
- Create: `src/lib/calendar/actions.ts`
- Test: `tests/int/calendar-actions.int.spec.ts`

**Interfaces:**
- Consumes: session helpers, `COLOR_OPTIONS`, Payload Local API
- Produces:
  - `createEventAction(input): Promise<{ error: string } | { event: CalendarEventDTO }>`
  - `updateEventAction(id, input): Promise<{ error: string } | { event: CalendarEventDTO }>`
  - `deleteEventAction(id): Promise<{ error: string } | { ok: true }>`

Input shape:

```ts
type EventWriteInput = {
  title: string
  start: string
  end?: string | null
  allDay?: boolean
  location?: string | null
  color?: string | null
  notes?: string | null
  assigneeIds?: string[]
  countdownEnabled?: boolean
}
```

- [ ] **Step 1: Write failing integration tests**

Follow patterns in `tests/int/membership-actions.int.spec.ts` / `tests/int/onboard.int.spec.ts`: create user, onboard/household, profiles, then:

1. `createEventAction` succeeds with `source` local (verify via payload.findByID)
2. Rejects empty title
3. Rejects end before start
4. `updateEventAction` updates title
5. `deleteEventAction` removes event
6. Non-member cannot update (separate household)

Because actions use `getSessionUser` from cookies/headers, prefer testing pure validation + payload writes the same way existing int tests call actions — if session mocking is hard, extract `saveEventForUser(payload, user, …)` internals and test those, with thin action wrappers. **Preferred:** mirror membership tests: if actions need headers, test via Payload create with same validation helpers exported for test, OR use the project’s existing approach for authenticated actions.

Inspect `tests/int/membership-actions.int.spec.ts` and match its auth pattern exactly.

- [ ] **Step 2: Run tests — expect FAIL**

Run: `rtk pnpm run test:int -- tests/int/calendar-actions.int.spec.ts`  
Expected: FAIL

- [ ] **Step 3: Implement actions**

Implement `src/lib/calendar/actions.ts`:

- `'use server'`
- `requireOnboarded` / `getSessionUser` + `getActiveHousehold`
- normalize color via `COLOR_OPTIONS`
- verify assignee ids belong to household
- `payload.create` / `update` / `delete` with `user`, `overrideAccess: false`
- always set `source: 'local'`
- `revalidatePath('/')`
- map docs to `CalendarEventDTO`

- [ ] **Step 4: Run tests — expect PASS**

Run: `rtk pnpm run test:int -- tests/int/calendar-actions.int.spec.ts`  
Expected: PASS

- [ ] **Step 5: Commit**

```bash
rtk git add src/lib/calendar/actions.ts tests/int/calendar-actions.int.spec.ts
rtk git commit -m "$(cat <<'EOF'
feat: add local event create/update/delete actions

EOF
)"
```

**Review gate:** pause for human review before Task 3.

---

### Task 3: ProfileChip filter + CalendarToolbar + EventChip

**Files:**
- Modify: `src/components/frontend/ProfileChip.tsx`
- Create: `src/components/frontend/CalendarToolbar.tsx`
- Create: `src/components/frontend/calendar/EventChip.tsx`
- Modify: `src/app/(frontend)/styles.css`

**Interfaces:**
- Consumes: `CalendarProfileDTO`, color helpers
- Produces: presentational components wired later by `CalendarApp`

- [ ] **Step 1: Extend ProfileChip**

Support optional `selected?: boolean`, `onToggle?: () => void`. When `onToggle` provided, render `<button type="button">` with `aria-pressed={selected}` and muted class when not selected.

- [ ] **Step 2: Add CalendarToolbar**

Props: `view`, `onViewChange`, `label` (period string), `onPrev`, `onNext`, `onToday`, `onCreate`.

Views: `'day' | 'week' | 'month' | 'schedule'`.

- [ ] **Step 3: Add EventChip**

Props: `title`, `timeLabel?`, `color`, `countdown?`, `onClick`.

- [ ] **Step 4: CSS**

Add classes for toolbar, filter chip states, event chip — match existing display-shell typography/spacing; no purple glow aesthetic.

- [ ] **Step 5: Commit**

```bash
rtk git add src/components/frontend/ProfileChip.tsx src/components/frontend/CalendarToolbar.tsx src/components/frontend/calendar/EventChip.tsx src/app/(frontend)/styles.css
rtk git commit -m "$(cat <<'EOF'
feat: add calendar toolbar and filterable profile chips

EOF
)"
```

**Review gate:** pause for human review before Task 4.

---

### Task 4: EventEditor panel

**Files:**
- Create: `src/components/frontend/EventEditor.tsx`
- Modify: `src/app/(frontend)/styles.css`

**Interfaces:**
- Consumes: `createEventAction`, `updateEventAction`, `deleteEventAction`, `ColorSwatchPicker`, profiles
- Produces: `EventEditor` with mode create|edit

- [ ] **Step 1: Implement EventEditor**

Client component slide-over:

- Fields per spec
- Assignees: checkbox list of profiles
- Save calls create or update; on success call `onSaved(event)` and close
- Delete (edit only) with `window.confirm`; on success `onDeleted(id)`
- Show `error` string from action
- Controlled `draft` including prefilled start/end/allDay

- [ ] **Step 2: Styles for slide-over**

Panel overlays stage; backdrop click closes; focus title field on open.

- [ ] **Step 3: Commit**

```bash
rtk git add src/components/frontend/EventEditor.tsx src/app/(frontend)/styles.css
rtk git commit -m "$(cat <<'EOF'
feat: add event create/edit slide-over editor

EOF
)"
```

**Review gate:** pause for human review before Task 5.

---

### Task 5: Calendar views (Day / Week / Month / Schedule)

**Files:**
- Create: `src/components/frontend/calendar/DayView.tsx`
- Create: `src/components/frontend/calendar/WeekView.tsx`
- Create: `src/components/frontend/calendar/MonthView.tsx`
- Create: `src/components/frontend/calendar/ScheduleView.tsx`
- Modify: `src/app/(frontend)/styles.css`

**Interfaces:**
- Consumes: filtered `CalendarEventDTO[]`, focused `Date`, `onSlotClick({ start, end?, allDay })`, `onEventClick(id)`
- Produces: four view components

- [ ] **Step 1: DayView**

All-day row + hourly rows 0–23 (or 6–22 if tighter — use 0–23 for correctness). Click empty hour → `onSlotClick` with that local start, end = +1h, `allDay: false`. Render `EventChip`s positioned simply (list-in-slot is OK; absolute stacking optional).

- [ ] **Step 2: WeekView**

Sunday-start 7 columns; all-day row + hours. Slot click prefills timed; day header click may open timed 9:00 or navigate — **use timed 9:00 create**.

- [ ] **Step 3: MonthView**

Calendar month cells; events listed (max 3 + “+N”); day cell empty click → `allDay: true` for that date.

- [ ] **Step 4: ScheduleView**

Sort by start ascending; list rows; click → `onEventClick`.

- [ ] **Step 5: CSS for grids**

Readable on desktop and tablet-ish widths; stack/scroll on narrow.

- [ ] **Step 6: Commit**

```bash
rtk git add src/components/frontend/calendar src/app/(frontend)/styles.css
rtk git commit -m "$(cat <<'EOF'
feat: add day week month and schedule calendar views

EOF
)"
```

**Review gate:** pause for human review before Task 6.

---

### Task 6: CalendarApp + wire home page

**Files:**
- Create: `src/components/frontend/CalendarApp.tsx`
- Modify: `src/app/(frontend)/page.tsx`
- Modify: `src/components/frontend/DisplayShell.tsx` (only if needed to accept chip render props / callbacks — prefer passing `profiles` + letting CalendarApp render chips **inside** stage OR lift chip row into CalendarApp by changing page structure)

**Preferred wiring:** `page.tsx` passes `profiles` + `events` into `CalendarApp` which renders profile chips + toolbar + views + editor **inside** `DisplayShell` children (move chips out of DisplayShell for calendar home only). Keep DisplayShell chips for other pages OR add optional `renderProfiles` / hide chips when children include them.

**Simplest approach:** Add optional `hideProfiles?: boolean` to DisplayShell; CalendarApp renders its own filter chips above toolbar.

- [ ] **Step 1: Implement CalendarApp**

State: `view`, `focusDate`, `selectedProfileIds` (init all), `events` (from props, updated after mutations), `editor` (`null | { mode, eventId?, draft }`).

Wire toolbar, filters, views, editor. Empty filtered list → short empty copy + button opening create.

- [ ] **Step 2: Update page.tsx**

Load events overlapping `getMonthWindow(new Date())` (expand window if needed for week edges). Map to DTOs. Render:

```tsx
<DisplayShell householdName={...} hideProfiles>
  <CalendarApp profiles={...} initialEvents={...} />
</DisplayShell>
```

- [ ] **Step 3: Manual sanity**

Run `rtk pnpm dev` and verify create/edit/delete + view switch + filter (document in commit body if needed).

- [ ] **Step 4: Commit**

```bash
rtk git add src/components/frontend/CalendarApp.tsx src/app/(frontend)/page.tsx src/components/frontend/DisplayShell.tsx src/app/(frontend)/styles.css
rtk git commit -m "$(cat <<'EOF'
feat: wire calendar app onto home display shell

EOF
)"
```

**Review gate:** pause for human review — Milestone 1 complete after this task passes review.

---

## Self-review checklist (author)

1. Spec coverage: views, +, slot create, editor fields, filter/color, actions, no sync — mapped to Tasks 1–6.
2. No TBD placeholders in steps.
3. Types: `CalendarEventDTO` / `EventWriteInput` consistent across tasks.
