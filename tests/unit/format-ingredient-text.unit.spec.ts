import { formatIngredientText } from '@/lib/meals/formatIngredientText'
import { describe, expect, it } from 'vitest'

describe('formatIngredientText', () => {
  it('joins trimmed quantity, unit, and name', () => {
    expect(
      formatIngredientText({
        quantity: ' 2 ',
        unit: ' cups ',
        name: ' flour ',
      }),
    ).toBe('2 cups flour')
  })

  it('returns a trimmed name when quantity and unit are absent', () => {
    expect(formatIngredientText({ name: '  Eggs  ' })).toBe('Eggs')
  })

  it('returns null when name is empty', () => {
    expect(formatIngredientText({ quantity: '1', unit: 'cup', name: '  ' })).toBeNull()
  })
})
