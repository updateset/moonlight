'use client'

import { EventChip } from '@/components/frontend/calendar/EventChip'
import type { ViewCommon } from '@/components/frontend/calendar/DayView'
import { eventOverlapsRange, resolveEventColor, startOfWeekSunday } from '@/lib/calendar/range'

type MonthViewProps = ViewCommon

const monthTitleFormatter = new Intl.DateTimeFormat(undefined, { month: 'short' })
const dayNameFormatter = new Intl.DateTimeFormat(undefined, { weekday: 'short' })
const timeLabelFormatter = new Intl.DateTimeFormat(undefined, {
  hour: 'numeric',
  minute: '2-digit',
})

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

function dayNumber(date: Date): number {
  return date.getDate()
}

function eventTimeLabel(start: string): string {
  return timeLabelFormatter.format(new Date(start))
}

export function MonthView({ focusDate, events, profiles, onSlotClick, onEventClick }: MonthViewProps) {
  const monthStart = new Date(focusDate.getFullYear(), focusDate.getMonth(), 1)
  const gridStart = startOfWeekSunday(monthStart)
  const monthIndex = focusDate.getMonth()
  const profilesById = new Map(profiles.map((profile) => [profile.id, profile]))

  const days = Array.from({ length: 42 }, (_, index) => {
    const day = new Date(gridStart)
    day.setDate(gridStart.getDate() + index)
    return startOfDay(day)
  })

  return (
    <section className="calendar-month" aria-label="Month view">
      <div className="calendar-month__weekday-row">
        {Array.from({ length: 7 }, (_, index) => {
          const day = new Date(2026, 0, 4 + index)
          return (
            <div key={index} className="calendar-month__weekday">
              {dayNameFormatter.format(day)}
            </div>
          )
        })}
      </div>

      <div className="calendar-month__grid">
        {days.map((day) => {
          const dayStart = startOfDay(day)
          const dayEnd = new Date(dayStart)
          dayEnd.setDate(dayEnd.getDate() + 1)
          dayEnd.setMilliseconds(dayEnd.getMilliseconds() - 1)

          const dayEvents = events
            .filter((event) => eventOverlapsRange(event, dayStart, dayEnd))
            .sort((left, right) => new Date(left.start).getTime() - new Date(right.start).getTime())

          const visibleEvents = dayEvents.slice(0, 3)
          const overflowCount = Math.max(dayEvents.length - visibleEvents.length, 0)
          const inCurrentMonth = day.getMonth() === monthIndex

          return (
            <div
              key={day.toISOString()}
              className={`calendar-month__cell${inCurrentMonth ? '' : ' calendar-month__cell--outside'}`}
            >
              <div className="calendar-month__cell-header">
                {dayNumber(day) === 1 ? (
                  <span>
                    {monthTitleFormatter.format(day)} {dayNumber(day)}
                  </span>
                ) : (
                  <span>{dayNumber(day)}</span>
                )}
              </div>

              <div className="calendar-month__cell-body">
                {visibleEvents.map((event) => (
                  <EventChip
                    key={event.id}
                    title={event.title}
                    timeLabel={event.allDay ? undefined : eventTimeLabel(event.start)}
                    color={resolveEventColor(event, profilesById, event.assignees)}
                    countdown={event.countdownEnabled}
                    onClick={() => onEventClick(event.id)}
                  />
                ))}

                {overflowCount > 0 ? <p className="calendar-month__more">+{overflowCount} more</p> : null}

                {dayEvents.length === 0 ? (
                  <button
                    type="button"
                    className="calendar-month__empty-day"
                    onClick={() => onSlotClick({ start: dayStart.toISOString(), end: null, allDay: true })}
                  >
                    Add event
                  </button>
                ) : null}
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
