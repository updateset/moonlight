# Meals → Grocery Bridge — Design

**Date:** 2026-08-01  
**Status:** Approved for implementation  
**Depends on:** Lists UI, Meals + Recipe Box UI  
**Approach:** Server helper adds recipe ingredients to household grocery list; buttons on Recipe + Planned Meal editors

## Problem

Recipes have ingredients and list-items support `sourceRecipe` / `sourceMeal`, but there is no “Add to Grocery List” product action.

## Goals

- From **RecipeEditor** (edit mode, recipe has ≥1 ingredient): “Add to Grocery List”
- From **PlannedMealEditor** (edit mode, linked recipe with ingredients): same action, tagging `sourceMeal` + `sourceRecipe`
- Ensure default grocery list exists (reuse `ensureDefaultGroceryListForUser`)
- Create unchecked `list-items` with formatted text and provenance fields
- Skip duplicates: same grocery list, case-insensitive exact text match among **unchecked** items
- Return count added / skipped for UI feedback

## Non-goals

- Instacart / export
- Adding free-text planned meals with no recipe
- Quantity scaling by servings
- Auto-add on meal save (explicit button only)
- Lists UI changes beyond seeing new items after revalidate

## Decisions

| Topic | Choice |
| --- | --- |
| Text format | `[quantity] [unit] [name]` — join non-empty parts with spaces |
| Target list | Household grocery (`type: grocery`); ensure if missing |
| Dedupe | Skip if unchecked item with same trimmed lowercased text already on that list |
| Checked matches | Still add (user may want again) |
| Empty ingredients | Skip rows with empty name |
| No ingredients | Action returns error / disabled in UI |
| Feedback | Success message: “Added N items (M skipped)” |

## Architecture

```text
addRecipeIngredientsToGroceryForUser(payload, user, householdId, {
  recipeId,
  plannedMealId?: string | null
})
  → ensure grocery list
  → load recipe ingredients
  → for each: format text; if unchecked dupe skip; else create list-item
       with sourceRecipe, optional sourceMeal
  → { added, skipped }

Server action + buttons in RecipeEditor / PlannedMealEditor
MealsApp wires handlers + toast/inline status
```

## Success criteria

1. Edit recipe with ingredients → Add to Grocery → items appear on Grocery list  
2. Edit planned meal with recipe → Add tags `sourceMeal` + `sourceRecipe`  
3. Second add skips exact unchecked duplicates  
4. Free-text-only planned meal: button hidden/disabled  

## Testing

- Int: add from recipe; dedupe; planned meal provenance; no ingredients error; cross-household denied
