'use client'

export type CreateTypePickerProps = {
  onChooseEvent: () => void
  onChooseTask: () => void
  onClose: () => void
}

export function CreateTypePicker({ onChooseEvent, onChooseTask, onClose }: CreateTypePickerProps) {
  return (
    <div
      className="create-type-picker"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-type-picker-title"
    >
      <button
        type="button"
        className="create-type-picker__backdrop"
        aria-label="Close create picker"
        onClick={onClose}
      />
      <div className="create-type-picker__panel">
        <h2 id="create-type-picker-title">Add to calendar</h2>
        <div className="create-type-picker__actions">
          <button type="button" className="create-type-picker__choice" onClick={onChooseEvent}>
            Event
          </button>
          <button type="button" className="create-type-picker__choice" onClick={onChooseTask}>
            Task
          </button>
          <button type="button" className="create-type-picker__cancel" onClick={onClose}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  )
}
