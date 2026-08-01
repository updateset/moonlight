'use client'

import React from 'react'

export type CalendarView = 'day' | 'week' | 'month' | 'schedule'

const VIEW_OPTIONS: { value: CalendarView; label: string }[] = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'schedule', label: 'Schedule' },
]

type CalendarToolbarProps = {
  view: CalendarView
  onViewChange: (view: CalendarView) => void
  label: string
  onPrev: () => void
  onNext: () => void
  onToday: () => void
  onCreate: () => void
}

export function CalendarToolbar({
  view,
  onViewChange,
  label,
  onPrev,
  onNext,
  onToday,
  onCreate,
}: CalendarToolbarProps) {
  return (
    <div className="calendar-toolbar">
      <div className="calendar-toolbar__views" role="tablist" aria-label="Calendar view">
        {VIEW_OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={view === option.value}
            className={[
              'calendar-toolbar__view-tab',
              view === option.value ? 'calendar-toolbar__view-tab--active' : '',
            ]
              .filter(Boolean)
              .join(' ')}
            onClick={() => onViewChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>

      <div className="calendar-toolbar__period">
        <div className="calendar-toolbar__nav">
          <button type="button" className="calendar-toolbar__nav-btn" onClick={onPrev} aria-label="Previous period">
            ‹
          </button>
          <button type="button" className="calendar-toolbar__nav-btn" onClick={onNext} aria-label="Next period">
            ›
          </button>
          <button type="button" className="calendar-toolbar__today-btn" onClick={onToday}>
            Today
          </button>
        </div>
        <p className="calendar-toolbar__label">{label}</p>
      </div>

      <button
        type="button"
        className="calendar-toolbar__create"
        onClick={onCreate}
        aria-label="Create event"
      >
        +
      </button>
    </div>
  )
}
