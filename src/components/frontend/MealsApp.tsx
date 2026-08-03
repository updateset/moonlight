'use client'

import { useEffect, useMemo, useState } from 'react'

import {
  getCreateRecipeDraft,
  RecipeEditor,
  recipeToDraft,
  type RecipeDraft,
} from '@/components/frontend/RecipeEditor'
import {
  PlannedMealEditor,
  type PlannedMealDraft,
} from '@/components/frontend/PlannedMealEditor'
import { MealPlanWeek } from '@/components/frontend/meals/MealPlanWeek'
import { RecipeBox } from '@/components/frontend/meals/RecipeBox'
import { startOfWeekSunday } from '@/lib/calendar/range'
import {
  addRecipeIngredientsToGroceryAction,
  createRecipeAction,
  deletePlannedMealAction,
  deleteRecipeAction,
  updateRecipeAction,
  upsertPlannedMealAction,
} from '@/lib/meals/actions'
import type { PlannedMealWriteInput } from '@/lib/meals/mealWrite'
import type { RecipeWriteInput } from '@/lib/meals/recipeWrite'
import type {
  MealPlanDTO,
  MealSlotDTO,
  MealType,
  PlannedMealDTO,
  RecipeDTO,
} from '@/lib/meals/types'
import { toDateKey } from '@/lib/tasks/occurrence'

type RecipeEditorState = null | {
  mode: 'create' | 'edit'
  recipeId?: string
  draft: RecipeDraft
}

type PlannedMealEditorState = {
  mode: 'create' | 'edit'
  date: string
  mealType: MealType
  weekStart: string
  plannedMealId?: string
  draft: PlannedMealDraft
}

export type MealsAppProps = {
  initialRecipes: RecipeDTO[]
  initialPlans: MealPlanDTO[]
  initialSlots: MealSlotDTO[]
  initialPlannedMeals: PlannedMealDTO[]
}

function upsertById<T extends { id: string }>(items: T[], item: T): T[] {
  const index = items.findIndex((existing) => existing.id === item.id)
  if (index === -1) {
    return [...items, item]
  }

  const next = [...items]
  next[index] = item
  return next
}

function getEmptyPlannedMealDraft(): PlannedMealDraft {
  return { title: '', recipeId: null, notes: null }
}

export function MealsApp({
  initialRecipes,
  initialPlans,
  initialSlots,
  initialPlannedMeals,
}: MealsAppProps) {
  const [mode, setMode] = useState<'plan' | 'recipes'>('plan')
  const [focusWeekStart, setFocusWeekStart] = useState(() => startOfWeekSunday(new Date()))
  const [recipes, setRecipes] = useState(initialRecipes)
  const [plans, setPlans] = useState(initialPlans)
  const [slots, setSlots] = useState(initialSlots)
  const [plannedMeals, setPlannedMeals] = useState(initialPlannedMeals)
  const [recipeEditor, setRecipeEditor] = useState<RecipeEditorState>(null)
  const [plannedMealEditor, setPlannedMealEditor] = useState<PlannedMealEditorState | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [groceryStatus, setGroceryStatus] = useState<string | null>(null)

  const focusWeekKey = toDateKey(focusWeekStart)
  const weekDateKeys = useMemo(() => {
    const keys = new Set<string>()
    const start = new Date(focusWeekStart)
    start.setHours(0, 0, 0, 0)
    for (let index = 0; index < 7; index += 1) {
      const day = new Date(start)
      day.setDate(start.getDate() + index)
      keys.add(toDateKey(day))
    }
    return keys
  }, [focusWeekStart])
  const visiblePlanIds = useMemo(
    () =>
      new Set(
        plans.filter((plan) => plan.weekStart === focusWeekKey).map((plan) => plan.id),
      ),
    [focusWeekKey, plans],
  )
  const visibleSlots = useMemo(
    () =>
      slots.filter(
        (slot) => visiblePlanIds.has(slot.mealPlanId) && weekDateKeys.has(slot.date),
      ),
    [slots, visiblePlanIds, weekDateKeys],
  )
  const visibleSlotIds = useMemo(() => new Set(visibleSlots.map((slot) => slot.id)), [visibleSlots])
  const visibleMeals = useMemo(
    () => plannedMeals.filter((meal) => visibleSlotIds.has(meal.mealSlotId)),
    [plannedMeals, visibleSlotIds],
  )

  useEffect(() => {
    setPlannedMealEditor(null)
    setError(null)
  }, [focusWeekKey])

  const closeRecipeEditor = () => {
    setRecipeEditor(null)
    setError(null)
  }

  const closePlannedMealEditor = () => {
    setPlannedMealEditor(null)
    setError(null)
  }

  const moveWeek = (amount: number) => {
    setFocusWeekStart((current) => {
      const next = new Date(current)
      next.setDate(next.getDate() + amount * 7)
      return startOfWeekSunday(next)
    })
  }

  const openCreateRecipe = () => {
    setError(null)
    setRecipeEditor({ mode: 'create', draft: getCreateRecipeDraft() })
  }

  const openEditRecipe = (recipe: RecipeDTO) => {
    setError(null)
    setRecipeEditor({ mode: 'edit', recipeId: recipe.id, draft: recipeToDraft(recipe) })
  }

  const handleSaveRecipe = async (input: RecipeWriteInput) => {
    if (!recipeEditor) {
      return
    }

    setError(null)
    const result =
      recipeEditor.mode === 'create'
        ? await createRecipeAction(input)
        : await updateRecipeAction(recipeEditor.recipeId!, input)
    if ('error' in result) {
      setError(result.error)
      return
    }

    setRecipes((current) => upsertById(current, result.recipe))
    closeRecipeEditor()
  }

  const handleDeleteRecipe = async () => {
    if (!recipeEditor?.recipeId) {
      return
    }

    const deletedRecipeId = recipeEditor.recipeId
    setError(null)
    const result = await deleteRecipeAction(deletedRecipeId)
    if ('error' in result) {
      setError(result.error)
      return
    }

    setRecipes((current) => current.filter((recipe) => recipe.id !== deletedRecipeId))
    setPlannedMealEditor((current) =>
      current?.draft.recipeId === deletedRecipeId ? null : current,
    )
    closeRecipeEditor()
  }

  const handleAddRecipeToGrocery = async () => {
    if (!recipeEditor?.recipeId) {
      return
    }

    setError(null)
    setGroceryStatus(null)
    const result = await addRecipeIngredientsToGroceryAction({ recipeId: recipeEditor.recipeId })
    if ('error' in result) {
      setError(result.error)
      return
    }

    setGroceryStatus(`Added ${result.added} (skipped ${result.skipped})`)
  }

  const openCellAdd = (date: string, mealType: MealType) => {
    setError(null)
    setPlannedMealEditor({
      mode: 'create',
      date,
      mealType,
      weekStart: focusWeekKey,
      draft: getEmptyPlannedMealDraft(),
    })
  }

  const openMealEdit = (meal: PlannedMealDTO) => {
    const slot = slots.find((candidate) => candidate.id === meal.mealSlotId)
    const plan = slot ? plans.find((candidate) => candidate.id === slot.mealPlanId) : null
    if (!slot || !plan) {
      setError('Unable to find the meal slot for this planned meal.')
      return
    }

    setError(null)
    setPlannedMealEditor({
      mode: 'edit',
      date: slot.date,
      mealType: slot.mealType,
      weekStart: plan.weekStart,
      plannedMealId: meal.id,
      draft: {
        title: meal.title ?? '',
        recipeId: meal.recipeId,
        notes: slot.notes,
      },
    })
  }

  const handleSavePlannedMeal = async (input: PlannedMealWriteInput) => {
    setError(null)
    const result = await upsertPlannedMealAction(input)
    if ('error' in result) {
      setError(result.error)
      return
    }

    setPlans((current) => upsertById(current, result.plan))
    setSlots((current) => upsertById(current, result.slot))
    setPlannedMeals((current) => upsertById(current, result.meal))
    closePlannedMealEditor()
  }

  const handleDeletePlannedMeal = async () => {
    if (!plannedMealEditor?.plannedMealId) {
      return
    }

    const deletedMealId = plannedMealEditor.plannedMealId
    setError(null)
    const result = await deletePlannedMealAction(deletedMealId)
    if ('error' in result) {
      setError(result.error)
      return
    }

    setPlannedMeals((current) => current.filter((meal) => meal.id !== deletedMealId))
    closePlannedMealEditor()
  }

  const handleAddPlannedMealToGrocery = async () => {
    if (!plannedMealEditor?.plannedMealId || !plannedMealEditor.draft.recipeId) {
      return
    }

    setError(null)
    setGroceryStatus(null)
    const result = await addRecipeIngredientsToGroceryAction({
      recipeId: plannedMealEditor.draft.recipeId,
      plannedMealId: plannedMealEditor.plannedMealId,
    })
    if ('error' in result) {
      setError(result.error)
      return
    }

    setGroceryStatus(`Added ${result.added} (skipped ${result.skipped})`)
  }

  return (
    <section className="meals-app" aria-label="Meals">
      <header className="meals-app__toolbar">
        <div className="meals-app__mode-toggle" role="group" aria-label="Meals view">
          <button
            type="button"
            className={mode === 'plan' ? 'is-active' : undefined}
            aria-pressed={mode === 'plan'}
            onClick={() => setMode('plan')}
          >
            Plan
          </button>
          <button
            type="button"
            className={mode === 'recipes' ? 'is-active' : undefined}
            aria-pressed={mode === 'recipes'}
            onClick={() => {
              closePlannedMealEditor()
              setMode('recipes')
            }}
          >
            Recipes
          </button>
        </div>

        {mode === 'plan' ? (
          <div className="meals-app__week-nav" aria-label="Week navigation">
            <button type="button" onClick={() => moveWeek(-1)}>
              Previous week
            </button>
            <button type="button" onClick={() => setFocusWeekStart(startOfWeekSunday(new Date()))}>
              Today
            </button>
            <button type="button" onClick={() => moveWeek(1)}>
              Next week
            </button>
          </div>
        ) : null}
      </header>

      {mode === 'plan' ? (
        <MealPlanWeek
          weekStart={focusWeekStart}
          slots={visibleSlots}
          meals={visibleMeals}
          recipes={recipes}
          onCellAdd={openCellAdd}
          onMealClick={openMealEdit}
        />
      ) : (
        <RecipeBox recipes={recipes} onCreate={openCreateRecipe} onEdit={openEditRecipe} />
      )}

      {error && !recipeEditor && !plannedMealEditor ? (
        <p className="meals-app__error" role="alert">
          {error}
        </p>
      ) : null}
      {groceryStatus ? (
        <p className="meals-app__status" role="status">
          {groceryStatus}
        </p>
      ) : null}

      {recipeEditor ? (
        <RecipeEditor
          mode={recipeEditor.mode}
          recipeId={recipeEditor.recipeId}
          draft={recipeEditor.draft}
          error={error}
          status={groceryStatus}
          onClose={closeRecipeEditor}
          onSave={handleSaveRecipe}
          onDelete={recipeEditor.mode === 'edit' ? handleDeleteRecipe : undefined}
          onAddToGrocery={recipeEditor.mode === 'edit' ? handleAddRecipeToGrocery : undefined}
        />
      ) : null}

      {plannedMealEditor ? (
        <PlannedMealEditor
          mode={plannedMealEditor.mode}
          date={plannedMealEditor.date}
          mealType={plannedMealEditor.mealType}
          weekStart={plannedMealEditor.weekStart}
          draft={plannedMealEditor.draft}
          recipes={recipes}
          plannedMealId={plannedMealEditor.plannedMealId}
          error={error}
          status={groceryStatus}
          onClose={closePlannedMealEditor}
          onSave={handleSavePlannedMeal}
          onDelete={plannedMealEditor.mode === 'edit' ? handleDeletePlannedMeal : undefined}
          onAddToGrocery={
            plannedMealEditor.mode === 'edit' && plannedMealEditor.draft.recipeId
              ? handleAddPlannedMealToGrocery
              : undefined
          }
        />
      ) : null}
    </section>
  )
}
