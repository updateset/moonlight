# Tasks Area + Completions Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Tasks Day/Week surface with chore/routine CRUD, recurrence-aware instances, completions (complete/skip/incomplete), and Calendar **+** Event|Task picker.

**Architecture:** Mirror calendar pattern — `taskWrite` helpers + thin server actions; `TasksApp` client orchestrator; `HomeShell` switches Calendar/Tasks; occurrence expansion in `occurrence.ts`.

**Tech Stack:** Payload 3.87, Next.js App Router, React 19, Vitest, existing frontend CSS.

## Global Constraints

- Spec: `docs/superpowers/specs/2026-08-01-tasks-completions-design.md`
- Match `src/lib/calendar/eventWrite.ts` + `actions.ts` patterns
- Reuse `ColorSwatchPicker`, `ProfileChip`, EventEditor sheet CSS patterns (`.task-editor*` ok)
- Imports at file top only; minimal diffs; `rtk` for shell
- Star ledger hook already runs on completion → complete; do not duplicate star logic in UI

## File structure

| File | Responsibility |
| --- | --- |
| `src/lib/tasks/types.ts` | DTOs |
| `src/lib/tasks/occurrence.ts` | Instance expansion |
| `src/lib/tasks/taskWrite.ts` | Validate + CRUD helpers |
| `src/lib/tasks/completionWrite.ts` | Upsert completion helper |
| `src/lib/tasks/actions.ts` | Server actions |
| `src/components/frontend/HomeShell.tsx` | Calendar \| Tasks switch |
| `src/components/frontend/TasksApp.tsx` | Tasks orchestrator |
| `src/components/frontend/TasksToolbar.tsx` | Toolbar |
| `src/components/frontend/TaskEditor.tsx` | Form sheet |
| `src/components/frontend/CreateTypePicker.tsx` | Event vs Task |
| `src/components/frontend/tasks/TasksDayView.tsx` | Day view |
| `src/components/frontend/tasks/TasksWeekView.tsx` | Week view |
| `src/components/frontend/tasks/TaskRow.tsx` | Row + completion controls |
| `src/components/frontend/CalendarApp.tsx` | Wire type picker on + |
| `src/app/(frontend)/page.tsx` | Load tasks + completions |
| `tests/unit/task-occurrence.unit.spec.ts` | Occurrence tests |
| `tests/int/task-actions.int.spec.ts` | Write + completion tests |

---

### Task 1: Types + occurrence helpers (TDD)

**Files:** Create `src/lib/tasks/types.ts`, `src/lib/tasks/occurrence.ts`, `tests/unit/task-occurrence.unit.spec.ts`

**Produces:**
```ts
export type TaskKind = 'chore' | 'routine'
export type TimeOfDay = 'morning' | 'afternoon' | 'evening'
export type CompletionStatus = 'complete' | 'skipped' | 'incomplete'

export type TaskDTO = {
  id: string
  kind: TaskKind
  title: string
  emoji: string | null
  description: string | null
  color: string | null
  assignees: string[]
  recurrence: {
    frequency: 'none' | 'daily' | 'weekly' | 'monthly'
    interval: number
    endDate: string | null
  }
  dueDate: string | null
  dueTime: string | null
  timeOfDay: TimeOfDay | null
  habitTracking: boolean
  starValue: number
  createdAt: string
}

export type TaskCompletionDTO = {
  id: string
  taskId: string
  profileId: string
  date: string // YYYY-MM-DD
  status: CompletionStatus
}

export type TaskInstance = {
  taskId: string
  date: string // YYYY-MM-DD local
  task: TaskDTO
}

export function toDateKey(d: Date): string
export function taskOccursOnDate(task: TaskDTO, date: Date): boolean
export function expandTasksForRange(tasks: TaskDTO[], rangeStart: Date, rangeEnd: Date): TaskInstance[]
```

Occurrence rules per spec. Unit tests cover: chore dueDate only; daily; weekly weekday; endDate cutoff; routine none = every day.

- [ ] Write tests → fail → implement → pass → commit `feat: add task occurrence helpers`

---

### Task 2: Task + completion write helpers + actions (TDD)

**Files:** `src/lib/tasks/taskWrite.ts`, `completionWrite.ts`, `actions.ts`, `tests/int/task-actions.int.spec.ts`

**Produces:**
- `TaskWriteInput` with all editor fields
- `validateTaskWrite`, `createTaskForUser`, `updateTaskForUser`, `deleteTaskForUser`, `mapTaskToDTO`
- `setCompletionForUser(payload, user, householdId, { taskId, profileId, date, status })` upsert (find existing by task+profile+date, update or create)
- Server actions: `createTaskAction`, `updateTaskAction`, `deleteTaskAction`, `setTaskCompletionAction`

Tests: create chore; reject empty title; update; delete; set complete; set skipped; cross-household denied.

- [ ] Implement + tests pass → commit `feat: add task and completion server actions`

---

### Task 3: TaskEditor + CreateTypePicker + TaskRow

**Files:** `TaskEditor.tsx`, `CreateTypePicker.tsx`, `tasks/TaskRow.tsx`, styles

TaskEditor fields: kind, title, emoji, description, color, assignees, recurrence (frequency, interval, endDate), chore dueDate/dueTime, routine timeOfDay/habitTracking, starValue. Mirror EventEditor sheet styling (`.task-editor` can share/extend event-editor padding patterns).

CreateTypePicker: small modal/sheet — Event | Task | Cancel.

TaskRow: emoji+title+color; buttons Complete / Skip / (clear to incomplete if set); shows status; `onEdit`; `onSetStatus(profileId, status)`.

- [ ] Commit `feat: add task editor picker and task row`

---

### Task 4: TasksDayView + TasksWeekView + TasksToolbar + TasksApp

**Files:** views, toolbar, TasksApp, styles

TasksApp state: view day|week, focusDate, selectedProfileIds (all), tasks, completions, editor, filter with `isEventVisibleForProfiles`-equivalent for tasks (reuse calendar helper with assignees).

Day: sections Morning/Afternoon/Evening (routines by timeOfDay; missing timeOfDay → Afternoon), Chores, Undated chores.
Week: 7 columns; instances per day via `expandTasksForRange`.

Wire completion via `setTaskCompletionAction`; refresh local completions state.

- [ ] Commit `feat: add tasks day and week views`

---

### Task 5: HomeShell + page load + CalendarApp type picker

**Files:** `HomeShell.tsx`, `page.tsx`, `CalendarApp.tsx`, styles

- page loads tasks (household, limit 200) + completions for date window (rangeStart..rangeEnd)
- HomeShell: tabs Calendar | Tasks; render CalendarApp or TasksApp
- CalendarApp `onCreate` opens CreateTypePicker; Event → existing editor; Task → lift callback or render TaskEditor from HomeShell

**Preferred:** HomeShell owns both editors' create entry from picker; pass `onRequestCreateTask` into CalendarApp and replace bare `onCreate` with picker inside CalendarApp that calls `onCreateEvent` (internal) or `onCreateTask` (prop).

- [ ] Commit `feat: wire tasks surface and create type picker`
- [ ] Run unit + int task tests

---

## Self-review

Spec coverage: navigation, Day/Week, CRUD, recurrence display, completions, calendar picker — Tasks 1–5. No sync/rewards UI.
