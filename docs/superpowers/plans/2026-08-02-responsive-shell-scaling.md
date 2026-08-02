# Responsive Shell Scaling Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the frontend display shell and all home modes (Calendar, Tasks, Lists, Meals, Rewards) scale cleanly on phone, laptop, and wall display with no overlapping controls.

**Architecture:** Add shared density CSS variables and three breakpoints in `styles.css`. Wire shell/chrome/content rules to those tokens. Prefer CSS grid/flex stacking; only add thin toolbar wrappers in TSX if CSS cannot prevent collisions.

**Tech Stack:** Next.js App Router frontend, plain CSS in `src/app/(frontend)/styles.css`, existing React toolbar components.

## Global Constraints

- Scope: spacing, stacking, and scale only — no brand redesign, no data/logic rewrites.
- Breakpoints: phone `max-width: 640px`; laptop default mid band; wall `min-width: 1101px`.
- Prefer CSS-only; markup wrappers only for shared toolbars if required.
- User review gate: stop after each task for review before starting the next.
- Do not commit unless the user asks (plan commit steps are optional prompts).

## File map

| File | Role |
|------|------|
| `src/app/(frontend)/styles.css` | Tokens, breakpoints, chrome + content density |
| `src/components/frontend/CalendarToolbar.tsx` | Optional wrapper only if CSS fails |
| `src/components/frontend/TasksToolbar.tsx` | Mirror CalendarToolbar structure |
| `src/components/frontend/HomeShell.tsx` | Only if mode-switch needs structural help |
| `src/components/frontend/MealsApp.tsx` | Only if meals toolbar needs structural help |

---

### Task 1: Layout tokens and breakpoint foundation

**Files:**
- Modify: `src/app/(frontend)/styles.css` (`:root` and new media blocks near top after `:root`)

**Interfaces:**
- Consumes: existing CSS custom properties (`--stage-line`, colors, etc.)
- Produces: `--space-1`…`--space-5`, `--chrome-gap`, `--content-gap`, `--control-pad-y`, `--control-pad-x`, `--touch-min`, `--shell-pad`, `--stage-pad` with phone/wall overrides

- [ ] **Step 1: Add token block to `:root`**

Insert after existing `:root` color tokens (do not remove colors):

```css
  --space-1: 0.25rem;
  --space-2: 0.5rem;
  --space-3: 0.75rem;
  --space-4: 1rem;
  --space-5: 1.25rem;

  --chrome-gap: var(--space-3);
  --content-gap: var(--space-2);
  --control-pad-y: 0.4rem;
  --control-pad-x: 0.7rem;
  --touch-min: 2.25rem;

  --shell-pad: clamp(0.75rem, 1.5vw, 1.5rem);
  --stage-pad: clamp(0.55rem, 1.2vw, 1rem);
```

- [ ] **Step 2: Add phone + wall override blocks**

Place immediately after `:root` (or after `body` if cleaner):

```css
@media (max-width: 640px) {
  :root {
    --chrome-gap: var(--space-2);
    --content-gap: var(--space-2);
    --control-pad-y: 0.5rem;
    --control-pad-x: 0.75rem;
    --touch-min: 2.75rem;
    --shell-pad: 0.65rem;
    --stage-pad: 0.5rem;
  }
}

@media (min-width: 1101px) {
  :root {
    --chrome-gap: var(--space-4);
    --content-gap: var(--space-3);
    --control-pad-y: 0.45rem;
    --control-pad-x: 0.85rem;
    --touch-min: 2.5rem;
    --shell-pad: clamp(1rem, 1.6vw, 1.75rem);
    --stage-pad: clamp(0.75rem, 1.3vw, 1.15rem);
  }
}
```

- [ ] **Step 3: Point shell padding at tokens**

Update `.display-shell-bg` and `.display-shell` padding to use `var(--shell-pad)` (keep border-radius/shadows). Update `.display-shell` gap to `var(--chrome-gap)`.

- [ ] **Step 4: Smoke-check**

Run: load app, resize to ~390 and ~1280 — tokens should not break layout yet (visual only).

- [ ] **Step 5: Pause for user review** (do not start Task 2 until approved)

---

### Task 2: Shell header, mode switch, shared toolbars

**Files:**
- Modify: `src/app/(frontend)/styles.css` (`.display-shell__header*`, `.home-shell__mode-*`, `.calendar-toolbar*`, meals toolbar classes as needed)
- Modify only if required: `CalendarToolbar.tsx`, `TasksToolbar.tsx`

**Interfaces:**
- Consumes: tokens from Task 1
- Produces: non-overlapping chrome at 390 / 800 / 1280+

- [ ] **Step 1: Header + mode switch**

- Header: `gap: var(--chrome-gap)`; at `max-width: 640px` force column; migrate any `860px`-only header stacking to include 640 or replace with 640/1101 system when editing that block.
- Mode tabs: `min-height: var(--touch-min)`; `padding: var(--control-pad-y) var(--control-pad-x)`; phone: `width: 100%` on switch, `flex-wrap: wrap`.

- [ ] **Step 2: Shared `.calendar-toolbar` stacking**

Laptop+: keep flex space-between with `gap: var(--chrome-gap)`.

Phone:

```css
@media (max-width: 640px) {
  .calendar-toolbar {
    display: grid;
    grid-template-columns: 1fr auto;
    grid-template-areas:
      'views create'
      'period period';
    align-items: center;
    gap: var(--chrome-gap);
  }
  .calendar-toolbar__views { grid-area: views; }
  .calendar-toolbar__period { grid-area: period; justify-content: flex-start; flex: unset; }
  .calendar-toolbar__create { grid-area: create; }
}
```

Also set nav/create min sizes to `var(--touch-min)`.

- [ ] **Step 3: Meals toolbar parity**

Ensure `.meals-app__toolbar` stacks mode toggle above week nav on phone; gaps use tokens.

- [ ] **Step 4: Markup fallback (only if Step 2 still overlaps)**

Add wrappers with classes `calendar-toolbar__views`, `calendar-toolbar__period` already present — if structure lacks a single create sibling, adjust JSX to match grid areas. Mirror in `TasksToolbar.tsx`.

- [ ] **Step 5: Verify at 390 / 800 / 1280** — mode switch + calendar/tasks/meals toolbars have no overlap.

- [ ] **Step 6: Pause for user review**

---

### Task 3: Calendar content views

**Files:**
- Modify: `src/app/(frontend)/styles.css` (`.calendar-day*`, `.calendar-week*`, `.calendar-month*`, `.calendar-schedule*` / schedule classes, `.event-chip*`, `.calendar-app`)

**Interfaces:**
- Consumes: `--content-gap`, `--stage-pad`, breakpoints
- Produces: readable day/week/month/schedule without control collisions

- [ ] **Step 1: App stage padding**

`.calendar-app` → `padding: var(--stage-pad); gap: var(--content-gap);`

- [ ] **Step 2: Day / week / month density**

Increase cell/chip gaps to `var(--content-gap)` / `var(--space-1)` as appropriate. Keep phone horizontal scroll + `minmax` columns; ensure week header buttons remain tappable (min height).

- [ ] **Step 3: Schedule + chips**

Schedule rows: clearer vertical gap. Chips: consistent padding; no permanent cover of neighbors.

- [ ] **Step 4: Verify all four calendar views at three widths**

- [ ] **Step 5: Pause for user review**

---

### Task 4: Tasks content views

**Files:**
- Modify: `src/app/(frontend)/styles.css` (`.tasks-*` rules, `.tasks-toolbar` if distinct)

**Interfaces:**
- Consumes: shared toolbar rules from Task 2; content tokens
- Produces: tasks day/period layouts with non-overlapping row actions

- [ ] **Step 1: Align tasks app padding/gaps with calendar tokens**

- [ ] **Step 2: Fix task row / day view spacing so complete controls don’t overlap titles**

- [ ] **Step 3: Verify tasks views at three widths**

- [ ] **Step 4: Pause for user review**

---

### Task 5: Lists, Meals, Rewards content

**Files:**
- Modify: `src/app/(frontend)/styles.css` (`.lists-app*`, `.list-*`, `.meals-app*`, `.meal-*`, `.recipe-*`, `.rewards-*`)

**Interfaces:**
- Consumes: tokens + breakpoints
- Produces: stacked/readable panels; no overlapping headers/actions

- [ ] **Step 1: Lists** — phone stack rail over checklist; header actions wrap with `var(--chrome-gap)`

- [ ] **Step 2: Meals** — week grid scroll + slot hit targets; recipe box header wrap

- [ ] **Step 3: Rewards** — fewer columns on phone; card actions wrap

- [ ] **Step 4: Full-mode pass at 390 / 800 / 1280**

- [ ] **Step 5: Pause for user review / done**

---

## Execution note

Per user preference, implement **one task at a time**, then wait for code review before the next task. Prefer a cheaper implementation subagent for CSS/TSX edits after the parent locks instructions for that task.
