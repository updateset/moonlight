# Meals → Grocery Bridge Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Add “Add to Grocery List” from recipes and planned meals, writing `list-items` onto the household grocery list with provenance.

**Architecture:** `groceryBridge.ts` helper + server action; buttons on RecipeEditor / PlannedMealEditor; MealsApp wires feedback.

**Tech Stack:** Existing Payload lists/meals helpers, Vitest.

## Global Constraints

- Spec: `docs/superpowers/specs/2026-08-01-meals-grocery-bridge-design.md`
- Reuse `ensureDefaultGroceryListForUser` from `src/lib/lists/listWrite.ts`
- Extend item create to accept optional `sourceRecipe` / `sourceMeal`
- Match list/meal action patterns; `revalidatePath('/')`
- Imports at top; `rtk` for shell; **do not commit** unless user asked

## File structure

| File | Responsibility |
| --- | --- |
| `src/lib/meals/formatIngredientText.ts` | Format quantity/unit/name |
| `src/lib/meals/groceryBridge.ts` | Core add logic |
| `src/lib/lists/listItemWrite.ts` | Optional source fields on create |
| `src/lib/meals/actions.ts` | `addRecipeIngredientsToGroceryAction` |
| `RecipeEditor.tsx` / `PlannedMealEditor.tsx` | Button + callback |
| `MealsApp.tsx` | Wire action + status message |
| `tests/unit/format-ingredient-text.unit.spec.ts` | Format tests |
| `tests/int/grocery-bridge.int.spec.ts` | Bridge integration tests |

---

### Task 1: Format helper + groceryBridge + action (TDD)

**Produces:**

```ts
// formatIngredientText.ts
export function formatIngredientText(ing: {
  name: string
  quantity?: string | null
  unit?: string | null
}): string | null
// returns null if name empty; else join non-empty quantity, unit, name with spaces

// groceryBridge.ts
export type GroceryBridgeResult = { added: number; skipped: number; listId: string }
export async function addRecipeIngredientsToGroceryForUser(
  payload, user, householdId,
  input: { recipeId: string; plannedMealId?: string | null },
): Promise<GroceryBridgeResult>

// listItemWrite — extend create input:
sourceRecipe?: string | null
sourceMeal?: string | null
// pass through on create data when set

// actions.ts
export async function addRecipeIngredientsToGroceryAction(input: {
  recipeId: string
  plannedMealId?: string | null
}): Promise<{ added: number; skipped: number; listId: string } | { error: string }>
```

**Bridge rules:**
1. Load recipe with user access; verify household
2. If plannedMealId: verify meal in household and its recipeId matches (or allow if meal.recipeId === recipeId)
3. `ensureDefaultGroceryListForUser`
4. Load unchecked items for that list (limit 1000); build Set of lowercased text
5. For each ingredient: format; if null skip; if in set → skipped++; else create with sources, add to set, added++
6. If recipe has zero usable ingredients → throw “Recipe has no ingredients to add.”

**Tests:**
- format: qty+unit+name; name only; empty name → null
- bridge: adds 2 ingredients; second call skips both; with plannedMealId sets sourceMeal; empty ingredients error; foreign household denied

- [ ] TDD implement. Do not commit.

---

### Task 2: UI buttons + MealsApp wiring

**RecipeEditor:** In edit mode, if draft has any ingredient with name, show “Add to Grocery List” button calling `onAddToGrocery?: () => void | Promise<void>`. Disable while busy. Parent passes handler only when `mode==='edit'` and recipeId known.

**PlannedMealEditor:** Edit mode + draft.recipeId set → show same button via `onAddToGrocery?: () => void | Promise<void>`.

**MealsApp:**
- Handlers call `addRecipeIngredientsToGroceryAction`
- Set status string e.g. `Added ${added} (skipped ${skipped})` or error
- Show status near editors / meals-app banner

- [ ] Implement. Run grocery + format tests. Do not commit.

---

### Task 3: Polish + verify

- Button disabled when no ingredients / no recipe
- Success clears or stays until next action
- Run all related tests: grocery-bridge, format-ingredient, list-actions, meal-actions

- [ ] Report DONE. No commit.
