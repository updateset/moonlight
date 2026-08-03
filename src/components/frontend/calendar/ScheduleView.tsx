'use client'

import { EventChip } from '@/components/frontend/calendar/EventChip'
import type { ViewCommon } from '@/components/frontend/calendar/DayView'
import { resolveEventColor } from '@/lib/calendar/range'

type ScheduleViewProps = ViewCommon

const dayFormatter = new Intl.DateTimeFormat(undefined, {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
})
const timeFormatter = new Intl.DateTimeFormat(undefined, {
  hour: 'numeric',
  minute: '2-digit',
})

function eventDateLabel(start: string): string {
  return dayFormatter.format(new Date(start))
}

function eventTimeLabel(start: string, allDay: boolean): string {
  if (allDay) {
    return 'All day'
  }

  return timeFormatter.format(new Date(start))
}

export function ScheduleView({ events, profiles, onEventClick }: ScheduleViewProps) {
  const profilesById = new Map(profiles.map((profile) => [profile.id, profile]))

  const sortedEvents = [...events].sort(
    (left, right) => new Date(left.start).getTime() - new Date(right.start).getTime(),
  )

  if (sortedEvents.length === 0) {
    return (
      <section className="calendar-schedule" aria-label="Schedule view">
        <p className="calendar-schedule__empty">No events in this range.</p>
      </section>
    )
  }

  return (
    <section className="calendar-schedule" aria-label="Schedule view">
      <ul className="calendar-schedule__list">
        {sortedEvents.map((event) => (
          <li key={event.id} className="calendar-schedule__row">
            <button
              type="button"
              className="calendar-schedule__row-button"
              onClick={() => onEventClick(event.id)}
            >
              <div className="calendar-schedule__meta">
                <span>{eventDateLabel(event.start)}</span>
                <span>{eventTimeLabel(event.start, event.allDay)}</span>
              </div>
              <EventChip
                title={event.title}
                timeLabel={event.allDay ? undefined : eventTimeLabel(event.start, false)}
                color={resolveEventColor(event, profilesById, event.assignees)}
                countdown={event.countdownEnabled}
                start={event.start}
                end={event.end}
              />
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
