# Responsive Shell Scaling Design

**Date:** 2026-08-02  
**Status:** Approved for implementation (user directed full design → build)

## Problem

The frontend display shell feels cramped across modes. Toolbar and mode controls collide or sit too close; calendar and other content grids feel packed. This must work on **phone**, **laptop**, and **wall display**.

## Goals

1. No overlapping interactive controls at any supported width.
2. Clear stacking of chrome (header, mode tabs, toolbars) on narrow viewports.
3. Content areas (grids, chips, lists, meals) gain consistent spacing and readable density.
4. One shared scale system so Calendar / Tasks / Lists / Meals / Rewards stay visually aligned.

## Non-goals

- Redesigning visual brand (colors, fonts, card language).
- Rewriting React view logic or data fetching.
- Pixel-perfect Skylight hardware emulation.
- Splitting `styles.css` into modules (out of scope unless a task becomes unmaintainable).

## Approach

**Shared layout tokens + three breakpoints**, applied CSS-first in `src/app/(frontend)/styles.css`. Change component markup only where a single flex row cannot stack cleanly (most likely shared toolbars / mode switch).

## Breakpoints

Consolidate scattered `@media` usage onto these bands:

| Band | Range | Intent |
|------|--------|--------|
| Phone | `max-width: 640px` | Stack chrome; horizontal scroll for wide grids; 44px min touch where practical |
| Laptop | `641px`–`1100px` | Wrap with healthy gaps; keep single-row chrome when space allows |
| Wall | `min-width: 1101px` | Roomier padding, larger type/controls for distance viewing |

Existing one-off breakpoints (768 / 860 / 960) should be migrated into these three when touched; do not invent new midpoints without cause.

## Layout tokens (`:root`)

Introduce CSS variables (names exact for implementers):

```css
:root {
  /* density */
  --space-1: 0.25rem;
  --space-2: 0.5rem;
  --space-3: 0.75rem;
  --space-4: 1rem;
  --space-5: 1.25rem;

  --chrome-gap: var(--space-3);
  --content-gap: var(--space-2);
  --control-pad-y: 0.4rem;
  --control-pad-x: 0.7rem;
  --touch-min: 2.25rem; /* ~36px laptop default */

  --shell-pad: clamp(0.75rem, 1.5vw, 1.5rem);
  --stage-pad: clamp(0.55rem, 1.2vw, 1rem);
}
```

Phone overrides (inside `@media (max-width: 640px)`):

- `--chrome-gap: var(--space-2)`
- `--control-pad-y/x` slightly larger for touch
- `--touch-min: 2.75rem` (~44px)

Wall overrides (`@media (min-width: 1101px)`):

- Increase `--shell-pad`, `--stage-pad`, `--chrome-gap`, toolbar label size

Wire shared chrome/content rules to these tokens instead of hard-coded rem where those rules are edited.

## Chrome stacking rules

### Display shell header

- Phone: column stack (already partial at 860px) — keep title block above profiles/settings; ensure actions do not overlap title.
- Laptop/wall: row with `space-between`, `align-items: center`, `gap: var(--chrome-gap)`, allow profile chips to wrap.

### Home mode switch (`home-shell__mode-switch`)

- Phone: full width of content; `flex-wrap: wrap`; tabs grow with comfortable padding (`min-height: var(--touch-min)`).
- Laptop/wall: inline cluster; do not shrink tabs below readable padding.

### Shared calendar/tasks toolbar (`.calendar-toolbar`)

Default (laptop+): three zones — views | period | create — with `gap: var(--chrome-gap)` and wrap.

Phone: CSS grid on the same class (prefer no markup change):

```
row 1: [ view tabs ........ ] [ create ]
row 2: [ nav + period label ............. ]
```

If grid alone cannot prevent collision, add a single wrapper in `CalendarToolbar.tsx` / `TasksToolbar.tsx` (identical structure) — no behavior change.

### Meals / lists / rewards toolbars

Same stacking principles: wrap first; on phone, mode toggles and week nav on separate rows; create/actions never overlap labels.

## Content density rules

### Calendar Day / Week / Month / Schedule

- Increase cell padding and chip gaps via tokens (`--content-gap`).
- Phone: keep horizontal scroll for week/month with `minmax` columns (existing pattern); ensure header buttons and day headers do not sit under chips.
- Event chips: `max-width: 100%`, gap from neighbors ≥ `--space-1`; countdown hover must not cover adjacent controls permanently (existing z-index ok if chips have spacing).
- Schedule list: larger row gap on wall; avoid cramped action rows.

### Tasks

Mirror calendar toolbar treatment. Day/period content: clearer row gaps; completion controls not overlapping titles.

### Lists

Rail + checklist: on phone stack rail above checklist (existing `@media` if present — ensure gap and no overlapping headers/actions).

### Meals

Week grid: scroll horizontally on phone; day headers and slot buttons have distinct hit targets. Recipe box header actions wrap.

### Rewards

Card grid: reduce columns on phone; card internal actions wrap with gap.

## Markup change policy

1. Prefer CSS-only fixes.
2. Allowed markup: thin structural wrappers for toolbar zones; class renames only if required for grid areas.
3. Forbidden in this pass: new components, design-system packages, Tailwind migration.

## Verification

Manual viewport checklist (browser or device):

| Width | Check |
|-------|--------|
| ~390px | Mode tabs wrap; toolbars stack; no button overlap; week/month scroll; lists/meals usable |
| ~768–1024px | Chrome mostly one or two clean rows; content readable |
| ≥1280px | Shell padded; controls and type slightly larger; grids not sparse-broken |

No new automated visual tests required for this pass.

## Implementation order

1. Tokens + breakpoint foundation in `styles.css`
2. Shell header + mode switch + shared toolbars
3. Calendar views
4. Tasks views
5. Lists, Meals, Rewards

Each step is reviewable independently before the next.

## Success criteria

- At 390 / 800 / 1280+ widths: no overlapping buttons in any home mode.
- Touch targets on phone meet ~44px height for primary chrome controls.
- Visual language unchanged aside from spacing, stacking, and scale.
