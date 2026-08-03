# Calendar + Event CRUD — Design

**Date:** 2026-08-01  
**Status:** Approved for implementation planning  
**Stack:** Payload CMS 3.87, Next.js App Router (`src/app/(frontend)`), SQLite  
**Depends on:** Phase 0 foundations, Household People Hub  
**Approach:** Custom calendar views + server actions (no calendar library)

## Problem

The home route is an empty calendar placeholder. Households cannot create, view, edit, or delete local events from the product UI. Payload admin is not an acceptable primary path.

## Goals

- Day, Week, Month, and Schedule views for household **events**
- Create via header **+** and via click/tap on empty day or time slot (date/time prefilled)
- Edit and delete from an event detail/editor panel
- Profile chips filter the calendar and act as a color legend
- Local events only (`source: local`); sync connectors deferred

## Non-goals (this milestone)

- Tasks area, task CRUD, task completions (Milestones 2–3)
- Calendar sync / `syncedCalendar` / `externalId` / non-local `source`
- Event recurrence (not on `events` schema)
- Drag-to-move / drag-to-resize
- Weather, sleep mode, parental lock

## Roadmap (separate specs/plans)

| Milestone | Focus |
| --- | --- |
| **1 (this)** | Calendar views + event CRUD |
| **2** | Tasks area (Day/Week) + task CRUD + recurrence |
| **3** | Task completions (complete/skip) |

Create “+” on the calendar will later offer Event vs Task; for Milestone 1 it creates **events only**. Milestone 2 extends the same entry points.

## Decisions

| Topic | Choice |
| --- | --- |
| Rendering | Custom React views inside `DisplayShell`; extend existing frontend CSS |
| Mutations | Next.js server actions → Payload Local API + `householdCreateGuard` |
| Create triggers | Header **+** and empty slot/day click |
| Form fields | title, start, end, allDay, assignees, color, notes, location, countdownEnabled |
| Sync fields | Omitted; `source` forced to `local` on create/update from UI |
| Profile chips | Toggle filter + color legend on event chips |
| Unassigned events | Visible when no profile filter is active, or when “show unassigned” is implicit: visible if **all** profiles selected or **none** selected (see Filtering) |
| Editor chrome | Slide-over panel from the stage (not a separate route) |
| Views | Day, Week, Month, Schedule |

## Architecture

```text
Browser (DisplayShell)
  └─ CalendarApp (client)
       ├─ toolbar: view switcher, prev/next/today, +
       ├─ profile chips (filter state)
       ├─ DayView | WeekView | MonthView | ScheduleView
       └─ EventEditor (create | edit)
            └─ server actions createEvent / updateEvent / deleteEvent
                 └─ Payload Local API (events)
```

**Server page (`/`):** `requireOnboarded()`, load profiles + events for an initial date window (e.g. current month ± 1 week, or a generous range such as −1 month / +2 months), pass serializable props into `CalendarApp`.

**Client:** owns view mode, focused date, selected profile IDs, editor open state / draft. After mutations, `revalidatePath('/')` and/or return the saved doc so the client can update local state.

## UI layout & navigation

### Shell

- Keep `DisplayShell` header (household title, date label, Settings).
- Profile chips move from static labels to **toggle buttons** (selected/unselected styles).
- Calendar toolbar sits above the stage content: view tabs (Day | Week | Month | Schedule), period navigation, **+**.

### Views

| View | Behavior |
| --- | --- |
| **Day** | Timed column + all-day row for focused date; click empty hour → create with that start |
| **Week** | 7-day grid (Sunday start to match product research); click empty cell/slot → create |
| **Month** | Month grid; click day cell → create all-day (or timed default start e.g. 9:00) on that date; overflow “+N more” opens day or lists in cell |
| **Schedule** | Chronological list of upcoming (and optionally recent) events in range; row click → edit |

Empty state: when filtered list is empty, show short copy + **Add event** (same as **+**).

### Event chips

- Show title; time when not all-day.
- Color: event `color` if set, else first assignee profile color, else default `COLOR_OPTIONS[0]`.
- Countdown badge optional small mark when `countdownEnabled` (display-only in views; toggle in editor).

### Event editor

- Slide-over panel: Create event / Edit event.
- Fields: title (required), start (required), end, allDay, location, notes, color (`ColorSwatchPicker`), assignees (multi-select household profiles), countdownEnabled.
- Actions: Save; Cancel/close; Delete (edit only, confirm).
- Prefill: from slot/day click (`start`, optional `end` = start + 1h, `allDay` for month day-click if we choose all-day default — **decision:** month day-click prefills `allDay: true`; day/week slot click prefills timed `allDay: false`).

## Filtering & color legend

- Chips are multi-toggle. **Initial state:** all profiles selected.
- An event is visible if:
  - it has no assignees and at least one profile is selected (household-wide events stay visible while browsing), **or**
  - it has ≥1 assignee whose id is in the selected set.
- If the user deselects all profiles: show **no** events (explicit empty) and hint to re-enable a profile.
- Chip appearance uses profile color; selected = filled/emphasized, unselected = muted.

## Data & actions

### Read

- `payload.find` on `events` with `household equals`, `overrideAccess: false`, depth sufficient for assignee ids/names/colors (depth 1).
- Bound by `start`/`end` overlapping the loaded window (implement with simple range: `start <= rangeEnd AND (end >= rangeStart OR end is null)` — document exact `where` in the plan).

### Write (server actions)

Place in `src/lib/calendar/actions.ts` (keep auth actions separate).

| Action | Behavior |
| --- | --- |
| `createEventAction` | Validate fields; set `source: 'local'`; omit sync fields; create with user; `revalidatePath('/')` |
| `updateEventAction` | Same validation; ensure event belongs to active household; keep `source: 'local'` for UI-edited local events |
| `deleteEventAction` | Delete by id if household member can access |

Validation rules:

- `title` non-empty trimmed
- `start` required valid datetime
- if `end` present, `end >= start`
- `color` must be in `COLOR_OPTIONS` when provided
- `assignees` must be profile ids in the active household
- Reject attempts to set `syncedCalendar` / `externalId` from these actions

### Permissions

Any accepted household member can create/read/update/delete events (existing `householdContentAccess` + create-guard). No owner-only restriction for events.

## Components (file map)

| File | Responsibility |
| --- | --- |
| `src/app/(frontend)/page.tsx` | Load data; render `DisplayShell` + `CalendarApp` |
| `src/components/frontend/CalendarApp.tsx` | Client orchestrator (view, date, filter, editor) |
| `src/components/frontend/CalendarToolbar.tsx` | View switcher, nav, + |
| `src/components/frontend/calendar/DayView.tsx` | Day grid |
| `src/components/frontend/calendar/WeekView.tsx` | Week grid |
| `src/components/frontend/calendar/MonthView.tsx` | Month grid |
| `src/components/frontend/calendar/ScheduleView.tsx` | List |
| `src/components/frontend/calendar/EventChip.tsx` | Compact event rendering |
| `src/components/frontend/EventEditor.tsx` | Create/edit form panel |
| `src/components/frontend/ProfileChip.tsx` | Extend to button + selected state |
| `src/lib/calendar/actions.ts` | Server actions |
| `src/lib/calendar/range.ts` | Date window helpers, visibility filter |
| `src/app/(frontend)/styles.css` | Calendar / editor / chip filter styles |

## Error handling

- Action returns `{ error: string }` on validation/auth failure; editor shows inline error.
- Delete requires confirm; on failure keep panel open with error.
- Load failures: page-level error boundary / empty with retry not required for v1 if server render throws to Next error UI.

## Testing

- **Integration:** create/update/delete event actions (household scoping, validation, `source: local`).
- **Unit (optional light):** range overlap helper + profile visibility filter.
- **Manual / e2e later:** four views, + create, slot create, filter chips, edit/delete — Playwright smoke can follow if time; not blocking Milestone 1 plan if int tests cover actions.

## Success criteria

1. Onboarded user sees a working Day/Week/Month/Schedule calendar of local events.
2. Can create an event from **+** and from an empty slot/day with correct prefill.
3. Can edit and delete an event from the editor.
4. Profile chip toggles filter the visible set; colors read as a legend.
5. No sync UI; created events persist with `source: local`.
