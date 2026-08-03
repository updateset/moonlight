'use client'

import { useMemo } from 'react'

import { plannedMealDisplayTitle } from '@/lib/meals/display'
import type { MealSlotDTO, MealType, PlannedMealDTO, RecipeDTO } from '@/lib/meals/types'
import { toDateKey } from '@/lib/tasks/occurrence'

const MEAL_TYPES: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack']

const MEAL_TYPE_LABELS: Record<MealType, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
  snack: 'Snack',
}

const dayNameFormatter = new Intl.DateTimeFormat(undefined, { weekday: 'short' })
const dayNumberFormatter = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' })

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

function slotKey(date: string, mealType: MealType): string {
  return `${date}:${mealType}`
}

export type MealPlanWeekProps = {
  weekStart: Date
  slots: MealSlotDTO[]
  meals: PlannedMealDTO[]
  recipes: RecipeDTO[]
  onCellAdd: (date: string, mealType: MealType) => void
  onMealClick: (meal: PlannedMealDTO) => void
}

export function MealPlanWeek({
  weekStart,
  slots,
  meals,
  recipes,
  onCellAdd,
  onMealClick,
}: MealPlanWeekProps) {
  const weekDays = useMemo(() => {
    const start = startOfDay(weekStart)
    return Array.from({ length: 7 }, (_, index) => {
      const day = new Date(start)
      day.setDate(start.getDate() + index)
      return startOfDay(day)
    })
  }, [weekStart])

  const recipesById = useMemo(() => new Map(recipes.map((recipe) => [recipe.id, recipe])), [recipes])

  const slotsByKey = useMemo(() => {
    const map = new Map<string, MealSlotDTO>()
    for (const slot of slots) {
      map.set(slotKey(slot.date, slot.mealType), slot)
    }
    return map
  }, [slots])

  const mealsBySlotId = useMemo(() => {
    const map = new Map<string, PlannedMealDTO[]>()
    for (const meal of meals) {
      const existing = map.get(meal.mealSlotId) ?? []
      existing.push(meal)
      map.set(meal.mealSlotId, existing)
    }
    return map
  }, [meals])

  return (
    <section className="meal-plan-week" aria-label="Weekly meal plan">
      <div className="meal-plan-week__header-row">
        <div className="meal-plan-week__corner" aria-hidden="true" />
        {weekDays.map((day) => {
          const dateKey = toDateKey(day)
          return (
            <div key={dateKey} className="meal-plan-week__day-header">
              <span className="meal-plan-week__day-name">{dayNameFormatter.format(day)}</span>
              <span className="meal-plan-week__day-date">{dayNumberFormatter.format(day)}</span>
            </div>
          )
        })}
      </div>

      <div className="meal-plan-week__body">
        {MEAL_TYPES.map((mealType) => (
          <div
            key={mealType}
            className={`meal-plan-week__row meal-plan-week__row--${mealType}`}
          >
            <div className="meal-plan-week__row-label">{MEAL_TYPE_LABELS[mealType]}</div>

            {weekDays.map((day) => {
              const dateKey = toDateKey(day)
              const slot = slotsByKey.get(slotKey(dateKey, mealType))
              const cellMeals = slot ? (mealsBySlotId.get(slot.id) ?? []) : []

              return (
                <div key={`${dateKey}:${mealType}`} className="meal-plan-week__cell">
                  {cellMeals.length === 0 ? (
                    <p className="meal-plan-week__cell-empty">No meals</p>
                  ) : (
                    <ul className="meal-plan-week__meal-list">
                      {cellMeals.map((meal) => {
                        const recipeTitle = meal.recipeId
                          ? recipesById.get(meal.recipeId)?.title
                          : null
                        const label = plannedMealDisplayTitle(meal, recipeTitle)

                        return (
                          <li key={meal.id}>
                            <button
                              type="button"
                              className="meal-plan-week__meal"
                              onClick={() => onMealClick(meal)}
                            >
                              {label}
                            </button>
                          </li>
                        )
                      })}
                    </ul>
                  )}

                  <button
                    type="button"
                    className="meal-plan-week__add"
                    aria-label={`Add ${MEAL_TYPE_LABELS[mealType]} for ${dayNumberFormatter.format(day)}`}
                    onClick={() => onCellAdd(dateKey, mealType)}
                  >
                    +
                  </button>
                </div>
              )
            })}
          </div>
        ))}
      </div>
    </section>
  )
}
