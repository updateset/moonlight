import React from 'react'

export function EmptyCalendarStage() {
  return (
    <div className="empty-calendar-stage">
      <div className="empty-calendar-stage__pulse" aria-hidden="true" />
      <p className="empty-calendar-stage__eyebrow">Today looks clear</p>
      <h2>No events yet</h2>
      <p className="empty-calendar-stage__hint">
        Add your first event to start building your household rhythm.
      </p>
    </div>
  )
}
