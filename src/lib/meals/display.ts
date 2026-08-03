import type { PlannedMealDTO } from '@/lib/meals/types'

export function plannedMealDisplayTitle(
  meal: PlannedMealDTO,
  recipeTitle: string | null | undefined,
): string {
  return meal.title?.trim() || recipeTitle?.trim() || 'Untitled meal'
}
