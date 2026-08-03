import { describe, expect, it } from 'vitest'

import { plannedMealDisplayTitle } from '@/lib/meals/display'
import type { PlannedMealDTO } from '@/lib/meals/types'

function meal(overrides: Partial<PlannedMealDTO> = {}): PlannedMealDTO {
  return {
    id: 'meal-1',
    mealSlotId: 'slot-1',
    recipeId: null,
    title: null,
    ...overrides,
  }
}

describe('plannedMealDisplayTitle', () => {
  it('uses the trimmed free-text title before the recipe title', () => {
    expect(plannedMealDisplayTitle(meal({ title: '  Taco night  ' }), 'Tacos')).toBe('Taco night')
  })

  it('uses the recipe title when the free-text title is absent', () => {
    expect(plannedMealDisplayTitle(meal(), 'Tacos')).toBe('Tacos')
  })

  it('uses Untitled meal when neither title is available', () => {
    expect(plannedMealDisplayTitle(meal({ title: '   ' }), '   ')).toBe('Untitled meal')
    expect(plannedMealDisplayTitle(meal(), null)).toBe('Untitled meal')
  })
})
