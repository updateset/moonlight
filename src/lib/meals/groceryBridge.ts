import { createListItemForUser } from '@/lib/lists/listItemWrite'
import { ensureDefaultGroceryListForUser } from '@/lib/lists/listWrite'
import { formatIngredientText } from '@/lib/meals/formatIngredientText'
import type { Recipe, User } from '@/payload-types'
import type { Payload } from 'payload'

export type GroceryBridgeResult = {
  added: number
  skipped: number
  listId: string
}

function householdIdFromDoc(household: string | { id: string }): string {
  return typeof household === 'string' ? household : household.id
}

function relationshipId(value: string | { id: string } | null | undefined): string | null {
  if (!value) {
    return null
  }

  return typeof value === 'string' ? value : value.id
}

async function findRecipeInHousehold(
  payload: Payload,
  user: User,
  householdId: string,
  recipeId: string,
): Promise<Recipe> {
  let recipe: Recipe
  try {
    recipe = await payload.findByID({
      collection: 'recipes',
      id: recipeId,
      user,
      overrideAccess: false,
    })
  } catch {
    throw new Error('Recipe not found.')
  }

  if (householdIdFromDoc(recipe.household) !== householdId) {
    throw new Error('Recipe not found.')
  }

  return recipe
}

async function verifyPlannedMealForRecipe(
  payload: Payload,
  user: User,
  householdId: string,
  plannedMealId: string,
  recipeId: string,
): Promise<void> {
  let meal
  try {
    meal = await payload.findByID({
      collection: 'planned-meals',
      id: plannedMealId,
      user,
      overrideAccess: false,
    })
  } catch {
    throw new Error('Planned meal not found.')
  }

  if (
    householdIdFromDoc(meal.household) !== householdId ||
    relationshipId(meal.recipe) !== recipeId
  ) {
    throw new Error('Planned meal not found.')
  }
}

export async function addRecipeIngredientsToGroceryForUser(
  payload: Payload,
  user: User,
  householdId: string,
  input: { recipeId: string; plannedMealId?: string | null },
): Promise<GroceryBridgeResult> {
  const recipe = await findRecipeInHousehold(payload, user, householdId, input.recipeId)
  const plannedMealId = input.plannedMealId?.trim() || null
  if (plannedMealId) {
    await verifyPlannedMealForRecipe(payload, user, householdId, plannedMealId, recipe.id)
  }

  const ingredients = (recipe.ingredients ?? [])
    .map(formatIngredientText)
    .filter((ingredient): ingredient is string => ingredient !== null)
  if (ingredients.length === 0) {
    throw new Error('Recipe has no ingredients to add.')
  }

  const list = await ensureDefaultGroceryListForUser(payload, user, householdId)
  const { docs: existingItems } = await payload.find({
    collection: 'list-items',
    where: {
      and: [
        { list: { equals: list.id } },
        { checked: { equals: false } },
      ],
    },
    limit: 1000,
    user,
    overrideAccess: false,
  })
  const existingTexts = new Set(existingItems.map((item) => item.text.trim().toLowerCase()))
  let added = 0
  let skipped = 0

  for (const text of ingredients) {
    const normalizedText = text.toLowerCase()
    if (existingTexts.has(normalizedText)) {
      skipped += 1
      continue
    }

    await createListItemForUser(payload, user, householdId, {
      listId: list.id,
      text,
      sourceRecipe: recipe.id,
      sourceMeal: plannedMealId,
    })
    existingTexts.add(normalizedText)
    added += 1
  }

  return { added, skipped, listId: list.id }
}
