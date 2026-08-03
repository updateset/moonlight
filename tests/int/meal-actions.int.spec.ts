import config from '@/payload.config'
import {
  createRecipeForUser,
  deleteRecipeForUser,
  updateRecipeForUser,
  validateRecipeWrite,
} from '@/lib/meals/recipeWrite'
import {
  deletePlannedMealForUser,
  ensureMealPlanForUser,
  ensureMealSlotForUser,
  updateMealSlotNotesForUser,
  upsertPlannedMealForUser,
  validatePlannedMealWrite,
} from '@/lib/meals/mealWrite'
import type { Household, User } from '@/payload-types'
import { getPayload, type Payload } from 'payload'
import { beforeAll, describe, expect, it } from 'vitest'

let payload: Payload

async function setupHousehold(stamp: number): Promise<{
  user: User
  household: Household
}> {
  const user = await payload.create({
    collection: 'users',
    data: { email: `meals-owner-${stamp}@test.com`, password: 'testtest' },
    overrideAccess: true,
  })
  const household = await payload.create({
    collection: 'households',
    data: { name: `Meals ${stamp}` },
    overrideAccess: true,
  })
  await payload.create({
    collection: 'memberships',
    data: {
      household: household.id,
      user: user.id,
      role: 'owner',
      inviteStatus: 'accepted',
    },
    overrideAccess: true,
  })

  return { user, household }
}

describe('meal write helpers', () => {
  beforeAll(async () => {
    payload = await getPayload({ config: await config })
  })

  it('creates, updates, and deletes a recipe', async () => {
    const { user, household } = await setupHousehold(Date.now())
    const recipe = await createRecipeForUser(payload, user, household.id, {
      title: '  Tomato Soup  ',
      category: 'Dinner',
      ingredients: [{ name: 'Tomatoes', quantity: '4', unit: 'whole' }],
      servings: 4,
    })

    expect(recipe).toMatchObject({
      title: 'Tomato Soup',
      category: 'Dinner',
      ingredients: [{ name: 'Tomatoes', quantity: '4', unit: 'whole' }],
      servings: 4,
      source: 'manual',
    })

    const updated = await updateRecipeForUser(payload, user, household.id, recipe.id, {
      title: 'Roasted Tomato Soup',
      steps: 'Roast tomatoes, then blend.',
    })
    expect(updated.title).toBe('Roasted Tomato Soup')
    expect(updated.steps).toBe('Roast tomatoes, then blend.')

    await deleteRecipeForUser(payload, user, household.id, recipe.id)
    const result = await payload.find({
      collection: 'recipes',
      where: { id: { equals: recipe.id } },
      user,
      overrideAccess: false,
    })
    expect(result.docs).toHaveLength(0)
  })

  it('rejects a recipe with an empty title', async () => {
    expect(validateRecipeWrite({ title: '   ' })).toBe('Recipe title is required.')

    const { user, household } = await setupHousehold(Date.now())
    await expect(
      createRecipeForUser(payload, user, household.id, { title: '   ' }),
    ).rejects.toThrow('Recipe title is required.')
  })

  it('ensures one meal plan per household week', async () => {
    const { user, household } = await setupHousehold(Date.now())

    const first = await ensureMealPlanForUser(payload, user, household.id, '2026-08-02')
    const second = await ensureMealPlanForUser(payload, user, household.id, '2026-08-02')

    expect(first).toEqual(second)
    const result = await payload.find({
      collection: 'meal-plans',
      where: { household: { equals: household.id } },
      user,
      overrideAccess: false,
    })
    expect(result.docs.filter((plan) => plan.weekStart.slice(0, 10) === '2026-08-02')).toHaveLength(1)
  })

  it('ensures one meal slot per plan, date, and meal type', async () => {
    const { user, household } = await setupHousehold(Date.now())
    const plan = await ensureMealPlanForUser(payload, user, household.id, '2026-08-02')

    const first = await ensureMealSlotForUser(payload, user, household.id, {
      mealPlanId: plan.id,
      date: '2026-08-03',
      mealType: 'dinner',
      notes: 'Use leftovers',
    })
    const second = await ensureMealSlotForUser(payload, user, household.id, {
      mealPlanId: plan.id,
      date: '2026-08-03',
      mealType: 'dinner',
    })

    expect(second.id).toBe(first.id)
    expect(second.notes).toBe('Use leftovers')
  })

  it('creates free-text and recipe planned meals, updates them, and deletes them', async () => {
    const { user, household } = await setupHousehold(Date.now())
    const recipe = await createRecipeForUser(payload, user, household.id, { title: 'Pasta' })

    const freeText = await upsertPlannedMealForUser(payload, user, household.id, {
      weekStart: '2026-08-02',
      date: '2026-08-02',
      mealType: 'breakfast',
      title: '  Pancakes  ',
      notes: 'Make extra',
    })
    expect(freeText.meal).toMatchObject({
      title: 'Pancakes',
      recipeId: null,
      mealSlotId: freeText.slot.id,
    })
    expect(freeText.slot.notes).toBe('Make extra')

    const recipeMeal = await upsertPlannedMealForUser(payload, user, household.id, {
      weekStart: '2026-08-02',
      date: '2026-08-03',
      mealType: 'dinner',
      recipeId: recipe.id,
    })
    expect(recipeMeal.meal.recipeId).toBe(recipe.id)

    const updated = await upsertPlannedMealForUser(payload, user, household.id, {
      weekStart: '2026-08-02',
      date: '2026-08-02',
      mealType: 'breakfast',
      plannedMealId: freeText.meal.id,
      title: 'Waffles',
    })
    expect(updated.meal.title).toBe('Waffles')
    expect(updated.meal.mealSlotId).toBe(freeText.slot.id)

    const slot = await updateMealSlotNotesForUser(
      payload,
      user,
      household.id,
      freeText.slot.id,
      'Updated note',
    )
    expect(slot.notes).toBe('Updated note')

    await deletePlannedMealForUser(payload, user, household.id, recipeMeal.meal.id)
    const result = await payload.find({
      collection: 'planned-meals',
      where: { id: { equals: recipeMeal.meal.id } },
      user,
      overrideAccess: false,
    })
    expect(result.docs).toHaveLength(0)
  })

  it('requires a recipe or non-empty planned meal title', async () => {
    expect(
      validatePlannedMealWrite({
        weekStart: '2026-08-02',
        date: '2026-08-02',
        mealType: 'lunch',
        title: '   ',
      }),
    ).toBe('A recipe or meal title is required.')
  })

  it('denies cross-household recipe and planned meal updates', async () => {
    const stamp = Date.now()
    const { user: owner, household } = await setupHousehold(stamp)
    const { user: outsider, household: otherHousehold } = await setupHousehold(stamp + 1)
    const recipe = await createRecipeForUser(payload, owner, household.id, { title: 'Private recipe' })
    const planned = await upsertPlannedMealForUser(payload, owner, household.id, {
      weekStart: '2026-08-02',
      date: '2026-08-02',
      mealType: 'dinner',
      title: 'Private meal',
    })

    await expect(
      updateRecipeForUser(payload, outsider, otherHousehold.id, recipe.id, {
        title: 'Hijacked recipe',
      }),
    ).rejects.toThrow()
    await expect(
      upsertPlannedMealForUser(payload, outsider, otherHousehold.id, {
        weekStart: '2026-08-02',
        date: '2026-08-02',
        mealType: 'dinner',
        plannedMealId: planned.meal.id,
        title: 'Hijacked meal',
      }),
    ).rejects.toThrow()
  })
})
