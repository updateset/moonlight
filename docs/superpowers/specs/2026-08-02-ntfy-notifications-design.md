# ntfy Notifications Design

**Date:** 2026-08-02  
**Status:** Approved

## Problem

Household members have no push path for upcoming events or chores. Research (Skylight Calendar 2 reviews) calls out missing push notifications as a gap versus phone calendars.

## Goal

Let each profile configure an [ntfy](https://ntfy.sh) topic, then opt in per event/chore with a lead time so assignees receive a push before the item is due.

## Decisions

| Topic | Choice |
|-------|--------|
| Transport | ntfy HTTP publish (`POST {server}/{topic}`) |
| Connection settings | On **profile** (`ntfy` group) |
| Lead time | On each **event/task** (`notifyMinutesBefore`) |
| Opt-in | Per-item checkbox (`notifyEnabled`) |
| Recipients | Every **assignee** with `ntfy.enabled` and a non-empty `topic` |
| Tasks v1 | **Chores with `dueDate` only**; skip routines and unassigned chores |
| Empty assignees | No send |
| Deduping | `notifySentAt` set after at least one successful publish for that item |
| Auth | Optional Bearer `accessToken` for private topics |
| Scheduling | Payload jobs queue, cron every minute (same pattern as Google Calendar sync) |

## Profile fields (`ntfy` group)

| Field | Type | Notes |
|-------|------|-------|
| `enabled` | checkbox | Master switch; default false |
| `serverUrl` | text | Default `https://ntfy.sh`; trailing slash stripped at send time |
| `topic` | text | Required when `enabled` is true (validated in UI/action) |
| `accessToken` | text | Optional; sent as `Authorization: Bearer …` |

## Event / task fields

| Field | Type | Notes |
|-------|------|-------|
| `notifyEnabled` | checkbox | “Notify assignees before this …” |
| `notifyMinutesBefore` | number | Minutes before start/due; min 0; default 15; UI when enabled |
| `notifySentAt` | date | Hidden from normal admin/editor; set by job |

## Notify-at calculation

- **Event:** `notifyAt = start - notifyMinutesBefore minutes` (use stored ISO `start`).
- **Chore:** build due datetime from `dueDate` + optional `dueTime` (`HH:mm`); if no `dueTime`, use local start-of-day for that date key. Then `notifyAt = due - notifyMinutesBefore`.
- Job considers an item due to send when `notifyAt <= now` and `notifyAt >= now - lookback` (lookback ~10 minutes so brief downtime does not miss forever) and `notifySentAt` is null and `notifyEnabled` is true.

## Message shape

- **Title:** event/task title  
- **Body:** short line with when (and location for events when set)  
- **Headers:** `Title`, optional `Tags` (`calendar` / `ballot_box_with_check`), `Priority` default

## Error handling

- Missing topic / disabled ntfy on a profile: skip that assignee.
- HTTP failure for one assignee: continue others; only set `notifySentAt` if **at least one** publish succeeded (avoid infinite retry storms if all fail forever — log failures; leave `notifySentAt` null so next minute retries within lookback; once lookback passes, item is skipped — acceptable for v1).
- Invalid `serverUrl`: skip that profile’s send.

## Components & data flow

```mermaid
flowchart LR
  profile[Profile.ntfy] --> job[sendDueNotifications job]
  event[Event.notify*] --> job
  task[Task.notify*] --> job
  job --> send[lib/ntfy/send]
  send --> ntfyServer[ntfy server]
  job --> mark[notifySentAt]
```

1. **Members settings** — edit profile ntfy fields via `updateProfileAction`.
2. **Event / Task editors** — checkbox + minutes; persist through existing write helpers.
3. **`src/lib/ntfy/send.ts`** — publish helper.
4. **`src/lib/ntfy/dueNotify.ts`** — find candidates, resolve assignees, send, mark sent.
5. **`src/jobs/sendDueNotifications.ts`** — Payload task registered next to Google sync.

## Testing

- Unit: notify-at / due-datetime helpers (chore with/without `dueTime`, event lead time).
- Unit/int: send URL building (trailing slash, Bearer header).
- Manual: enable ntfy on a profile topic, create event with notify + short lead, wait for job, confirm phone/web subscription.

## Out of scope (v1)

- Routines and “Up for Grabs” unassigned chores
- Per-person notify flags beyond assignees
- Clearing `notifySentAt` when start/due/minutes change (follow-up)
- Household-level default topic
- Email / web push alternatives
