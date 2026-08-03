import { dateKeyFromStored } from '@/lib/tasks/occurrence'
import type { MealPlanDTO, MealSlotDTO, MealType, PlannedMealDTO } from '@/lib/meals/types'
import type { MealPlan, MealSlot, PlannedMeal, Recipe, User } from '@/payload-types'
import type { Payload } from 'payload'

export type MealSlotWriteInput = {
  mealPlanId: string
  date: string
  mealType: MealType
  notes?: string | null
}

export type PlannedMealWriteInput = {
  weekStart: string
  date: string
  mealType: MealType
  recipeId?: string | null
  title?: string | null
  notes?: string | null
  plannedMealId?: string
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

function nullableTrimmedText(value: string | null | undefined): string | null {
  const trimmed = value?.trim()
  return trimmed ? trimmed : null
}

export function validatePlannedMealWrite(input: PlannedMealWriteInput): string | null {
  if (!input.recipeId?.trim() && !input.title?.trim()) {
    return 'A recipe or meal title is required.'
  }

  return null
}

export function mapMealPlanToDTO(doc: MealPlan): MealPlanDTO {
  return {
    id: doc.id,
    weekStart: dateKeyFromStored(doc.weekStart),
  }
}

export function mapMealSlotToDTO(doc: MealSlot): MealSlotDTO {
  return {
    id: doc.id,
    mealPlanId: relationshipId(doc.mealPlan) ?? '',
    date: dateKeyFromStored(doc.date),
    mealType: doc.mealType,
    notes: doc.notes ?? null,
  }
}

export function mapPlannedMealToDTO(doc: PlannedMeal): PlannedMealDTO {
  return {
    id: doc.id,
    mealSlotId: relationshipId(doc.mealSlot) ?? '',
    recipeId: relationshipId(doc.recipe),
    title: doc.title ?? null,
  }
}

async function verifyMealPlanInHousehold(
  payload: Payload,
  user: User,
  householdId: string,
  id: string,
): Promise<MealPlan> {
  let plan: MealPlan
  try {
    plan = await payload.findByID({
      collection: 'meal-plans',
      id,
      user,
      overrideAccess: false,
    })
  } catch {
    throw new Error('Meal plan not found.')
  }

  if (householdIdFromDoc(plan.household) !== householdId) {
    throw new Error('Meal plan not found.')
  }

  return plan
}

async function verifyMealSlotInHousehold(
  payload: Payload,
  user: User,
  householdId: string,
  id: string,
): Promise<MealSlot> {
  let slot: MealSlot
  try {
    slot = await payload.findByID({
      collection: 'meal-slots',
      id,
      user,
      overrideAccess: false,
    })
  } catch {
    throw new Error('Meal slot not found.')
  }

  if (householdIdFromDoc(slot.household) !== householdId) {
    throw new Error('Meal slot not found.')
  }

  return slot
}

async function verifyPlannedMealInHousehold(
  payload: Payload,
  user: User,
  householdId: string,
  id: string,
): Promise<PlannedMeal> {
  let meal: PlannedMeal
  try {
    meal = await payload.findByID({
      collection: 'planned-meals',
      id,
      user,
      overrideAccess: false,
    })
  } catch {
    throw new Error('Planned meal not found.')
  }

  if (householdIdFromDoc(meal.household) !== householdId) {
    throw new Error('Planned meal not found.')
  }

  return meal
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

export async function ensureMealPlanForUser(
  payload: Payload,
  user: User,
  householdId: string,
  weekStart: string,
): Promise<MealPlanDTO> {
  const { docs } = await payload.find({
    collection: 'meal-plans',
    where: { household: { equals: householdId } },
    limit: 100,
    user,
    overrideAccess: false,
  })
  const existing = docs.find((plan) => dateKeyFromStored(plan.weekStart) === weekStart)
  if (existing) {
    return mapMealPlanToDTO(existing)
  }

  const plan = await payload.create({
    collection: 'meal-plans',
    data: {
      household: householdId,
      weekStart,
    },
    user,
    overrideAccess: false,
  })

  return mapMealPlanToDTO(plan)
}

export async function ensureMealSlotForUser(
  payload: Payload,
  user: User,
  householdId: string,
  input: MealSlotWriteInput,
): Promise<MealSlotDTO> {
  await verifyMealPlanInHousehold(payload, user, householdId, input.mealPlanId)

  const { docs } = await payload.find({
    collection: 'meal-slots',
    where: {
      and: [
        { household: { equals: householdId } },
        { mealPlan: { equals: input.mealPlanId } },
        { mealType: { equals: input.mealType } },
      ],
    },
    limit: 100,
    user,
    overrideAccess: false,
  })
  const existing = docs.find((slot) => dateKeyFromStored(slot.date) === input.date)
  if (existing) {
    return mapMealSlotToDTO(existing)
  }

  const slot = await payload.create({
    collection: 'meal-slots',
    data: {
      household: householdId,
      mealPlan: input.mealPlanId,
      date: input.date,
      mealType: input.mealType,
      notes: nullableTrimmedText(input.notes),
    },
    user,
    overrideAccess: false,
  })

  return mapMealSlotToDTO(slot)
}

export async function updateMealSlotNotesForUser(
  payload: Payload,
  user: User,
  householdId: string,
  id: string,
  notes: string | null,
): Promise<MealSlotDTO> {
  const slot = await verifyMealSlotInHousehold(payload, user, householdId, id)
  const updated = await payload.update({
    collection: 'meal-slots',
    id,
    data: {
      household: householdId,
      mealPlan: relationshipId(slot.mealPlan) ?? undefined,
      date: slot.date,
      mealType: slot.mealType,
      notes: nullableTrimmedText(notes),
    },
    user,
    overrideAccess: false,
  })

  return mapMealSlotToDTO(updated)
}

export async function upsertPlannedMealForUser(
  payload: Payload,
  user: User,
  householdId: string,
  input: PlannedMealWriteInput,
): Promise<{ plan: MealPlanDTO; slot: MealSlotDTO; meal: PlannedMealDTO }> {
  const error = validatePlannedMealWrite(input)
  if (error) {
    throw new Error(error)
  }

  if (input.plannedMealId) {
    await verifyPlannedMealInHousehold(payload, user, householdId, input.plannedMealId)
  }
  if (input.recipeId?.trim()) {
    await verifyRecipeInHousehold(payload, user, householdId, input.recipeId)
  }

  const plan = await ensureMealPlanForUser(payload, user, householdId, input.weekStart)
  let slot = await ensureMealSlotForUser(payload, user, householdId, {
    mealPlanId: plan.id,
    date: input.date,
    mealType: input.mealType,
    notes: input.notes,
  })

  if (input.notes !== undefined) {
    slot = await updateMealSlotNotesForUser(payload, user, householdId, slot.id, input.notes)
  }

  const data = {
    household: householdId,
    mealSlot: slot.id,
    recipe: input.recipeId?.trim() || null,
    title: nullableTrimmedText(input.title),
  }
  const meal = input.plannedMealId
    ? await payload.update({
        collection: 'planned-meals',
        id: input.plannedMealId,
        data,
        user,
        overrideAccess: false,
      })
    : await payload.create({
        collection: 'planned-meals',
        data,
        user,
        overrideAccess: false,
      })

  return { plan, slot, meal: mapPlannedMealToDTO(meal) }
}

export async function deletePlannedMealForUser(
  payload: Payload,
  user: User,
  householdId: string,
  id: string,
): Promise<void> {
  await verifyPlannedMealInHousehold(payload, user, householdId, id)

  await payload.delete({
    collection: 'planned-meals',
    id,
    user,
    overrideAccess: false,
  })
}
