'use client'

import type { RecipeDTO } from '@/lib/meals/types'

export type RecipeBoxProps = {
  recipes: RecipeDTO[]
  onCreate: () => void
  onEdit: (recipe: RecipeDTO) => void
}

export function RecipeBox({ recipes, onCreate, onEdit }: RecipeBoxProps) {
  return (
    <section className="recipe-box" aria-label="Recipe box">
      <div className="recipe-box__header">
        <h2 className="recipe-box__title">Recipes</h2>
        <button
          type="button"
          className="recipe-box__create"
          aria-label="Create recipe"
          onClick={onCreate}
        >
          +
        </button>
      </div>

      {recipes.length === 0 ? (
        <p className="recipe-box__empty">No recipes yet. Create one to get started.</p>
      ) : (
        <ul className="recipe-box__list">
          {recipes.map((recipe) => (
            <li key={recipe.id}>
              <button
                type="button"
                className="recipe-box__item"
                onClick={() => onEdit(recipe)}
              >
                <span className="recipe-box__name">{recipe.title}</span>
                {recipe.category ? (
                  <span className="recipe-box__badge">{recipe.category}</span>
                ) : null}
                {recipe.cookTime ? (
                  <span className="recipe-box__meta">{recipe.cookTime}</span>
                ) : null}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
