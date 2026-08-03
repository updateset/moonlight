# Meals + Recipe Box UI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Meals HomeShell tab with week meal planner and Recipe Box CRUD.

**Architecture:** Mirror lists — write helpers + thin server actions; `MealsApp` with Plan | Recipes; lazy meal-plan/slot creation on first planned meal in a cell.

**Tech Stack:** Payload 3.87, Next.js App Router, React 19, Vitest, existing frontend CSS.

## Global Constraints

- Spec: `docs/superpowers/specs/2026-08-01-meals-recipes-ui-design.md`
- Match `src/lib/lists/listWrite.ts` + `actions.ts` patterns
- Week start Sunday via `startOfWeekSunday` from `@/lib/calendar/range`
- Date keys YYYY-MM-DD local (reuse `toDateKey` from `@/lib/tasks/occurrence` if suitable)
- Imports at file top only; `rtk` for shell; minimal diffs
- Do **not** implement grocery bridge, AI, calendar meal chips
- Do **not** commit unless user explicitly requested commits

## File structure

| File | Responsibility |
| --- | --- |
| `src/lib/meals/types.ts` | DTOs + MealType + RecipeSource |
| `src/lib/meals/recipeWrite.ts` | Recipe validate/CRUD/map |
| `src/lib/meals/mealWrite.ts` | Plan/slot ensure + planned meal CRUD |
| `src/lib/meals/display.ts` | `plannedMealDisplayTitle(meal, recipesById)` |
| `src/lib/meals/actions.ts` | Server actions |
| `src/components/frontend/MealsApp.tsx` | Orchestrator |
| `src/components/frontend/RecipeEditor.tsx` | Recipe sheet |
| `src/components/frontend/PlannedMealEditor.tsx` | Planned meal sheet |
| `src/components/frontend/meals/RecipeBox.tsx` | Recipe list |
| `src/components/frontend/meals/MealPlanWeek.tsx` | Week grid |
| `src/components/frontend/HomeShell.tsx` | Add meals mode |
| `src/app/(frontend)/page.tsx` | Load meals data |
| `src/app/(frontend)/styles.css` | Meals styles |
| `tests/int/meal-actions.int.spec.ts` | Integration tests |
| `tests/unit/planned-meal-display.unit.spec.ts` | Display title unit tests |

---

### Task 1: Types + write/meal write helpers + actions (TDD)

**Files:** Create all under `src/lib/meals/`; `tests/int/meal-actions.int.spec.ts`; `tests/unit/planned-meal-display.unit.spec.ts`

**Produces:**

```ts
// types.ts — RecipeDTO, MealPlanDTO, MealSlotDTO, PlannedMealDTO, MealType, RecipeSource, RecipeIngredientDTO

// recipeWrite.ts
export type RecipeWriteInput = {
  title: string
  category?: string | null
  description?: string | null
  ingredients?: { name: string; quantity?: string | null; unit?: string | null }[]
  steps?: string | null
  servings?: number | null
  cookTime?: string | null
  source?: RecipeSource
}
export function validateRecipeWrite(input): string | null // title required
export function mapRecipeToDTO(doc): RecipeDTO
export function createRecipeForUser / updateRecipeForUser / deleteRecipeForUser

// mealWrite.ts
export function ensureMealPlanForUser(payload, user, householdId, weekStart: string): Promise<MealPlanDTO>
export function ensureMealSlotForUser(payload, user, householdId, input: { mealPlanId: string; date: string; mealType: MealType; notes?: string | null }): Promise<MealSlotDTO>
export type PlannedMealWriteInput = {
  weekStart: string // Sunday YYYY-MM-DD
  date: string
  mealType: MealType
  recipeId?: string | null
  title?: string | null
  notes?: string | null // applied to slot
  plannedMealId?: string // if set → update
}
export function validatePlannedMealWrite(input): string | null // need recipeId or non-empty title
export function mapMealPlanToDTO / mapMealSlotToDTO / mapPlannedMealToDTO
export function upsertPlannedMealForUser(...): Promise<{ plan; slot; meal }>
export function deletePlannedMealForUser(...)
export function updateMealSlotNotesForUser(...)

// display.ts
export function plannedMealDisplayTitle(meal: PlannedMealDTO, recipeTitle: string | null | undefined): string
// title trim || recipeTitle || 'Untitled meal'

// actions.ts — thin wrappers + revalidatePath('/')
```

**Tests:**
1. create/update/delete recipe; reject empty title
2. ensureMealPlan idempotent for same weekStart
3. ensureMealSlot idempotent for plan+date+mealType
4. upsert create free-text meal; upsert with recipe; update; delete
5. validate rejects empty title and no recipe
6. cross-household denied
7. unit: display title cases

- [ ] Write tests → fail → implement → pass. Do not commit.

---

### Task 2: RecipeEditor + RecipeBox UI

**Files:** `RecipeEditor.tsx`, `meals/RecipeBox.tsx`, CSS

**RecipeEditor:** Sheet like ListEditor/TaskEditor. Fields: title, category, description, ingredients (add/remove rows: name, quantity, unit), steps textarea, servings number, cookTime. Save/Cancel/Delete. Callbacks `onSave`, `onDelete`, `onClose`; optional `error`.

**RecipeBox:** List of recipes (title, category, cookTime); + create; click → edit. Props: `recipes`, `onCreate`, `onEdit`.

- [ ] Implement + tsc smoke. Do not commit. No MealsApp yet.

---

### Task 3: MealPlanWeek + PlannedMealEditor UI

**Files:** `meals/MealPlanWeek.tsx`, `PlannedMealEditor.tsx`, CSS

**MealPlanWeek:** Props: `weekStart: Date`, `slots: MealSlotDTO[]`, `meals: PlannedMealDTO[]`, `recipes: RecipeDTO[]`, `onCellAdd(date, mealType)`, `onMealClick(meal)`. Columns Sun–Sat; rows breakfast/lunch/dinner/snack with pastel row tint. Show display titles in cells.

**PlannedMealEditor:** Sheet for create/edit. Fields: title (optional if recipe), recipe select (optional, from recipes list + none), notes (slot). Save/Cancel/Delete (edit). Props include `date`, `mealType`, `mode`, draft, recipes, callbacks.

- [ ] Implement presentational components. Do not commit.

---

### Task 4: MealsApp + HomeShell + page load

**Files:** `MealsApp.tsx`, `HomeShell.tsx`, `page.tsx`, CSS if needed

**MealsApp:**
- Props: `initialRecipes`, `initialPlans`, `initialSlots`, `initialPlannedMeals`
- State: mode plan|recipes, focusWeekStart, data arrays, editors
- Plan toolbar: prev/next week, Today, Plan|Recipes toggle
- Wire recipe CRUD actions
- Wire upsert/delete planned meal + notes
- Filter slots/meals for visible week

**page.tsx:** Load recipes (limit 200); meal-plans where weekStart in window; meal-slots and planned-meals for household (limit reasonable); map DTOs; pass to HomeShell.

**HomeShell:** Add `'meals'` to mode union + tab between Lists and Rewards (or after Lists).

Window: reuse calendar month window ± week edges; include meal-plans whose weekStart falls in range (or load all household plans limit 50 for simplicity if filtering hard).

Simplest acceptable load: all household meal-plans (limit 52), all meal-slots (limit 500), all planned-meals (limit 500), all recipes (limit 200).

- [ ] Wire + run meal int tests PASS. Do not commit.

---

### Task 5: Polish + verify

Fix selection/empty states, errors, pending disables. Verify success criteria. Run int + unit tests.

- [ ] Report DONE. Do not commit. Meals grocery bridge not started.

---

## Spec coverage

| Requirement | Task |
| --- | --- |
| Meals tab | 4 |
| Plan \| Recipes | 4 |
| Week grid + nav | 3, 4 |
| Lazy plan/slot | 1, 4 |
| Planned meal CRUD | 1, 3, 4 |
| Recipe CRUD | 1, 2, 4 |
| No grocery/AI | all |
