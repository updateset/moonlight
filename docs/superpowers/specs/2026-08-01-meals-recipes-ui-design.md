# Meals + Recipe Box UI — Design

**Date:** 2026-08-01  
**Status:** Approved for implementation  
**Stack:** Payload CMS 3.87, Next.js App Router, SQLite  
**Depends on:** Lists UI (HomeShell tabs); meal/recipe collections  
**Approach:** Custom MealsApp (Plan | Recipes) + server actions (mirrors lists/tasks)

## Roadmap

| Phase | Scope |
| --- | --- |
| Done | Lists UI + lazy grocery |
| **This doc** | Meals week grid + Recipe Box CRUD |
| Next | “Add to Grocery List” from recipes / planned meals |

## Problem

`meal-plans`, `meal-slots`, `planned-meals`, and `recipes` exist in Payload with no product UI.

## Goals

- HomeShell tab **Meals** (with Calendar | Tasks | Lists | Meals | Rewards)
- Sub-toggle **Plan** | **Recipes**
- Plan: Sun–Sat × Breakfast/Lunch/Dinner/Snack week grid + week nav
- Add planned meal to a cell: recipe and/or free-text title (at least one)
- Edit/delete planned meals; multiple meals per slot allowed
- Lazy: create `meal-plan` for week on first add; create `meal-slot` only when first meal added to that cell
- Recipe Box: create/edit/delete recipes (title, category, description, ingredients[], steps, servings, cookTime; source default `manual`)

## Non-goals

- AI / Sidekick Plan Meals
- Grocery bridge / Instacart
- Meals on Calendar chips
- Repeating meals
- Preloaded recipe catalog
- Multi-household

## Decisions

| Topic | Choice |
| --- | --- |
| Navigation | HomeShell **Meals** tab |
| Recipe Box | Plan \| Recipes toggle inside Meals |
| Empty week | No auto slots; create plan+slot on first add to a cell (**B**) |
| Week start | Sunday (`startOfWeekSunday`) |
| Display title | planned title → recipe title → “Untitled meal” |
| Slot notes | Optional; editable in planned-meal editor |
| Multiple per cell | Yes |

## Architecture

```text
/ loads recipes + meal-plans + meal-slots + planned-meals (window)
  → HomeShell mode meals
       → MealsApp
            ├─ toolbar: Plan | Recipes, week nav (Plan)
            ├─ MealPlanWeek + PlannedMealEditor
            └─ RecipeBox + RecipeEditor
```

## DTOs

```ts
export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack'
export type RecipeSource = 'manual' | 'preloaded' | 'imported' | 'ai'

export type RecipeIngredientDTO = {
  name: string
  quantity: string | null
  unit: string | null
}

export type RecipeDTO = {
  id: string
  title: string
  category: string | null
  description: string | null
  ingredients: RecipeIngredientDTO[]
  steps: string | null
  servings: number | null
  cookTime: string | null
  source: RecipeSource
}

export type MealPlanDTO = { id: string; weekStart: string } // YYYY-MM-DD
export type MealSlotDTO = {
  id: string
  mealPlanId: string
  date: string // YYYY-MM-DD
  mealType: MealType
  notes: string | null
}
export type PlannedMealDTO = {
  id: string
  mealSlotId: string
  recipeId: string | null
  title: string | null
}
```

## Actions

| Action | Behavior |
| --- | --- |
| Recipe CRUD | validate title; household-scoped; revalidate `/` |
| `ensureMealPlanForWeek` (helper) | find/create plan by household + weekStart |
| `ensureMealSlot` (helper) | find/create by plan + date + mealType |
| `upsertPlannedMealAction` | ensure plan+slot; create or update planned meal |
| `deletePlannedMealAction` | delete planned meal |
| `updateMealSlotNotesAction` | update slot notes |

Validation for planned meal: after trim, require `recipeId` or non-empty `title`.

## Components

| File | Role |
| --- | --- |
| `MealsApp.tsx` | Orchestrator; Plan \| Recipes |
| `meals/MealPlanWeek.tsx` | Week grid |
| `meals/MealPlanToolbar.tsx` | Week nav + mode toggle (or in MealsApp) |
| `PlannedMealEditor.tsx` | Add/edit meal sheet |
| `meals/RecipeBox.tsx` | Recipe list |
| `RecipeEditor.tsx` | Recipe CRUD sheet |
| `lib/meals/*` | types, recipeWrite, mealWrite, actions |
| `HomeShell.tsx` / `page.tsx` | Tab + data load |
| `styles.css` | `.meals-*`, reuse `.task-editor*` / `.list-editor*` |

## Success criteria

1. Meals tab with Plan \| Recipes  
2. Week grid navigable; add meal creates plan/slot lazily  
3. Free-text and/or recipe planned meals; edit/delete; multi per cell  
4. Recipe CRUD with ingredients  
5. Persist across refresh  

## Testing

- Int: recipe write; ensure plan/slot idempotent; upsert/delete planned meal; cross-household denied  
- Unit (optional): display title helper

## Follow-on

Phase 3: Add ingredients to grocery list via `sourceRecipe` / `sourceMeal`.
