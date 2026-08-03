'use client'

import { EventChip } from '@/components/frontend/calendar/EventChip'
import type { ViewCommon } from '@/components/frontend/calendar/DayView'
import { eventOverlapsRange, resolveEventColor, startOfWeekSunday } from '@/lib/calendar/range'

type MonthViewProps = ViewCommon & {
  onDayClick: (day: Date) => void
}

const monthTitleFormatter = new Intl.DateTimeFormat(undefined, { month: 'short' })
const dayNameFormatter = new Intl.DateTimeFormat(undefined, { weekday: 'short' })
const dayLabelFormatter = new Intl.DateTimeFormat(undefined, {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
})
const timeLabelFormatter = new Intl.DateTimeFormat(undefined, {
  hour: 'numeric',
  minute: '2-digit',
})

const MOBILE_DOT_LIMIT = 3

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

function dayNumber(date: Date): number {
  return date.getDate()
}

function eventTimeLabel(start: string): string {
  return timeLabelFormatter.format(new Date(start))
}

export function MonthView({
  focusDate,
  events,
  profiles,
  onSlotClick,
  onEventClick,
  onDayClick,
}: MonthViewProps) {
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
          const mobileDots = dayEvents.slice(0, MOBILE_DOT_LIMIT)
          const mobileOverflow = Math.max(dayEvents.length - mobileDots.length, 0)

          return (
            <div
              key={day.toISOString()}
              className={`calendar-month__cell${inCurrentMonth ? '' : ' calendar-month__cell--outside'}`}
            >
              <button
                type="button"
                className="calendar-month__day-button"
                aria-label={`${dayLabelFormatter.format(day)}${
                  dayEvents.length > 0
                    ? `, ${dayEvents.length} event${dayEvents.length === 1 ? '' : 's'}`
                    : ''
                }`}
                onClick={() => onDayClick(dayStart)}
              >
                <span className="calendar-month__cell-header">
                  {dayNumber(day) === 1 ? (
                    <>
                      {monthTitleFormatter.format(day)} {dayNumber(day)}
                    </>
                  ) : (
                    dayNumber(day)
                  )}
                </span>
                {mobileDots.length > 0 ? (
                  <span className="calendar-month__dots" aria-hidden="true">
                    {mobileDots.map((event) => (
                      <span
                        key={event.id}
                        className="calendar-month__dot"
                        style={{
                          background: resolveEventColor(event, profilesById, event.assignees),
                        }}
                      />
                    ))}
                    {mobileOverflow > 0 ? (
                      <span className="calendar-month__dot-more">+{mobileOverflow}</span>
                    ) : null}
                  </span>
                ) : null}
              </button>

              <div className="calendar-month__desktop">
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
                      start={event.start}
                      end={event.end}
                      onClick={() => onEventClick(event.id)}
                    />
                  ))}

                  {overflowCount > 0 ? (
                    <p className="calendar-month__more">+{overflowCount} more</p>
                  ) : null}

                  {dayEvents.length === 0 ? (
                    <button
                      type="button"
                      className="calendar-month__empty-day"
                      onClick={() =>
                        onSlotClick({ start: dayStart.toISOString(), end: null, allDay: true })
                      }
                    >
                      Add event
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
