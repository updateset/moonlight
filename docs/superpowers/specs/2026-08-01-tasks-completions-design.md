# Tasks Area + Completions — Design

**Date:** 2026-08-01  
**Status:** Approved for implementation  
**Stack:** Payload CMS 3.87, Next.js App Router, SQLite  
**Depends on:** Calendar + Event CRUD (Milestone 1)  
**Approach:** Custom Tasks Day/Week UI + server actions (mirrors event patterns)

## Problem

Events work on `/`, but chores/routines and completions have no product UI. Research product keeps tasks in a separate Tasks surface with Day/Week views.

## Goals

- Home shell switches between **Calendar** and **Tasks**
- Tasks Day + Week views for chores and routines
- Task create/edit/delete (chore vs routine, recurrence, assignees, color, emoji, description, kind-specific fields, starValue)
- Create from Tasks **+** and from Calendar **+** via Event | Task choice
- Mark complete / skip / incomplete via `task-completions` (hook already awards stars when status → complete)
- Profile chips filter tasks (same visibility rules as events); Up for Grabs (empty assignees) visible when any profile selected

## Non-goals

- Rewards redeem UI / star balance display polish (ledger hook may still run)
- Lists / grocery
- Habit streak charts beyond `habitTracking` flag on the task
- Multi-household

## Decisions

| Topic | Choice |
| --- | --- |
| Navigation | Top-level **Calendar \| Tasks** toggle in display stage (above toolbars) |
| Task views | Day + Week only (Sunday week start) |
| Day layout | Routines grouped Morning / Afternoon / Evening; chores in a Chores section (due that day or recurring instance) |
| Week layout | Columns Sun–Sat; task chips per day; optional profile focus not required (use chip filter) |
| Completions | One `task-completions` row per `(task, profile, date)`; UI toggles status `complete` ↔ `incomplete`; Skip sets `skipped` |
| Who completes | For assigned tasks: each visible assignee can complete for themselves (row shows per-assignee controls when multiple). For Up for Grabs: complete as the first selected profile (or sole profile); if none selected, prompt via disabled state |
| Recurrence display | Expand instances client-side for the visible window using `recurrence.frequency/interval/endDate` |
| Editor | Same slide-over pattern as `EventEditor` |
| Calendar + button | Opens type picker: Event (existing flow) or Task (opens TaskEditor) |

## Architecture

```text
/ page loads profiles + events + tasks + completions(window)
  → DisplayShell hideProfiles
       → HomeShell (client): mode calendar | tasks
            → CalendarApp (existing; + opens type picker)
            → TasksApp
                 ├─ toolbar Day|Week, nav, +
                 ├─ profile filters
                 ├─ TasksDayView | TasksWeekView
                 └─ TaskEditor
            → completion actions upsert task-completions
```

## Occurrence rules

Given a local calendar date `D`:

- **frequency none:** chore appears if `dueDate` is `D` (date-only); routine with none appears on `D` only if we treat “none” as one-off — **decision:** routines with `none` appear every day in views until deleted (daily checklist); chores with `none` appear only on `dueDate` (if no dueDate, show under Up for Grabs / undated bucket on Day view only)
- **daily:** every `interval` days from created/due anchor — **simplify v1:** every day while `D <= endDate` (if set); ignore interval>1 beyond storing it (interval applied: appear if dayDiff % interval === 0 from dueDate or createdAt date)
- **weekly:** same weekday as anchor (`dueDate` or `createdAt`), every `interval` weeks
- **monthly:** same day-of-month as anchor, every `interval` months

Anchor: chore uses `dueDate` else `createdAt`; routine uses `createdAt` date.

## Data actions

| Action | Behavior |
| --- | --- |
| `createTaskAction` / `updateTaskAction` / `deleteTaskAction` | Validate; household-scoped; revalidate `/` |
| `setTaskCompletionAction` | Upsert by task+profile+date; status complete\|skipped\|incomplete |

## Components

| File | Role |
| --- | --- |
| `HomeShell.tsx` | Calendar \| Tasks mode switch; hosts CalendarApp / TasksApp |
| `TasksApp.tsx` | Orchestrator |
| `TasksToolbar.tsx` | Day/Week, nav, + |
| `tasks/TasksDayView.tsx` | Day sections |
| `tasks/TasksWeekView.tsx` | Week grid |
| `tasks/TaskRow.tsx` | Title, emoji, complete/skip controls |
| `TaskEditor.tsx` | Create/edit form |
| `CreateTypePicker.tsx` | Event vs Task chooser |
| `lib/tasks/actions.ts`, `taskWrite.ts`, `occurrence.ts`, `types.ts` | Server + helpers |

## Success criteria

1. Switch Calendar ↔ Tasks on home  
2. Create/edit/delete chore and routine with recurrence fields  
3. Day/Week show correct instances; filter by profile  
4. Complete/skip/incomplete persists via `task-completions`  
5. Calendar **+** can create Event or Task  

## Testing

- Unit: occurrence helpers  
- Int: task write + completion upsert helpers (mirror calendar actions pattern)
