'use client'

import { useEffect, useRef, useState } from 'react'

import {
  ColorSwatchPicker,
  resolveColorOption,
} from '@/components/frontend/ColorSwatchPicker'
import { COLOR_OPTIONS } from '@/fields/color'
import {
  createEventAction,
  deleteEventAction,
  updateEventAction,
} from '@/lib/calendar/actions'
import type { CalendarEventDTO } from '@/lib/calendar/types'
import type { EventWriteInput } from '@/lib/calendar/eventWrite'

/** EventDraft stores ISO 8601 strings (UTC). Inputs use local datetime-local / date formats. */
export type EventDraft = {
  title: string
  start: string
  end: string | null
  allDay: boolean
  location: string
  notes: string
  color: string
  assigneeIds: string[]
  countdownEnabled: boolean
  notifyEnabled: boolean
  notifyMinutesBefore: number
}

export type EventEditorProps = {
  mode: 'create' | 'edit'
  eventId?: string
  draft: EventDraft
  profiles: { id: string; name: string; color: string | null }[]
  onClose: () => void
  onSaved: (event: CalendarEventDTO) => void
  onDeleted?: (id: string) => void
}

type ColorValue = (typeof COLOR_OPTIONS)[number]

function pad2(value: number): string {
  return String(value).padStart(2, '0')
}

function isoToDatetimeLocal(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) {
    return ''
  }

  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}T${pad2(date.getHours())}:${pad2(date.getMinutes())}`
}

function datetimeLocalToIso(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return ''
  }

  return date.toISOString()
}

function isoToDateLocal(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) {
    return ''
  }

  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

function dateLocalStartToIso(value: string): string {
  const date = new Date(`${value}T00:00:00`)
  if (Number.isNaN(date.getTime())) {
    return ''
  }

  return date.toISOString()
}

function dateLocalEndToIso(value: string): string {
  const date = new Date(`${value}T23:59:59.999`)
  if (Number.isNaN(date.getTime())) {
    return ''
  }

  return date.toISOString()
}

function draftToWriteInput(draft: EventDraft): EventWriteInput {
  return {
    title: draft.title,
    start: draft.start,
    end: draft.end,
    allDay: draft.allDay,
    location: draft.location.trim() || null,
    notes: draft.notes.trim() || null,
    color: draft.color,
    assigneeIds: draft.assigneeIds,
    countdownEnabled: draft.countdownEnabled,
    notifyEnabled: draft.notifyEnabled,
    notifyMinutesBefore: Number.isFinite(draft.notifyMinutesBefore)
      ? Math.max(0, Math.floor(draft.notifyMinutesBefore))
      : 15,
  }
}

export function EventEditor({
  mode,
  eventId,
  draft,
  profiles,
  onClose,
  onSaved,
  onDeleted,
}: EventEditorProps) {
  const titleRef = useRef<HTMLInputElement>(null)
  const [form, setForm] = useState<EventDraft>(draft)
  const [color, setColor] = useState<ColorValue>(resolveColorOption(draft.color))
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    setForm(draft)
    setColor(resolveColorOption(draft.color))
    setError(null)
  }, [draft, mode, eventId])

  useEffect(() => {
    titleRef.current?.focus()
  }, [])

  const updateForm = (patch: Partial<EventDraft>) => {
    setForm((current) => ({ ...current, ...patch }))
  }

  const handleAllDayChange = (allDay: boolean) => {
    if (allDay) {
      updateForm({
        allDay: true,
        start: dateLocalStartToIso(isoToDateLocal(form.start) || isoToDateLocal(new Date().toISOString())),
        end: form.end ? dateLocalEndToIso(isoToDateLocal(form.end)) : null,
      })
      return
    }

    const startDate = isoToDateLocal(form.start)
    const endDate = form.end ? isoToDateLocal(form.end) : startDate
    updateForm({
      allDay: false,
      start: startDate ? datetimeLocalToIso(`${startDate}T09:00`) : form.start,
      end: endDate ? datetimeLocalToIso(`${endDate}T10:00`) : form.end,
    })
  }

  const handleStartChange = (value: string) => {
    if (form.allDay) {
      updateForm({ start: dateLocalStartToIso(value) })
      return
    }

    updateForm({ start: datetimeLocalToIso(value) })
  }

  const handleEndChange = (value: string) => {
    if (!value) {
      updateForm({ end: null })
      return
    }

    if (form.allDay) {
      updateForm({ end: dateLocalEndToIso(value) })
      return
    }

    updateForm({ end: datetimeLocalToIso(value) })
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
        ? await createEventAction(input)
        : await updateEventAction(eventId ?? '', input)

    setPending(false)

    if ('error' in result) {
      setError(result.error)
      return
    }

    onSaved(result.event)
    onClose()
  }

  const handleDelete = async () => {
    if (mode !== 'edit' || !eventId) {
      return
    }

    if (!window.confirm('Delete this event? This cannot be undone.')) {
      return
    }

    setDeleting(true)
    setError(null)

    const result = await deleteEventAction(eventId)

    setDeleting(false)

    if ('error' in result) {
      setError(result.error)
      return
    }

    onDeleted?.(eventId)
    onClose()
  }

  const startInputValue = form.allDay ? isoToDateLocal(form.start) : isoToDatetimeLocal(form.start)
  const endInputValue = form.end
    ? form.allDay
      ? isoToDateLocal(form.end)
      : isoToDatetimeLocal(form.end)
    : ''

  return (
    <div className="event-editor" role="dialog" aria-modal="true" aria-labelledby="event-editor-title">
      <button
        type="button"
        className="event-editor__backdrop"
        aria-label="Close event editor"
        onClick={onClose}
      />
      <aside className="event-editor__panel">
        <header className="event-editor__header">
          <h2 id="event-editor-title">{mode === 'create' ? 'Create event' : 'Edit event'}</h2>
          <button type="button" className="event-editor__close" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </header>

        <form
          className="event-editor__form auth-form"
          onSubmit={(event) => {
            event.preventDefault()
            void handleSave()
          }}
        >
          <div className="auth-form__field">
            <label htmlFor="event-editor-title-input">Title</label>
            <input
              ref={titleRef}
              id="event-editor-title-input"
              type="text"
              value={form.title}
              onChange={(event) => updateForm({ title: event.target.value })}
              required
            />
          </div>

          <div className="auth-form__field">
            <label className="event-editor__checkbox-label">
              <input
                type="checkbox"
                checked={form.allDay}
                onChange={(event) => handleAllDayChange(event.target.checked)}
              />
              All day
            </label>
          </div>

          <div className="event-editor__datetime-row">
            <div className="auth-form__field">
              <label htmlFor="event-editor-start">Start</label>
              <input
                id="event-editor-start"
                type={form.allDay ? 'date' : 'datetime-local'}
                value={startInputValue}
                onChange={(event) => handleStartChange(event.target.value)}
                required
              />
            </div>

            <div className="auth-form__field">
              <label htmlFor="event-editor-end">End</label>
              <input
                id="event-editor-end"
                type={form.allDay ? 'date' : 'datetime-local'}
                value={endInputValue}
                onChange={(event) => handleEndChange(event.target.value)}
              />
            </div>
          </div>

          <div className="auth-form__field">
            <label htmlFor="event-editor-location">Location</label>
            <input
              id="event-editor-location"
              type="text"
              value={form.location}
              onChange={(event) => updateForm({ location: event.target.value })}
            />
          </div>

          <div className="auth-form__field">
            <label htmlFor="event-editor-notes">Notes</label>
            <textarea
              id="event-editor-notes"
              rows={3}
              value={form.notes}
              onChange={(event) => updateForm({ notes: event.target.value })}
            />
          </div>

          <ColorSwatchPicker
            id="event-editor-color"
            value={color}
            onChange={(nextColor) => {
              setColor(nextColor)
              updateForm({ color: nextColor })
            }}
          />

          <fieldset className="event-editor__assignees">
            <legend className="auth-form__field-label">Assignees</legend>
            {profiles.length === 0 ? (
              <p className="event-editor__assignees-empty">No profiles in this household yet.</p>
            ) : (
              <ul className="event-editor__assignee-list">
                {profiles.map((profile) => {
                  const checked = form.assigneeIds.includes(profile.id)
                  return (
                    <li key={profile.id}>
                      <label className="event-editor__assignee">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(event) => toggleAssignee(profile.id, event.target.checked)}
                        />
                        <span
                          className="event-editor__assignee-dot"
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

          <div className="auth-form__field">
            <label className="event-editor__checkbox-label">
              <input
                type="checkbox"
                checked={form.countdownEnabled}
                onChange={(event) => updateForm({ countdownEnabled: event.target.checked })}
              />
              Show countdown
            </label>
          </div>

          <div className="auth-form__field">
            <label className="event-editor__checkbox-label">
              <input
                type="checkbox"
                checked={form.notifyEnabled}
                onChange={(event) => updateForm({ notifyEnabled: event.target.checked })}
              />
              Notify assignees before this event
            </label>
          </div>

          {form.notifyEnabled ? (
            <div className="auth-form__field">
              <label htmlFor="event-editor-notify-minutes">Minutes before start</label>
              <input
                id="event-editor-notify-minutes"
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

          {error ? <p className="auth-form__error">{error}</p> : null}

          <div className="event-editor__actions">
            {mode === 'edit' ? (
              <button
                type="button"
                className="event-editor__delete"
                disabled={pending || deleting}
                onClick={() => void handleDelete()}
              >
                {deleting ? 'Deleting…' : 'Delete'}
              </button>
            ) : (
              <span />
            )}

            <div className="event-editor__actions-primary">
              <button
                type="button"
                className="event-editor__cancel"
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
