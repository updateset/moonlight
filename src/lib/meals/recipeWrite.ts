import type { RecipeDTO, RecipeSource } from '@/lib/meals/types'
import type { Recipe, User } from '@/payload-types'
import type { Payload } from 'payload'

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

function householdIdFromDoc(household: string | { id: string }): string {
  return typeof household === 'string' ? household : household.id
}

function normalizeNullableText(value: string | null | undefined): string | null {
  const normalized = value?.trim()
  return normalized ? normalized : null
}

function normalizeIngredients(
  ingredients: RecipeWriteInput['ingredients'],
): RecipeDTO['ingredients'] {
  return (ingredients ?? []).map((ingredient) => ({
    name: ingredient.name.trim(),
    quantity: normalizeNullableText(ingredient.quantity),
    unit: normalizeNullableText(ingredient.unit),
  }))
}

export function validateRecipeWrite(input: RecipeWriteInput): string | null {
  if (!input.title.trim()) {
    return 'Recipe title is required.'
  }

  return null
}

export function mapRecipeToDTO(doc: Recipe): RecipeDTO {
  return {
    id: doc.id,
    title: doc.title,
    category: doc.category ?? null,
    description: doc.description ?? null,
    ingredients: (doc.ingredients ?? []).map((ingredient) => ({
      name: ingredient.name,
      quantity: ingredient.quantity ?? null,
      unit: ingredient.unit ?? null,
    })),
    steps: doc.steps ?? null,
    servings: doc.servings ?? null,
    cookTime: doc.cookTime ?? null,
    source: doc.source ?? 'manual',
  }
}

function buildRecipeData(input: RecipeWriteInput, householdId: string) {
  return {
    household: householdId,
    title: input.title.trim(),
    category: normalizeNullableText(input.category),
    description: normalizeNullableText(input.description),
    ingredients: normalizeIngredients(input.ingredients),
    steps: normalizeNullableText(input.steps),
    servings: input.servings ?? null,
    cookTime: normalizeNullableText(input.cookTime),
    source: input.source ?? 'manual',
  }
}

function assertValidInput(input: RecipeWriteInput): void {
  const error = validateRecipeWrite(input)
  if (error) {
    throw new Error(error)
  }
}

async function verifyRecipeInHousehold(
  payload: Payload,
  user: User,
  householdId: string,
  id: string,
): Promise<Recipe> {
  let recipe: Recipe
  try {
    recipe = await payload.findByID({
      collection: 'recipes',
      id,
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

export async function createRecipeForUser(
  payload: Payload,
  user: User,
  householdId: string,
  input: RecipeWriteInput,
): Promise<RecipeDTO> {
  assertValidInput(input)

  const recipe = await payload.create({
    collection: 'recipes',
    data: buildRecipeData(input, householdId),
    user,
    overrideAccess: false,
  })

  return mapRecipeToDTO(recipe)
}

export async function updateRecipeForUser(
  payload: Payload,
  user: User,
  householdId: string,
  id: string,
  input: RecipeWriteInput,
): Promise<RecipeDTO> {
  assertValidInput(input)
  await verifyRecipeInHousehold(payload, user, householdId, id)

  const recipe = await payload.update({
    collection: 'recipes',
    id,
    data: buildRecipeData(input, householdId),
    user,
    overrideAccess: false,
  })

  return mapRecipeToDTO(recipe)
}

export async function deleteRecipeForUser(
  payload: Payload,
  user: User,
  householdId: string,
  id: string,
): Promise<void> {
  await verifyRecipeInHousehold(payload, user, householdId, id)

  await payload.delete({
    collection: 'recipes',
    id,
    user,
    overrideAccess: false,
  })
}
