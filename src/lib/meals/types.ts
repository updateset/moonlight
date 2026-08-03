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

export type MealPlanDTO = {
  id: string
  weekStart: string
}

export type MealSlotDTO = {
  id: string
  mealPlanId: string
  date: string
  mealType: MealType
  notes: string | null
}

export type PlannedMealDTO = {
  id: string
  mealSlotId: string
  recipeId: string | null
  title: string | null
}
