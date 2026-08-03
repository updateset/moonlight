# Countdown Hover Tooltip Design

**Date:** 2026-08-01  
**Status:** Approved

## Problem

The event editor’s “Show countdown” checkbox only renders a ● marker on calendar chips. That looks like a countdown feature but never explains remaining time, so the control feels misleading.

## Goal

When countdown is enabled, hovering (or focusing) the ● shows how much time remains until the event starts, using smart time units.

## Decisions

| Topic | Choice |
|-------|--------|
| Remaining-time style | Smart units: days → hours → minutes |
| Past events | `Started` after start; `Ended` after end when `end` is set |
| Tooltip UI | Custom styled tooltip (not native `title`) |
| Architecture | Pass `start`/`end` into `EventChip`; format label inside the chip via a pure helper |

## Behavior

- Marker and tooltip appear only when `countdownEnabled` is true.
- Tooltip opens on hover and keyboard focus of the ● control.
- Label rules (compare against `now`, default `Date.now()`):
  - If `end` is set and `now >= end` → `Ended`
  - Else if `now >= start` → `Started`
  - Else if remaining ≥ 24 hours → `N days left` (`N = ceil(hours / 24)`)
  - Else if remaining ≥ 1 hour → `N hours left` (`N = ceil(hours)`)
  - Else → `N minutes left` (`N = max(1, ceil(minutes))` while still before start)
- All-day events use the event’s `start` ISO as stored (no special rewrite beyond using that timestamp).
- No live ticking in v1; label is computed when the tooltip is shown / chip renders.

## Components & data flow

1. **`formatCountdownLabel(start, end?, now?)`** in `src/lib/calendar/` — pure string helper, unit-tested.
2. **`EventChip`** — accepts optional `start` / `end`; when `countdown` is true, ● is a focusable control with a CSS-positioned tooltip above the marker.
3. **Month / Week / Day / Schedule views** — pass `event.start` and `event.end` into each `EventChip`.
4. **Styles** in `styles.css` — small tooltip bubble for `.event-chip__countdown` (no new dependencies).

## Error handling

- Invalid/missing `start` while countdown is on: hide tooltip text (or omit tooltip); still show ● only if countdown flag is on and start is valid. Prefer: if `start` missing/invalid, do not render tooltip content.
- Missing `end`: never show `Ended`; stay on `Started` after start.

## Testing

- Unit tests for `formatCountdownLabel` covering: days, hours, minutes, Started, Ended, missing end, singular/plural (`1 day left` / `2 days left`).
- Manual: enable countdown on an upcoming event, hover ● in month/week/day/schedule and confirm label.

## Out of scope

- Live-updating countdown every second
- Countdown shown as chip body text (not hover)
- Native `title` attribute fallback as primary UX
- Changing the event editor checkbox copy beyond existing “Show countdown”
