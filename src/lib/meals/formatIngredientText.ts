export function formatIngredientText(ingredient: {
  name: string
  quantity?: string | null
  unit?: string | null
}): string | null {
  const name = ingredient.name.trim()
  if (!name) {
    return null
  }

  return [ingredient.quantity?.trim(), ingredient.unit?.trim(), name].filter(Boolean).join(' ')
}
