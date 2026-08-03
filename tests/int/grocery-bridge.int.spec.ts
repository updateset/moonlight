import config from '@/payload.config'
import { createRecipeForUser } from '@/lib/meals/recipeWrite'
import { upsertPlannedMealForUser } from '@/lib/meals/mealWrite'
import { addRecipeIngredientsToGroceryForUser } from '@/lib/meals/groceryBridge'
import type { Household, User } from '@/payload-types'
import { getPayload, type Payload } from 'payload'
import { beforeAll, describe, expect, it } from 'vitest'

let payload: Payload
let householdSequence = 0

async function setupHousehold(): Promise<{ user: User; household: Household }> {
  const stamp = `${Date.now()}-${householdSequence++}`
  const user = await payload.create({
    collection: 'users',
    data: { email: `grocery-owner-${stamp}@test.com`, password: 'testtest' },
    overrideAccess: true,
  })
  const household = await payload.create({
    collection: 'households',
    data: { name: `Groceries ${stamp}` },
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

describe('grocery bridge', () => {
  beforeAll(async () => {
    payload = await getPayload({ config: await config })
  })

  it('adds recipe ingredients and skips unchecked duplicates on a second call', async () => {
    const { user, household } = await setupHousehold()
    const recipe = await createRecipeForUser(payload, user, household.id, {
      title: 'Pancakes',
      ingredients: [
        { quantity: '2', unit: 'cups', name: 'Flour' },
        { name: 'Eggs' },
      ],
    })

    const first = await addRecipeIngredientsToGroceryForUser(payload, user, household.id, {
      recipeId: recipe.id,
    })
    const second = await addRecipeIngredientsToGroceryForUser(payload, user, household.id, {
      recipeId: recipe.id,
    })

    expect(first).toMatchObject({ added: 2, skipped: 0 })
    expect(second).toEqual({ added: 0, skipped: 2, listId: first.listId })

    const { docs } = await payload.find({
      collection: 'list-items',
      where: { list: { equals: first.listId } },
      depth: 0,
      user,
      overrideAccess: false,
    })
    expect(docs).toHaveLength(2)
    expect(docs.map((item) => item.text).sort()).toEqual(['2 cups Flour', 'Eggs'])
    expect(docs.every((item) => item.sourceRecipe === recipe.id)).toBe(true)
    expect(docs.every((item) => item.sourceMeal == null)).toBe(true)
  })

  it('records the planned meal as the source when adding its recipe', async () => {
    const { user, household } = await setupHousehold()
    const recipe = await createRecipeForUser(payload, user, household.id, {
      title: 'Tacos',
      ingredients: [{ name: 'Tortillas' }],
    })
    const planned = await upsertPlannedMealForUser(payload, user, household.id, {
      weekStart: '2026-08-02',
      date: '2026-08-03',
      mealType: 'dinner',
      recipeId: recipe.id,
    })

    const result = await addRecipeIngredientsToGroceryForUser(payload, user, household.id, {
      recipeId: recipe.id,
      plannedMealId: planned.meal.id,
    })

    const { docs } = await payload.find({
      collection: 'list-items',
      where: { list: { equals: result.listId } },
      depth: 0,
      user,
      overrideAccess: false,
    })
    expect(docs).toHaveLength(1)
    expect(docs[0]).toMatchObject({
      sourceRecipe: recipe.id,
      sourceMeal: planned.meal.id,
    })
  })

  it('rejects a recipe with no usable ingredients', async () => {
    const { user, household } = await setupHousehold()
    const recipe = await createRecipeForUser(payload, user, household.id, {
      title: 'Empty recipe',
    })

    await expect(
      addRecipeIngredientsToGroceryForUser(payload, user, household.id, { recipeId: recipe.id }),
    ).rejects.toThrow('Recipe has no ingredients to add.')
  })

  it('denies a recipe from another household', async () => {
    const { user: owner, household } = await setupHousehold()
    const { user: outsider, household: otherHousehold } = await setupHousehold()
    const recipe = await createRecipeForUser(payload, owner, household.id, {
      title: 'Private recipe',
      ingredients: [{ name: 'Secret ingredient' }],
    })

    await expect(
      addRecipeIngredientsToGroceryForUser(payload, outsider, otherHousehold.id, {
        recipeId: recipe.id,
      }),
    ).rejects.toThrow('Recipe not found.')
  })
})
