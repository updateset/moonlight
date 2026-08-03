# Countdown Hover Tooltip Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show a custom hover/focus tooltip on the countdown ● that displays smart remaining time until the event.

**Architecture:** Pure `formatCountdownLabel` helper; `EventChip` owns the ● + tooltip; calendar views pass `start`/`end`.

**Tech Stack:** React client components, existing CSS in `styles.css`, Vitest for unit tests.

## Global Constraints

- Custom styled tooltip only (not native `title` as primary UX).
- Smart units: days → hours → minutes; past → `Started` / `Ended`.
- No live ticking in v1.
- Minimal file changes; no new dependencies.
- Do not commit unless the user asks.

---

### Task 1: `formatCountdownLabel` helper (TDD)

**Files:**
- Create: `src/lib/calendar/formatCountdownLabel.ts`
- Create: `tests/int/format-countdown-label.int.spec.ts` (or colocated unit test matching repo pattern)

- [ ] Write failing tests for days/hours/minutes/Started/Ended/singular-plural
- [ ] Implement `formatCountdownLabel(start: string, end?: string | null, now?: Date | number): string | null`
- [ ] Run tests until green

### Task 2: EventChip tooltip UI

**Files:**
- Modify: `src/components/frontend/calendar/EventChip.tsx`
- Modify: `src/app/(frontend)/styles.css`

- [ ] Add optional `start` / `end` props
- [ ] When `countdown` and valid label, render focusable ● with hover/focus tooltip
- [ ] Add CSS for tooltip bubble above marker
- [ ] Stop click on ● from bubbling if it would conflict with chip `onClick` (tooltip control should not open editor twice awkwardly — prefer `pointer-events` on marker inside button, or compute label for `title`-like span with CSS `:hover`/`:focus-within` without nested buttons)

**Note:** Chip is often a `<button>`. Do not nest a button. Use CSS `:hover` / `:focus-within` on a `span.event-chip__countdown` (tabindex only if needed) or put `title`-replacement tooltip via parent `:has()` / child hover without nested interactive elements. Preferred: non-nested `<span class="event-chip__countdown" tabIndex={0}>` is invalid inside button for focus in some browsers — best: show tooltip on chip hover when countdown is enabled, anchored near the ●, OR use pure CSS tooltip on the ● span inside the button (hover of span works; focus uses chip focus-visible). Spec: hover/focus of the ● — inside a button, use CSS `span:hover .tooltip` / chip `focus-within` showing tooltip when countdown present.

### Task 3: Wire views

**Files:**
- Modify: `MonthView.tsx`, `WeekView.tsx`, `DayView.tsx`, `ScheduleView.tsx`

- [ ] Pass `start={event.start}` and `end={event.end}` to every `EventChip`

### Task 4: Verify

- [ ] Run unit tests for the helper
- [ ] Smoke-check TypeScript on touched files if practical
