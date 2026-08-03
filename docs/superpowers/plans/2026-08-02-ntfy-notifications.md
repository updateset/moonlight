# ntfy Notifications Implementation Plan

> **For agentic workers:** Implement task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Pause for human review between tasks unless the user asks to continue.

**Goal:** Profile ntfy settings + per event/chore notify checkbox and lead time; minute job pushes to assignees’ topics.

**Architecture:** Payload fields on `profiles` / `events` / `tasks`; thin `lib/ntfy` publish + due scanner; scheduled Payload task; wire Members settings and Event/Task editors through existing actions/write helpers.

**Tech Stack:** Payload CMS collections + jobs, Next.js server actions, React editors, Vitest, ntfy HTTP API (no new npm dependency).

## Global Constraints

- Minimal diffs; mirror `countdownEnabled` / Google Calendar job patterns.
- Recipients = assignees with `ntfy.enabled` and topic.
- Tasks v1 = chores with `dueDate` only.
- Do not commit unless the user asks.
- Use `rtk` prefix for shell commands when available.

---

### Task 1: Schema + types

**Files:**
- Modify: `src/collections/Profiles.ts`
- Modify: `src/collections/Events.ts`
- Modify: `src/collections/Tasks.ts`
- Regenerate: `src/payload-types.ts`

- [x] Add `ntfy` group on profiles: `enabled`, `serverUrl` (default `https://ntfy.sh`), `topic`, `accessToken`
- [x] Add on events and tasks: `notifyEnabled` (default false), `notifyMinutesBefore` (number, default 15, min 0, condition when enabled), `notifySentAt` (date, `admin.readOnly` / hidden from create UI)
- [x] Run Payload typegen / `pnpm` script used by this repo for `payload-types.ts`

### Task 2: ntfy lib + job

**Files:**
- Create: `src/lib/ntfy/send.ts`
- Create: `src/lib/ntfy/dueNotify.ts`
- Create: `src/jobs/sendDueNotifications.ts`
- Modify: `src/payload.config.ts` (register task)
- Create: `tests/unit/ntfy-due.unit.spec.ts` (or matching repo unit path)

- [x] `sendNtfyMessage({ serverUrl, topic, accessToken?, title, body, tags? })`
- [x] Resolve chore due instant; compute `notifyAt`; scan events/tasks in lookback window; send to eligible assignees; set `notifySentAt` when ≥1 success
- [x] Task slug `sendDueNotifications`, schedule `* * * * *`, retries low
- [x] Unit tests for due/notifyAt helpers

### Task 3: Profile settings UI

**Files:**
- Modify: `src/lib/auth/actions.ts` (`updateProfileAction`)
- Modify: `src/components/frontend/MembersSettings.tsx`
- Modify: `src/app/(frontend)/settings/members/page.tsx` if profile props need ntfy fields

- [x] Persist ntfy fields from form
- [x] Validate: if enabled, topic required
- [x] UI block per profile: enable, server URL, topic, access token (password-style input)

### Task 4: Event / Task editors

**Files:**
- Modify: `src/lib/calendar/eventWrite.ts`, `types.ts`, `actions` if needed
- Modify: `src/components/frontend/EventEditor.tsx`, `CalendarApp.tsx`
- Modify: `src/lib/tasks/taskWrite.ts`, `types.ts`
- Modify: `src/components/frontend/TaskEditor.tsx`, `TasksApp.tsx`
- Modify: Google map path if it must set defaults (`mapGoogleEvent.ts` → `notifyEnabled: false`)

- [x] Draft/DTO/write include `notifyEnabled` + `notifyMinutesBefore`
- [x] Editor checkboxes + minutes input (show minutes when enabled)
- [x] Task editor: show notify controls for chores (due date recommended copy)

### Task 5: Verify

- [x] Unit tests green
- [ ] `rtk tsc` / project typecheck on touched surface if practical
- [ ] Manual smoke: profile ntfy + short-lead event
