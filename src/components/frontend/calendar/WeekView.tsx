'use client'

import { EventChip } from '@/components/frontend/calendar/EventChip'
import type { ViewCommon } from '@/components/frontend/calendar/DayView'
import { eventOverlapsRange, resolveEventColor, startOfWeekSunday } from '@/lib/calendar/range'
import { eventTimeRangeLabel, layoutTimedEventsForDay } from '@/lib/calendar/timedLayout'
import type { CalendarEventDTO } from '@/lib/calendar/types'

type WeekViewProps = ViewCommon & {
  onDayClick: (day: Date) => void
}

const MOBILE_DOT_LIMIT = 3
const HOUR_INDEXES = Array.from({ length: 24 }, (_, index) => index)
const dayNameFormatter = new Intl.DateTimeFormat(undefined, { weekday: 'short' })
const dayNumberFormatter = new Intl.DateTimeFormat(undefined, { day: 'numeric' })
const dayLabelFormatter = new Intl.DateTimeFormat(undefined, {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
})
const hourLabelFormatter = new Intl.DateTimeFormat(undefined, {
  hour: 'numeric',
  minute: '2-digit',
})

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

function slotStartFor(day: Date, hour: number): Date {
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, 0, 0, 0)
}

function hourLabelFor(day: Date, hour: number): string {
  return hourLabelFormatter.format(slotStartFor(day, hour))
}

function eventTimeLabel(event: CalendarEventDTO): string {
  return eventTimeRangeLabel(event.start, event.end)
}

export function WeekView({
  focusDate,
  events,
  profiles,
  onSlotClick,
  onEventClick,
  onDayClick,
}: WeekViewProps) {
  const weekStart = startOfWeekSunday(focusDate)
  const days = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(weekStart)
    day.setDate(weekStart.getDate() + index)
    return startOfDay(day)
  })

  const profilesById = new Map(profiles.map((profile) => [profile.id, profile]))

  const allDayEventsByDay = new Map<number, CalendarEventDTO[]>()
  const timedEventsByDay = new Map<number, CalendarEventDTO[]>()
  const eventsByDay = new Map<number, CalendarEventDTO[]>()

  for (const event of events) {
    for (let dayIndex = 0; dayIndex < days.length; dayIndex += 1) {
      const dayStart = days[dayIndex]
      const dayEnd = new Date(dayStart)
      dayEnd.setDate(dayEnd.getDate() + 1)
      dayEnd.setMilliseconds(dayEnd.getMilliseconds() - 1)

      if (!eventOverlapsRange(event, dayStart, dayEnd)) {
        continue
      }

      const dayList = eventsByDay.get(dayIndex)
      if (dayList) {
        dayList.push(event)
      } else {
        eventsByDay.set(dayIndex, [event])
      }

      if (event.allDay) {
        const list = allDayEventsByDay.get(dayIndex)
        if (list) {
          list.push(event)
        } else {
          allDayEventsByDay.set(dayIndex, [event])
        }
        continue
      }

      const timedList = timedEventsByDay.get(dayIndex)
      if (timedList) {
        timedList.push(event)
      } else {
        timedEventsByDay.set(dayIndex, [event])
      }
    }
  }

  return (
    <section className="calendar-week" aria-label="Week view">
      <div className="calendar-week__mobile">
        {days.map((day, dayIndex) => {
          const dayEvents = eventsByDay.get(dayIndex) ?? []
          const mobileDots = dayEvents.slice(0, MOBILE_DOT_LIMIT)
          const mobileOverflow = Math.max(dayEvents.length - mobileDots.length, 0)

          return (
            <button
              key={day.toISOString()}
              type="button"
              className="calendar-week__mobile-day"
              aria-label={`${dayLabelFormatter.format(day)}${
                dayEvents.length > 0
                  ? `, ${dayEvents.length} event${dayEvents.length === 1 ? '' : 's'}`
                  : ''
              }`}
              onClick={() => onDayClick(day)}
            >
              <span className="calendar-week__mobile-day-name">{dayNameFormatter.format(day)}</span>
              <strong className="calendar-week__mobile-day-number">
                {dayNumberFormatter.format(day)}
              </strong>
              {mobileDots.length > 0 ? (
                <span className="calendar-week__dots" aria-hidden="true">
                  {mobileDots.map((event) => (
                    <span
                      key={event.id}
                      className="calendar-week__dot"
                      style={{
                        background: resolveEventColor(event, profilesById, event.assignees),
                      }}
                    />
                  ))}
                  {mobileOverflow > 0 ? (
                    <span className="calendar-week__dot-more">+{mobileOverflow}</span>
                  ) : null}
                </span>
              ) : null}
            </button>
          )
        })}
      </div>

      <div className="calendar-week__desktop">
        <div className="calendar-week__header-row">
          <div className="calendar-week__header-corner" />
          {days.map((day) => {
            const slotStart = slotStartFor(day, 9)
            const slotEnd = slotStartFor(day, 10)
            return (
              <button
                key={day.toISOString()}
                type="button"
                className="calendar-week__day-header"
                onClick={() =>
                  onSlotClick({
                    start: slotStart.toISOString(),
                    end: slotEnd.toISOString(),
                    allDay: false,
                  })
                }
              >
                <span>{dayNameFormatter.format(day)}</span>
                <strong>{dayNumberFormatter.format(day)}</strong>
              </button>
            )
          })}
        </div>

        <div className="calendar-week__all-day-row">
          <div className="calendar-week__all-day-label">All day</div>
          {days.map((day, dayIndex) => {
            const dayStart = startOfDay(day)
            const dayEvents = allDayEventsByDay.get(dayIndex) ?? []

            return (
              <div key={day.toISOString()} className="calendar-week__all-day-cell">
                {dayEvents.length > 0 ? (
                  dayEvents.map((event) => (
                    <EventChip
                      key={event.id}
                      title={event.title}
                      color={resolveEventColor(event, profilesById, event.assignees)}
                      countdown={event.countdownEnabled}
                      start={event.start}
                      end={event.end}
                      onClick={() => onEventClick(event.id)}
                    />
                  ))
                ) : (
                  <button
                    type="button"
                    className="calendar-week__all-day-empty"
                    onClick={() =>
                      onSlotClick({ start: dayStart.toISOString(), end: null, allDay: true })
                    }
                  >
                    Add
                  </button>
                )}
              </div>
            )
          })}
        </div>

        <div className="calendar-week__hours">
          <div className="calendar-week__hours-inner">
            <div className="calendar-week__hour-labels">
              {HOUR_INDEXES.map((hour) => (
                <div key={hour} className="calendar-week__hour-label">
                  {hourLabelFor(days[0], hour)}
                </div>
              ))}
            </div>

            {days.map((day, dayIndex) => {
              const dayTimedEvents = timedEventsByDay.get(dayIndex) ?? []
              const laidOutEvents = layoutTimedEventsForDay(dayTimedEvents, day)

              return (
                <div key={day.toISOString()} className="calendar-week__day-column">
                  {HOUR_INDEXES.map((hour) => {
                    const slotStart = slotStartFor(day, hour)
                    const slotEnd = new Date(slotStart)
                    slotEnd.setHours(slotEnd.getHours() + 1)

                    return (
                      <div
                        key={hour}
                        className="calendar-week__hour-cell"
                        role="button"
                        tabIndex={0}
                        onClick={() =>
                          onSlotClick({
                            start: slotStart.toISOString(),
                            end: slotEnd.toISOString(),
                            allDay: false,
                          })
                        }
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault()
                            onSlotClick({
                              start: slotStart.toISOString(),
                              end: slotEnd.toISOString(),
                              allDay: false,
                            })
                          }
                        }}
                      />
                    )
                  })}

                  <div
                    className="calendar-week__timed-layer"
                    aria-hidden={laidOutEvents.length === 0}
                  >
                    {laidOutEvents.map(({ event, topPct, heightPct, column, columnCount }) => (
                      <div
                        key={`${dayIndex}-${event.id}`}
                        className="calendar-week__timed-event"
                        style={{
                          top: `${topPct}%`,
                          height: `${heightPct}%`,
                          left: `${(column / columnCount) * 100}%`,
                          width: `${(1 / columnCount) * 100}%`,
                        }}
                        onClick={(clickEvent) => {
                          clickEvent.stopPropagation()
                        }}
                        onKeyDown={(keyboardEvent) => {
                          keyboardEvent.stopPropagation()
                        }}
                      >
                        <EventChip
                          title={event.title}
                          timeLabel={eventTimeLabel(event)}
                          color={resolveEventColor(event, profilesById, event.assignees)}
                          countdown={event.countdownEnabled}
                          start={event.start}
                          end={event.end}
                          onClick={() => onEventClick(event.id)}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}
