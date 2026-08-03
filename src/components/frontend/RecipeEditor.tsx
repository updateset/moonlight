'use client'

import { useEffect, useRef, useState } from 'react'

import type { RecipeWriteInput } from '@/lib/meals/recipeWrite'
import { validateRecipeWrite } from '@/lib/meals/recipeWrite'
import type { RecipeDTO } from '@/lib/meals/types'

export type RecipeIngredientDraft = {
  name: string
  quantity: string
  unit: string
}

export type RecipeDraft = {
  title: string
  category: string
  description: string
  ingredients: RecipeIngredientDraft[]
  steps: string
  servings: string
  cookTime: string
}

export type RecipeEditorProps = {
  mode: 'create' | 'edit'
  recipeId?: string
  draft: RecipeDraft
  onClose: () => void
  onSave: (input: RecipeWriteInput) => void | Promise<void>
  onDelete?: () => void | Promise<void>
  onAddToGrocery?: () => void | Promise<void>
  error?: string | null
  status?: string | null
}

function emptyIngredient(): RecipeIngredientDraft {
  return { name: '', quantity: '', unit: '' }
}

export function getCreateRecipeDraft(): RecipeDraft {
  return {
    title: '',
    category: '',
    description: '',
    ingredients: [emptyIngredient()],
    steps: '',
    servings: '',
    cookTime: '',
  }
}

export function recipeToDraft(recipe: RecipeDTO): RecipeDraft {
  return {
    title: recipe.title,
    category: recipe.category ?? '',
    description: recipe.description ?? '',
    ingredients:
      recipe.ingredients.length > 0
        ? recipe.ingredients.map((ingredient) => ({
            name: ingredient.name,
            quantity: ingredient.quantity ?? '',
            unit: ingredient.unit ?? '',
          }))
        : [emptyIngredient()],
    steps: recipe.steps ?? '',
    servings: recipe.servings != null ? String(recipe.servings) : '',
    cookTime: recipe.cookTime ?? '',
  }
}

function draftToWriteInput(draft: RecipeDraft): RecipeWriteInput {
  const trimmedServings = draft.servings.trim()
  const parsedServings =
    trimmedServings.length > 0 && Number.isFinite(Number(trimmedServings))
      ? Math.max(0, Math.floor(Number(trimmedServings)))
      : null

  return {
    title: draft.title,
    category: draft.category.trim() || null,
    description: draft.description.trim() || null,
    ingredients: draft.ingredients
      .filter((ingredient) => ingredient.name.trim())
      .map((ingredient) => ({
        name: ingredient.name,
        quantity: ingredient.quantity.trim() || null,
        unit: ingredient.unit.trim() || null,
      })),
    steps: draft.steps.trim() || null,
    servings: parsedServings,
    cookTime: draft.cookTime.trim() || null,
  }
}

export function RecipeEditor({
  mode,
  recipeId,
  draft,
  onClose,
  onSave,
  onDelete,
  onAddToGrocery,
  error: externalError,
  status,
}: RecipeEditorProps) {
  const titleRef = useRef<HTMLInputElement>(null)
  const [form, setForm] = useState<RecipeDraft>(draft)
  const [validationError, setValidationError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [addingToGrocery, setAddingToGrocery] = useState(false)

  useEffect(() => {
    setForm(draft)
    setValidationError(null)
  }, [draft, mode, recipeId])

  useEffect(() => {
    titleRef.current?.focus()
  }, [])

  const updateForm = (patch: Partial<RecipeDraft>) => {
    setForm((current) => ({ ...current, ...patch }))
  }

  const updateIngredient = (index: number, patch: Partial<RecipeIngredientDraft>) => {
    setForm((current) => ({
      ...current,
      ingredients: current.ingredients.map((ingredient, ingredientIndex) =>
        ingredientIndex === index ? { ...ingredient, ...patch } : ingredient,
      ),
    }))
  }

  const addIngredient = () => {
    setForm((current) => ({
      ...current,
      ingredients: [...current.ingredients, emptyIngredient()],
    }))
  }

  const removeIngredient = (index: number) => {
    setForm((current) => {
      const nextIngredients = current.ingredients.filter(
        (_, ingredientIndex) => ingredientIndex !== index,
      )
      return {
        ...current,
        ingredients: nextIngredients.length > 0 ? nextIngredients : [emptyIngredient()],
      }
    })
  }

  const handleSave = async () => {
    const input = draftToWriteInput(form)
    const validationMessage = validateRecipeWrite(input)
    if (validationMessage) {
      setValidationError(validationMessage)
      return
    }

    setPending(true)
    setValidationError(null)

    try {
      await onSave(input)
    } finally {
      setPending(false)
    }
  }

  const handleDelete = async () => {
    if (mode !== 'edit' || !recipeId || !onDelete) {
      return
    }

    if (!window.confirm('Delete this recipe? This cannot be undone.')) {
      return
    }

    setDeleting(true)
    setValidationError(null)

    try {
      await onDelete()
    } finally {
      setDeleting(false)
    }
  }

  const handleAddToGrocery = async () => {
    if (mode !== 'edit' || !recipeId || !onAddToGrocery) {
      return
    }

    setAddingToGrocery(true)
    setValidationError(null)

    try {
      await onAddToGrocery()
    } finally {
      setAddingToGrocery(false)
    }
  }

  const error = externalError ?? validationError
  const hasNamedIngredients = form.ingredients.some((ingredient) => ingredient.name.trim())
  const canAddToGrocery = mode === 'edit' && recipeId && onAddToGrocery && hasNamedIngredients
  const busy = pending || deleting || addingToGrocery

  return (
    <div
      className="recipe-editor"
      role="dialog"
      aria-modal="true"
      aria-labelledby="recipe-editor-title"
    >
      <button
        type="button"
        className="recipe-editor__backdrop"
        aria-label="Close recipe editor"
        disabled={busy}
        onClick={onClose}
      />
      <aside className="recipe-editor__panel">
        <header className="recipe-editor__header">
          <h2 id="recipe-editor-title">{mode === 'create' ? 'Create recipe' : 'Edit recipe'}</h2>
          <button
            type="button"
            className="recipe-editor__close"
            aria-label="Close"
            disabled={busy}
            onClick={onClose}
          >
            ×
          </button>
        </header>

        <form
          className="recipe-editor__form auth-form"
          onSubmit={(event) => {
            event.preventDefault()
            void handleSave()
          }}
        >
          <div className="auth-form__field">
            <label htmlFor="recipe-editor-title-input">Title</label>
            <input
              ref={titleRef}
              id="recipe-editor-title-input"
              type="text"
              value={form.title}
              disabled={busy}
              onChange={(event) => updateForm({ title: event.target.value })}
              required
            />
          </div>

          <div className="auth-form__field">
            <label htmlFor="recipe-editor-category">Category</label>
            <input
              id="recipe-editor-category"
              type="text"
              value={form.category}
              disabled={busy}
              onChange={(event) => updateForm({ category: event.target.value })}
              placeholder="Dinner, dessert, side…"
            />
          </div>

          <div className="auth-form__field">
            <label htmlFor="recipe-editor-description">Description</label>
            <textarea
              id="recipe-editor-description"
              rows={3}
              value={form.description}
              disabled={busy}
              onChange={(event) => updateForm({ description: event.target.value })}
            />
          </div>

          <fieldset className="recipe-editor__ingredients">
            <legend className="auth-form__field-label">Ingredients</legend>
            <ul className="recipe-editor__ingredient-list">
              {form.ingredients.map((ingredient, index) => (
                <li key={index} className="recipe-editor__ingredient-row">
                  <div className="auth-form__field">
                    <label htmlFor={`recipe-editor-ingredient-name-${index}`}>Name</label>
                    <input
                      id={`recipe-editor-ingredient-name-${index}`}
                      type="text"
                      value={ingredient.name}
                      disabled={busy}
                      onChange={(event) => updateIngredient(index, { name: event.target.value })}
                      placeholder="Flour"
                    />
                  </div>
                  <div className="auth-form__field">
                    <label htmlFor={`recipe-editor-ingredient-quantity-${index}`}>Qty</label>
                    <input
                      id={`recipe-editor-ingredient-quantity-${index}`}
                      type="text"
                      value={ingredient.quantity}
                      disabled={busy}
                      onChange={(event) =>
                        updateIngredient(index, { quantity: event.target.value })
                      }
                      placeholder="2"
                    />
                  </div>
                  <div className="auth-form__field">
                    <label htmlFor={`recipe-editor-ingredient-unit-${index}`}>Unit</label>
                    <input
                      id={`recipe-editor-ingredient-unit-${index}`}
                      type="text"
                      value={ingredient.unit}
                      disabled={busy}
                      onChange={(event) => updateIngredient(index, { unit: event.target.value })}
                      placeholder="cups"
                    />
                  </div>
                  <button
                    type="button"
                    className="recipe-editor__ingredient-remove"
                    aria-label={`Remove ingredient ${index + 1}`}
                    disabled={busy}
                    onClick={() => removeIngredient(index)}
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
            <button
              type="button"
              className="recipe-editor__ingredient-add"
              disabled={busy}
              onClick={addIngredient}
            >
              Add ingredient
            </button>
          </fieldset>

          <div className="auth-form__field">
            <label htmlFor="recipe-editor-steps">Steps</label>
            <textarea
              id="recipe-editor-steps"
              rows={5}
              value={form.steps}
              disabled={busy}
              onChange={(event) => updateForm({ steps: event.target.value })}
            />
          </div>

          <div className="recipe-editor__row">
            <div className="auth-form__field">
              <label htmlFor="recipe-editor-servings">Servings</label>
              <input
                id="recipe-editor-servings"
                type="number"
                min={0}
                step={1}
                value={form.servings}
                disabled={busy}
                onChange={(event) => updateForm({ servings: event.target.value })}
              />
            </div>

            <div className="auth-form__field">
              <label htmlFor="recipe-editor-cook-time">Cook time</label>
              <input
                id="recipe-editor-cook-time"
                type="text"
                value={form.cookTime}
                disabled={busy}
                onChange={(event) => updateForm({ cookTime: event.target.value })}
                placeholder="30 min"
              />
            </div>
          </div>

          {error ? <p className="auth-form__error">{error}</p> : null}
          {status ? <p className="auth-form__success" role="status">{status}</p> : null}

          <div className="recipe-editor__actions">
            {mode === 'edit' ? (
              <div className="recipe-editor__actions-secondary">
                {canAddToGrocery ? (
                  <button
                    type="button"
                    className="recipe-editor__grocery"
                    disabled={busy}
                    onClick={() => void handleAddToGrocery()}
                  >
                    {addingToGrocery ? 'Adding…' : 'Add to Grocery List'}
                  </button>
                ) : null}
                <button
                  type="button"
                  className="recipe-editor__delete"
                  disabled={busy}
                  onClick={() => void handleDelete()}
                >
                  {deleting ? 'Deleting…' : 'Delete'}
                </button>
              </div>
            ) : (
              <span />
            )}

            <div className="recipe-editor__actions-primary">
              <button
                type="button"
                className="recipe-editor__cancel"
                disabled={busy}
                onClick={onClose}
              >
                Cancel
              </button>
              <button type="submit" className="auth-form__submit" disabled={busy}>
                {pending ? 'Saving…' : 'Save'}
              </button>
            </div>
          </div>
        </form>
      </aside>
    </div>
  )
}
