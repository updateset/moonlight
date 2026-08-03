'use client'

import { useEffect, useRef, useState } from 'react'

import {
  ColorSwatchPicker,
  resolveColorOption,
} from '@/components/frontend/ColorSwatchPicker'
import { COLOR_OPTIONS } from '@/fields/color'
import type { ListWriteInput } from '@/lib/lists/listWrite'
import { validateListWrite } from '@/lib/lists/listWrite'
import type { ListType } from '@/lib/lists/types'

export type ListDraft = {
  name: string
  type: ListType
  color: string
}

export type ListEditorProps = {
  mode: 'create' | 'edit'
  listId?: string
  draft: ListDraft
  onClose: () => void
  onSave: (input: ListWriteInput) => void | Promise<void>
  onDelete?: () => void | Promise<void>
  error?: string | null
}

type ColorValue = (typeof COLOR_OPTIONS)[number]

function draftToWriteInput(draft: ListDraft): ListWriteInput {
  return {
    name: draft.name,
    type: draft.type,
    color: draft.color,
  }
}

export function ListEditor({
  mode,
  listId,
  draft,
  onClose,
  onSave,
  onDelete,
  error: externalError,
}: ListEditorProps) {
  const nameRef = useRef<HTMLInputElement>(null)
  const [form, setForm] = useState<ListDraft>(draft)
  const [color, setColor] = useState<ColorValue>(resolveColorOption(draft.color))
  const [validationError, setValidationError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    setForm(draft)
    setColor(resolveColorOption(draft.color))
    setValidationError(null)
  }, [draft, mode, listId])

  useEffect(() => {
    nameRef.current?.focus()
  }, [])

  const updateForm = (patch: Partial<ListDraft>) => {
    setForm((current) => ({ ...current, ...patch }))
  }

  const handleSave = async () => {
    const input = draftToWriteInput({ ...form, color })
    const validationMessage = validateListWrite(input)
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
    if (mode !== 'edit' || !listId || !onDelete) {
      return
    }

    if (!window.confirm('Delete this list and all of its items? This cannot be undone.')) {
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

  const error = externalError ?? validationError

  return (
    <div className="list-editor" role="dialog" aria-modal="true" aria-labelledby="list-editor-title">
      <button
        type="button"
        className="list-editor__backdrop"
        aria-label="Close list editor"
        onClick={onClose}
      />
      <aside className="list-editor__panel">
        <header className="list-editor__header">
          <h2 id="list-editor-title">{mode === 'create' ? 'Create list' : 'Edit list'}</h2>
          <button type="button" className="list-editor__close" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </header>

        <form
          className="list-editor__form auth-form"
          onSubmit={(event) => {
            event.preventDefault()
            void handleSave()
          }}
        >
          <div className="auth-form__field">
            <label htmlFor="list-editor-name">Name</label>
            <input
              ref={nameRef}
              id="list-editor-name"
              type="text"
              value={form.name}
              onChange={(event) => updateForm({ name: event.target.value })}
              required
            />
          </div>

          <div className="auth-form__field">
            <label htmlFor="list-editor-type">Type</label>
            <select
              id="list-editor-type"
              value={form.type}
              onChange={(event) => updateForm({ type: event.target.value as ListType })}
            >
              <option value="grocery">Grocery</option>
              <option value="todo">To-do</option>
              <option value="custom">Custom</option>
            </select>
          </div>

          <ColorSwatchPicker
            id="list-editor-color"
            value={color}
            onChange={(nextColor) => {
              setColor(nextColor)
              updateForm({ color: nextColor })
            }}
          />

          {error ? <p className="auth-form__error">{error}</p> : null}

          <div className="list-editor__actions">
            {mode === 'edit' ? (
              <button
                type="button"
                className="list-editor__delete"
                disabled={pending || deleting}
                onClick={() => void handleDelete()}
              >
                {deleting ? 'Deleting…' : 'Delete'}
              </button>
            ) : (
              <span />
            )}

            <div className="list-editor__actions-primary">
              <button
                type="button"
                className="list-editor__cancel"
                disabled={pending || deleting}
                onClick={onClose}
              >
                Cancel
              </button>
              <button type="submit" className="auth-form__submit" disabled={pending || deleting}>
                {pending ? 'Saving…' : 'Save'}
              </button>
            </div>
          </div>
        </form>
      </aside>
    </div>
  )
}
