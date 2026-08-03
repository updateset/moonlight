'use client'

import { useEffect, useRef, useState } from 'react'

import {
  ColorSwatchPicker,
  resolveColorOption,
} from '@/components/frontend/ColorSwatchPicker'
import { COLOR_OPTIONS } from '@/fields/color'
import {
  createTaskAction,
  deleteTaskAction,
  updateTaskAction,
} from '@/lib/tasks/actions'
import type { TaskDTO } from '@/lib/tasks/types'
import type { TaskWriteInput } from '@/lib/tasks/taskWrite'

export type TaskDraft = {
  kind: 'chore' | 'routine'
  title: string
  emoji: string
  description: string
  color: string
  assigneeIds: string[]
  recurrenceFrequency: 'none' | 'daily' | 'weekly' | 'monthly'
  recurrenceInterval: number
  recurrenceEndDate: string | null
  dueDate: string | null
  dueTime: string
  timeOfDay: 'morning' | 'afternoon' | 'evening' | ''
  habitTracking: boolean
  starValue: number
  notifyEnabled: boolean
  notifyMinutesBefore: number
}

export type TaskEditorProps = {
  mode: 'create' | 'edit'
  taskId?: string
  draft: TaskDraft
  profiles: { id: string; name: string; color: string | null }[]
  onClose: () => void
  onSaved: (task: TaskDTO) => void
  onDeleted?: (id: string) => void
}

type ColorValue = (typeof COLOR_OPTIONS)[number]

function draftToWriteInput(draft: TaskDraft): TaskWriteInput {
  const recurrenceInterval = Number.isFinite(draft.recurrenceInterval)
    ? Math.max(1, Math.floor(draft.recurrenceInterval))
    : 1
  const starValue = Number.isFinite(draft.starValue) ? Math.max(0, Math.floor(draft.starValue)) : 0

  return {
    kind: draft.kind,
    title: draft.title,
    emoji: draft.emoji.trim() || null,
    description: draft.description.trim() || null,
    color: draft.color,
    assigneeIds: draft.assigneeIds,
    recurrence: {
      frequency: draft.recurrenceFrequency,
      interval: recurrenceInterval,
      endDate: draft.recurrenceEndDate && draft.recurrenceEndDate.trim() ? draft.recurrenceEndDate : null,
    },
    dueDate: draft.kind === 'chore' ? draft.dueDate || null : null,
    dueTime: draft.kind === 'chore' ? draft.dueTime.trim() || null : null,
    timeOfDay: draft.kind === 'routine' ? draft.timeOfDay || null : null,
    habitTracking: draft.kind === 'routine' ? draft.habitTracking : false,
    starValue,
    notifyEnabled: draft.kind === 'chore' ? draft.notifyEnabled : false,
    notifyMinutesBefore: Number.isFinite(draft.notifyMinutesBefore)
      ? Math.max(0, Math.floor(draft.notifyMinutesBefore))
      : 15,
  }
}

export function TaskEditor({
  mode,
  taskId,
  draft,
  profiles,
  onClose,
  onSaved,
  onDeleted,
}: TaskEditorProps) {
  const titleRef = useRef<HTMLInputElement>(null)
  const [form, setForm] = useState<TaskDraft>(draft)
  const [color, setColor] = useState<ColorValue>(resolveColorOption(draft.color))
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    setForm(draft)
    setColor(resolveColorOption(draft.color))
    setError(null)
  }, [draft, mode, taskId])

  useEffect(() => {
    titleRef.current?.focus()
  }, [])

  const updateForm = (patch: Partial<TaskDraft>) => {
    setForm((current) => ({ ...current, ...patch }))
  }

  const toggleAssignee = (profileId: string, checked: boolean) => {
    updateForm({
      assigneeIds: checked
        ? [...form.assigneeIds, profileId]
        : form.assigneeIds.filter((id) => id !== profileId),
    })
  }

  const handleSave = async () => {
    setPending(true)
    setError(null)

    const input = draftToWriteInput({ ...form, color })
    const result =
      mode === 'create'
        ? await createTaskAction(input)
        : await updateTaskAction(taskId ?? '', input)

    setPending(false)

    if ('error' in result) {
      setError(result.error)
      return
    }

    onSaved(result.task)
    onClose()
  }

  const handleDelete = async () => {
    if (mode !== 'edit' || !taskId) {
      return
    }

    if (!window.confirm('Delete this task? This cannot be undone.')) {
      return
    }

    setDeleting(true)
    setError(null)
    const result = await deleteTaskAction(taskId)
    setDeleting(false)

    if ('error' in result) {
      setError(result.error)
      return
    }

    onDeleted?.(taskId)
    onClose()
  }

  return (
    <div className="task-editor" role="dialog" aria-modal="true" aria-labelledby="task-editor-title">
      <button
        type="button"
        className="task-editor__backdrop"
        aria-label="Close task editor"
        onClick={onClose}
      />
      <aside className="task-editor__panel">
        <header className="task-editor__header">
          <h2 id="task-editor-title">{mode === 'create' ? 'Create task' : 'Edit task'}</h2>
          <button type="button" className="task-editor__close" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </header>

        <form
          className="task-editor__form auth-form"
          onSubmit={(event) => {
            event.preventDefault()
            void handleSave()
          }}
        >
          <div className="task-editor__row">
            <div className="auth-form__field">
              <label htmlFor="task-editor-kind">Type</label>
              <select
                id="task-editor-kind"
                value={form.kind}
                onChange={(event) => updateForm({ kind: event.target.value as TaskDraft['kind'] })}
              >
                <option value="chore">Chore</option>
                <option value="routine">Routine</option>
              </select>
            </div>

            <div className="auth-form__field">
              <label htmlFor="task-editor-star-value">Star value</label>
              <input
                id="task-editor-star-value"
                type="number"
                min={0}
                step={1}
                value={form.starValue}
                onChange={(event) => updateForm({ starValue: Number(event.target.value) })}
              />
            </div>
          </div>

          <div className="auth-form__field">
            <label htmlFor="task-editor-title-input">Title</label>
            <input
              ref={titleRef}
              id="task-editor-title-input"
              type="text"
              value={form.title}
              onChange={(event) => updateForm({ title: event.target.value })}
              required
            />
          </div>

          <div className="task-editor__row">
            <div className="auth-form__field">
              <label htmlFor="task-editor-emoji">Emoji</label>
              <input
                id="task-editor-emoji"
                type="text"
                value={form.emoji}
                onChange={(event) => updateForm({ emoji: event.target.value })}
                placeholder="✨"
              />
            </div>

            <div className="auth-form__field">
              <label htmlFor="task-editor-recurrence-frequency">Recurrence</label>
              <select
                id="task-editor-recurrence-frequency"
                value={form.recurrenceFrequency}
                onChange={(event) =>
                  updateForm({
                    recurrenceFrequency: event.target.value as TaskDraft['recurrenceFrequency'],
                  })
                }
              >
                <option value="none">None</option>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </select>
            </div>
          </div>

          <div className="task-editor__row">
            <div className="auth-form__field">
              <label htmlFor="task-editor-recurrence-interval">Every</label>
              <input
                id="task-editor-recurrence-interval"
                type="number"
                min={1}
                step={1}
                value={form.recurrenceInterval}
                onChange={(event) => updateForm({ recurrenceInterval: Number(event.target.value) })}
              />
            </div>

            <div className="auth-form__field">
              <label htmlFor="task-editor-recurrence-end-date">Ends on</label>
              <input
                id="task-editor-recurrence-end-date"
                type="date"
                value={form.recurrenceEndDate ?? ''}
                onChange={(event) => updateForm({ recurrenceEndDate: event.target.value || null })}
              />
            </div>
          </div>

          <div className="auth-form__field">
            <label htmlFor="task-editor-description">Description</label>
            <textarea
              id="task-editor-description"
              rows={3}
              value={form.description}
              onChange={(event) => updateForm({ description: event.target.value })}
            />
          </div>

          <ColorSwatchPicker
            id="task-editor-color"
            value={color}
            onChange={(nextColor) => {
              setColor(nextColor)
              updateForm({ color: nextColor })
            }}
          />

          <fieldset className="task-editor__assignees">
            <legend className="auth-form__field-label">Assignees</legend>
            {profiles.length === 0 ? (
              <p className="task-editor__assignees-empty">No profiles in this household yet.</p>
            ) : (
              <ul className="task-editor__assignee-list">
                {profiles.map((profile) => {
                  const checked = form.assigneeIds.includes(profile.id)
                  return (
                    <li key={profile.id}>
                      <label className="task-editor__assignee">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(event) => toggleAssignee(profile.id, event.target.checked)}
                        />
                        <span
                          className="task-editor__assignee-dot"
                          style={{ backgroundColor: profile.color ?? 'var(--profile-fallback)' }}
                          aria-hidden="true"
                        />
                        <span>{profile.name}</span>
                      </label>
                    </li>
                  )
                })}
              </ul>
            )}
          </fieldset>

          {form.kind === 'chore' ? (
            <>
              <div className="task-editor__row">
                <div className="auth-form__field">
                  <label htmlFor="task-editor-due-date">Due date</label>
                  <input
                    id="task-editor-due-date"
                    type="date"
                    value={form.dueDate ?? ''}
                    onChange={(event) => updateForm({ dueDate: event.target.value || null })}
                  />
                </div>

                <div className="auth-form__field">
                  <label htmlFor="task-editor-due-time">Due time</label>
                  <input
                    id="task-editor-due-time"
                    type="time"
                    value={form.dueTime}
                    onChange={(event) => updateForm({ dueTime: event.target.value })}
                  />
                </div>
              </div>

              <div className="auth-form__field">
                <label className="task-editor__checkbox-label">
                  <input
                    type="checkbox"
                    checked={form.notifyEnabled}
                    onChange={(event) => updateForm({ notifyEnabled: event.target.checked })}
                  />
                  Notify assignees before this chore
                </label>
              </div>

              {form.notifyEnabled ? (
                <div className="auth-form__field">
                  <label htmlFor="task-editor-notify-minutes">Minutes before due</label>
                  <input
                    id="task-editor-notify-minutes"
                    type="number"
                    min={0}
                    step={1}
                    value={form.notifyMinutesBefore}
                    onChange={(event) =>
                      updateForm({ notifyMinutesBefore: Number(event.target.value) })
                    }
                  />
                </div>
              ) : null}

              {form.notifyEnabled && !form.dueDate ? (
                <p className="task-editor__assignees-empty">
                  Set a due date so assignees know when to be notified.
                </p>
              ) : null}
            </>
          ) : (
            <>
              <div className="auth-form__field">
                <label htmlFor="task-editor-time-of-day">Time of day</label>
                <select
                  id="task-editor-time-of-day"
                  value={form.timeOfDay}
                  onChange={(event) =>
                    updateForm({ timeOfDay: event.target.value as TaskDraft['timeOfDay'] })
                  }
                >
                  <option value="">No preference</option>
                  <option value="morning">Morning</option>
                  <option value="afternoon">Afternoon</option>
                  <option value="evening">Evening</option>
                </select>
              </div>

              <div className="auth-form__field">
                <label className="task-editor__checkbox-label">
                  <input
                    type="checkbox"
                    checked={form.habitTracking}
                    onChange={(event) => updateForm({ habitTracking: event.target.checked })}
                  />
                  Track as a habit
                </label>
              </div>
            </>
          )}

          {error ? <p className="auth-form__error">{error}</p> : null}

          <div className="task-editor__actions">
            {mode === 'edit' ? (
              <button
                type="button"
                className="task-editor__delete"
                disabled={pending || deleting}
                onClick={() => void handleDelete()}
              >
                {deleting ? 'Deleting…' : 'Delete'}
              </button>
            ) : (
              <span />
            )}

            <div className="task-editor__actions-primary">
              <button
                type="button"
                className="task-editor__cancel"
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
