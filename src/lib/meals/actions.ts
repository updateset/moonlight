'use server'

import config from '@payload-config'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getPayload } from 'payload'

import { getActiveHousehold, getSessionUser } from '@/lib/auth/session'
import { addRecipeIngredientsToGroceryForUser } from '@/lib/meals/groceryBridge'
import {
  deletePlannedMealForUser,
  type PlannedMealWriteInput,
  updateMealSlotNotesForUser,
  upsertPlannedMealForUser,
} from '@/lib/meals/mealWrite'
import {
  createRecipeForUser,
  deleteRecipeForUser,
  type RecipeWriteInput,
  updateRecipeForUser,
} from '@/lib/meals/recipeWrite'
import type { MealSlotDTO, PlannedMealDTO, RecipeDTO } from '@/lib/meals/types'

type RecipeActionResult =
  | { error: string }
  | {
      recipe: RecipeDTO
    }

type PlannedMealActionResult =
  | { error: string }
  | {
      plan: { id: string; weekStart: string }
      slot: MealSlotDTO
      meal: PlannedMealDTO
    }

type MealSlotActionResult =
  | { error: string }
  | {
      slot: MealSlotDTO
    }

type DeleteActionResult = { error: string } | { ok: true }

type GroceryBridgeActionResult =
  | { error: string }
  | { added: number; skipped: number; listId: string }

function messageFromError(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message.trim()) {
    return error.message
  }

  return fallback
}

async function getActionContext() {
  const user = await getSessionUser()
  if (!user) {
    redirect('/login')
  }

  const active = await getActiveHousehold(user)
  if (!active) {
    redirect('/register')
  }

  const payload = await getPayload({ config })
  return { payload, user, householdId: active.household.id }
}

export async function createRecipeAction(input: RecipeWriteInput): Promise<RecipeActionResult> {
  try {
    const { payload, user, householdId } = await getActionContext()
    const recipe = await createRecipeForUser(payload, user, householdId, input)
    revalidatePath('/')
    return { recipe }
  } catch (error) {
    return { error: messageFromError(error, 'Unable to create recipe.') }
  }
}

export async function updateRecipeAction(
  id: string,
  input: RecipeWriteInput,
): Promise<RecipeActionResult> {
  try {
    const { payload, user, householdId } = await getActionContext()
    const recipe = await updateRecipeForUser(payload, user, householdId, id, input)
    revalidatePath('/')
    return { recipe }
  } catch (error) {
    return { error: messageFromError(error, 'Unable to update recipe.') }
  }
}

export async function deleteRecipeAction(id: string): Promise<DeleteActionResult> {
  try {
    const { payload, user, householdId } = await getActionContext()
    await deleteRecipeForUser(payload, user, householdId, id)
    revalidatePath('/')
    return { ok: true }
  } catch (error) {
    return { error: messageFromError(error, 'Unable to delete recipe.') }
  }
}

export async function upsertPlannedMealAction(
  input: PlannedMealWriteInput,
): Promise<PlannedMealActionResult> {
  try {
    const { payload, user, householdId } = await getActionContext()
    const result = await upsertPlannedMealForUser(payload, user, householdId, input)
    revalidatePath('/')
    return result
  } catch (error) {
    return { error: messageFromError(error, 'Unable to save planned meal.') }
  }
}

export async function deletePlannedMealAction(id: string): Promise<DeleteActionResult> {
  try {
    const { payload, user, householdId } = await getActionContext()
    await deletePlannedMealForUser(payload, user, householdId, id)
    revalidatePath('/')
    return { ok: true }
  } catch (error) {
    return { error: messageFromError(error, 'Unable to delete planned meal.') }
  }
}

export async function updateMealSlotNotesAction(
  id: string,
  notes: string | null,
): Promise<MealSlotActionResult> {
  try {
    const { payload, user, householdId } = await getActionContext()
    const slot = await updateMealSlotNotesForUser(payload, user, householdId, id, notes)
    revalidatePath('/')
    return { slot }
  } catch (error) {
    return { error: messageFromError(error, 'Unable to update meal slot notes.') }
  }
}

export async function addRecipeIngredientsToGroceryAction(input: {
  recipeId: string
  plannedMealId?: string | null
}): Promise<GroceryBridgeActionResult> {
  try {
    const { payload, user, householdId } = await getActionContext()
    const result = await addRecipeIngredientsToGroceryForUser(payload, user, householdId, input)
    revalidatePath('/')
    return result
  } catch (error) {
    return { error: messageFromError(error, 'Unable to add recipe ingredients to grocery list.') }
  }
}
