'use client'

import { useEffect, useRef, useState } from 'react'

import {
  type PlannedMealWriteInput,
  validatePlannedMealWrite,
} from '@/lib/meals/mealWrite'
import type { MealType, RecipeDTO } from '@/lib/meals/types'

const MEAL_TYPE_LABELS: Record<MealType, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
  snack: 'Snack',
}

const dateLabelFormatter = new Intl.DateTimeFormat(undefined, {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
})

function parseDateKey(key: string): Date {
  const [year, month, day] = key.split('-').map(Number)
  return new Date(year, month - 1, day)
}

export type PlannedMealDraft = {
  title: string
  recipeId: string | null
  notes: string | null
}

export type PlannedMealEditorProps = {
  mode: 'create' | 'edit'
  date: string
  mealType: MealType
  weekStart: string
  draft: PlannedMealDraft
  recipes: RecipeDTO[]
  plannedMealId?: string
  onClose: () => void
  onSave: (input: PlannedMealWriteInput) => void | Promise<void>
  onDelete?: () => void | Promise<void>
  onAddToGrocery?: () => void | Promise<void>
  error?: string | null
  status?: string | null
}

function draftToWriteInput(
  draft: PlannedMealDraft,
  context: {
    weekStart: string
    date: string
    mealType: MealType
    plannedMealId?: string
  },
): PlannedMealWriteInput {
  return {
    weekStart: context.weekStart,
    date: context.date,
    mealType: context.mealType,
    title: draft.title.trim() || null,
    recipeId: draft.recipeId?.trim() || null,
    notes: draft.notes?.trim() || null,
    plannedMealId: context.plannedMealId,
  }
}

export function PlannedMealEditor({
  mode,
  date,
  mealType,
  weekStart,
  draft,
  recipes,
  plannedMealId,
  onClose,
  onSave,
  onDelete,
  onAddToGrocery,
  error: externalError,
  status,
}: PlannedMealEditorProps) {
  const titleRef = useRef<HTMLInputElement>(null)
  const [form, setForm] = useState<PlannedMealDraft>(draft)
  const [validationError, setValidationError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [addingToGrocery, setAddingToGrocery] = useState(false)

  useEffect(() => {
    setForm(draft)
    setValidationError(null)
  }, [draft, mode, plannedMealId, date, mealType])

  useEffect(() => {
    titleRef.current?.focus()
  }, [])

  const updateForm = (patch: Partial<PlannedMealDraft>) => {
    setForm((current) => ({ ...current, ...patch }))
  }

  const handleSave = async () => {
    const input = draftToWriteInput(form, { weekStart, date, mealType, plannedMealId })
    const validationMessage = validatePlannedMealWrite(input)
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
    if (mode !== 'edit' || !plannedMealId || !onDelete) {
      return
    }

    if (!window.confirm('Delete this planned meal? This cannot be undone.')) {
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
    if (mode !== 'edit' || !plannedMealId || !form.recipeId || !onAddToGrocery) {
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
  const dateLabel = dateLabelFormatter.format(parseDateKey(date))
  const subtitle = `${dateLabel} · ${MEAL_TYPE_LABELS[mealType]}`
  const canAddToGrocery = mode === 'edit' && plannedMealId && form.recipeId && onAddToGrocery
  const busy = pending || deleting || addingToGrocery

  return (
    <div
      className="planned-meal-editor"
      role="dialog"
      aria-modal="true"
      aria-labelledby="planned-meal-editor-title"
    >
      <button
        type="button"
        className="planned-meal-editor__backdrop"
        aria-label="Close planned meal editor"
        disabled={busy}
        onClick={onClose}
      />
      <aside className="planned-meal-editor__panel">
        <header className="planned-meal-editor__header">
          <div className="planned-meal-editor__heading">
            <h2 id="planned-meal-editor-title">
              {mode === 'create' ? 'Add meal' : 'Edit meal'}
            </h2>
            <p className="planned-meal-editor__subtitle">{subtitle}</p>
          </div>
          <button
            type="button"
            className="planned-meal-editor__close"
            aria-label="Close"
            disabled={busy}
            onClick={onClose}
          >
            ×
          </button>
        </header>

        <form
          className="planned-meal-editor__form auth-form"
          onSubmit={(event) => {
            event.preventDefault()
            void handleSave()
          }}
        >
          <div className="auth-form__field">
            <label htmlFor="planned-meal-editor-title-input">Title</label>
            <input
              ref={titleRef}
              id="planned-meal-editor-title-input"
              type="text"
              value={form.title}
              disabled={busy}
              onChange={(event) => updateForm({ title: event.target.value })}
              placeholder="Optional if a recipe is selected"
            />
          </div>

          <div className="auth-form__field">
            <label htmlFor="planned-meal-editor-recipe">Recipe</label>
            <select
              id="planned-meal-editor-recipe"
              value={form.recipeId ?? ''}
              disabled={busy}
              onChange={(event) =>
                updateForm({ recipeId: event.target.value ? event.target.value : null })
              }
            >
              <option value="">None</option>
              {recipes.map((recipe) => (
                <option key={recipe.id} value={recipe.id}>
                  {recipe.title}
                </option>
              ))}
            </select>
          </div>

          <div className="auth-form__field">
            <label htmlFor="planned-meal-editor-notes">Notes</label>
            <textarea
              id="planned-meal-editor-notes"
              rows={3}
              value={form.notes ?? ''}
              disabled={busy}
              onChange={(event) => updateForm({ notes: event.target.value || null })}
              placeholder="Optional notes for this meal slot"
            />
          </div>

          {error ? <p className="auth-form__error">{error}</p> : null}
          {status ? <p className="auth-form__success" role="status">{status}</p> : null}

          <div className="planned-meal-editor__actions">
            {mode === 'edit' ? (
              <div className="planned-meal-editor__actions-secondary">
                {canAddToGrocery ? (
                  <button
                    type="button"
                    className="planned-meal-editor__grocery"
                    disabled={busy}
                    onClick={() => void handleAddToGrocery()}
                  >
                    {addingToGrocery ? 'Adding…' : 'Add to Grocery List'}
                  </button>
                ) : null}
                <button
                  type="button"
                  className="planned-meal-editor__delete"
                  disabled={busy}
                  onClick={() => void handleDelete()}
                >
                  {deleting ? 'Deleting…' : 'Delete'}
                </button>
              </div>
            ) : (
              <span />
            )}

            <div className="planned-meal-editor__actions-primary">
              <button
                type="button"
                className="planned-meal-editor__cancel"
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
