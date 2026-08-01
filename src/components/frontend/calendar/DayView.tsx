'use client'

import { EventChip } from '@/components/frontend/calendar/EventChip'
import { eventOverlapsRange, resolveEventColor } from '@/lib/calendar/range'
import type { CalendarEventDTO, CalendarProfileDTO } from '@/lib/calendar/types'

export type SlotPrefill = { start: string; end?: string | null; allDay: boolean }

export type ViewCommon = {
  focusDate: Date
  events: CalendarEventDTO[]
  profiles: CalendarProfileDTO[]
  onSlotClick: (slot: SlotPrefill) => void
  onEventClick: (eventId: string) => void
}

type DayViewProps = ViewCommon

const HOUR_INDEXES = Array.from({ length: 24 }, (_, index) => index)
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

function startOfHour(date: Date, hour: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), hour, 0, 0, 0)
}

function isSameLocalDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

function getHourLabel(dayStart: Date, hour: number): string {
  return hourLabelFormatter.format(startOfHour(dayStart, hour))
}

function getTimeLabel(event: CalendarEventDTO): string {
  return timeLabelFormatter.format(new Date(event.start))
}

export function DayView({ focusDate, events, profiles, onSlotClick, onEventClick }: DayViewProps) {
  const dayStart = startOfDay(focusDate)
  const dayEnd = new Date(dayStart)
  dayEnd.setDate(dayEnd.getDate() + 1)
  dayEnd.setMilliseconds(dayEnd.getMilliseconds() - 1)

  const profilesById = new Map(profiles.map((profile) => [profile.id, profile]))

  const dayEvents = events.filter((event) => eventOverlapsRange(event, dayStart, dayEnd))
  const allDayEvents = dayEvents.filter((event) => event.allDay)
  const timedEvents = dayEvents.filter((event) => !event.allDay)

  const eventsByHour = new Map<number, CalendarEventDTO[]>()
  for (const event of timedEvents) {
    const eventStart = new Date(event.start)
    if (!isSameLocalDay(eventStart, dayStart)) {
      continue
    }

    const hour = eventStart.getHours()
    const list = eventsByHour.get(hour)
    if (list) {
      list.push(event)
    } else {
      eventsByHour.set(hour, [event])
    }
  }

  return (
    <section className="calendar-day" aria-label="Day view">
      <div className="calendar-day__all-day">
        <div className="calendar-day__all-day-label">All day</div>
        <div className="calendar-day__all-day-events">
          {allDayEvents.length > 0 ? (
            allDayEvents.map((event) => (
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
              className="calendar-day__all-day-empty"
              onClick={() => onSlotClick({ start: dayStart.toISOString(), end: null, allDay: true })}
            >
              Add all-day event
            </button>
          )}
        </div>
      </div>

      <div className="calendar-day__hours">
        {HOUR_INDEXES.map((hour) => {
          const slotStart = startOfHour(dayStart, hour)
          const slotEnd = new Date(slotStart)
          slotEnd.setHours(slotEnd.getHours() + 1)
          const slotEvents = eventsByHour.get(hour) ?? []

          return (
            <div key={hour} className="calendar-day__row">
              <div className="calendar-day__hour-label">{getHourLabel(dayStart, hour)}</div>
              <div
                className="calendar-day__slot"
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
                <div className="calendar-day__slot-events">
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
                        timeLabel={getTimeLabel(event)}
                        color={resolveEventColor(event, profilesById, event.assignees)}
                        countdown={event.countdownEnabled}
                        onClick={() => onEventClick(event.id)}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
