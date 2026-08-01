'use client'

import { EventChip } from '@/components/frontend/calendar/EventChip'
import type { ViewCommon } from '@/components/frontend/calendar/DayView'
import { eventOverlapsRange, resolveEventColor, startOfWeekSunday } from '@/lib/calendar/range'
import type { CalendarEventDTO } from '@/lib/calendar/types'

type WeekViewProps = ViewCommon

const HOUR_INDEXES = Array.from({ length: 24 }, (_, index) => index)
const dayNameFormatter = new Intl.DateTimeFormat(undefined, { weekday: 'short' })
const dayNumberFormatter = new Intl.DateTimeFormat(undefined, { day: 'numeric' })
const hourLabelFormatter = new Intl.DateTimeFormat(undefined, {
  hour: 'numeric',
  minute: '2-digit',
})
const timeLabelFormatter = new Intl.DateTimeFormat(undefined, {
  hour: 'numeric',
  minute: '2-digit',
})

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

function sameLocalDate(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

function slotStartFor(day: Date, hour: number): Date {
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, 0, 0, 0)
}

function hourLabelFor(day: Date, hour: number): string {
  return hourLabelFormatter.format(slotStartFor(day, hour))
}

function eventTimeLabel(event: CalendarEventDTO): string {
  return timeLabelFormatter.format(new Date(event.start))
}

export function WeekView({ focusDate, events, profiles, onSlotClick, onEventClick }: WeekViewProps) {
  const weekStart = startOfWeekSunday(focusDate)
  const days = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(weekStart)
    day.setDate(weekStart.getDate() + index)
    return startOfDay(day)
  })

  const profilesById = new Map(profiles.map((profile) => [profile.id, profile]))

  const allDayEventsByDay = new Map<number, CalendarEventDTO[]>()
  const timedEventsByDayAndHour = new Map<string, CalendarEventDTO[]>()

  for (const event of events) {
    const eventStart = new Date(event.start)

    for (let dayIndex = 0; dayIndex < days.length; dayIndex += 1) {
      const dayStart = days[dayIndex]
      const dayEnd = new Date(dayStart)
      dayEnd.setDate(dayEnd.getDate() + 1)
      dayEnd.setMilliseconds(dayEnd.getMilliseconds() - 1)

      if (!eventOverlapsRange(event, dayStart, dayEnd)) {
        continue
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

      if (!sameLocalDate(eventStart, dayStart)) {
        continue
      }

      const key = `${dayIndex}:${eventStart.getHours()}`
      const list = timedEventsByDayAndHour.get(key)
      if (list) {
        list.push(event)
      } else {
        timedEventsByDayAndHour.set(key, [event])
      }
    }
  }

  return (
    <section className="calendar-week" aria-label="Week view">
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
                onSlotClick({ start: slotStart.toISOString(), end: slotEnd.toISOString(), allDay: false })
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
                    onClick={() => onEventClick(event.id)}
                  />
                ))
              ) : (
                <button
                  type="button"
                  className="calendar-week__all-day-empty"
                  onClick={() => onSlotClick({ start: dayStart.toISOString(), end: null, allDay: true })}
                >
                  Add
                </button>
              )}
            </div>
          )
        })}
      </div>

      <div className="calendar-week__hours">
        {HOUR_INDEXES.map((hour) => (
          <div key={hour} className="calendar-week__hour-row">
            <div className="calendar-week__hour-label">{hourLabelFor(days[0], hour)}</div>
            {days.map((day, dayIndex) => {
              const slotStart = slotStartFor(day, hour)
              const slotEnd = new Date(slotStart)
              slotEnd.setHours(slotEnd.getHours() + 1)
              const slotEvents = timedEventsByDayAndHour.get(`${dayIndex}:${hour}`) ?? []

              return (
                <div
                  key={day.toISOString()}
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
                >
                  {slotEvents.map((event) => (
                    <div
                      key={event.id}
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
                        onClick={() => onEventClick(event.id)}
                      />
                    </div>
                  ))}
                </div>
              )
            })}
          </div>
        ))}
      </div>
    </section>
  )
}
