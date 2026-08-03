'use client'

import { useEffect, useMemo, useState } from 'react'

import { resolveColorOption } from '@/components/frontend/ColorSwatchPicker'
import {
  CalendarToolbar,
  type CalendarView,
} from '@/components/frontend/CalendarToolbar'
import {
  DayView,
  type SlotPrefill,
} from '@/components/frontend/calendar/DayView'
import { CreateTypePicker } from '@/components/frontend/CreateTypePicker'
import { MonthView } from '@/components/frontend/calendar/MonthView'
import { ScheduleView } from '@/components/frontend/calendar/ScheduleView'
import { WeekView } from '@/components/frontend/calendar/WeekView'
import { EventEditor, type EventDraft } from '@/components/frontend/EventEditor'
import { ProfileChip } from '@/components/frontend/ProfileChip'
import { COLOR_OPTIONS } from '@/fields/color'
import { expandWorkSchedule } from '@/lib/calendar/expandWorkSchedule'
import {
  getMonthWindow,
  isEventVisibleForProfiles,
  startOfWeekSunday,
} from '@/lib/calendar/range'
import type {
  CalendarEventDTO,
  CalendarProfileDTO,
} from '@/lib/calendar/types'

type CalendarAppProps = {
  profiles: CalendarProfileDTO[]
  initialEvents: CalendarEventDTO[]
  onRequestCreateTask?: () => void
}

type EditorState =
  | null
  | {
      mode: 'create' | 'edit'
      eventId?: string
      draft: EventDraft
    }

const halfHourMs = 30 * 60 * 1000
const hourMs = 60 * 60 * 1000

function toIso(date: Date): string {
  return date.toISOString()
}

function roundToNextHalfHour(date: Date): Date {
  const rounded = new Date(Math.ceil(date.getTime() / halfHourMs) * halfHourMs)
  rounded.setSeconds(0, 0)
  return rounded
}

function getDefaultCreateDraft(focusDate: Date): EventDraft {
  const now = new Date()
  const startDate =
    now.toDateString() === focusDate.toDateString()
      ? roundToNextHalfHour(now)
      : new Date(
          focusDate.getFullYear(),
          focusDate.getMonth(),
          focusDate.getDate(),
          9,
          0,
          0,
          0,
        )
  const endDate = new Date(startDate.getTime() + hourMs)
  const color = resolveColorOption(COLOR_OPTIONS[0])

  return {
    title: '',
    start: toIso(startDate),
    end: toIso(endDate),
    allDay: false,
    location: '',
    notes: '',
    color,
    assigneeIds: [],
    countdownEnabled: false,
    notifyEnabled: false,
    notifyMinutesBefore: 15,
  }
}

function slotToDraft(slot: SlotPrefill): EventDraft {
  const slotStart = new Date(slot.start)
  const fallbackEnd = new Date(slotStart.getTime() + hourMs)
  const color = resolveColorOption(COLOR_OPTIONS[0])

  return {
    title: '',
    start: slot.start,
    end: slot.end ?? toIso(fallbackEnd),
    allDay: slot.allDay,
    location: '',
    notes: '',
    color,
    assigneeIds: [],
    countdownEnabled: false,
    notifyEnabled: false,
    notifyMinutesBefore: 15,
  }
}

function eventToDraft(event: CalendarEventDTO): EventDraft {
  return {
    title: event.title,
    start: event.start,
    end: event.end,
    allDay: event.allDay,
    location: event.location ?? '',
    notes: event.notes ?? '',
    color: resolveColorOption(event.color ?? COLOR_OPTIONS[0]),
    assigneeIds: event.assignees,
    countdownEnabled: event.countdownEnabled,
    notifyEnabled: event.notifyEnabled,
    notifyMinutesBefore: event.notifyMinutesBefore,
  }
}

function formatPeriodLabel(view: CalendarView, focusDate: Date): string {
  switch (view) {
    case 'day':
      return new Intl.DateTimeFormat(undefined, {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
      }).format(focusDate)
    case 'week': {
      const weekStart = new Date(focusDate)
      weekStart.setDate(weekStart.getDate() - weekStart.getDay())
      const weekEnd = new Date(weekStart)
      weekEnd.setDate(weekEnd.getDate() + 6)
      const startLabel = new Intl.DateTimeFormat(undefined, {
        month: 'short',
        day: 'numeric',
      }).format(weekStart)
      const endLabel = new Intl.DateTimeFormat(undefined, {
        month: 'short',
        day: 'numeric',
      }).format(weekEnd)
      return `${startLabel} - ${endLabel}`
    }
    case 'month':
      return new Intl.DateTimeFormat(undefined, {
        month: 'long',
        year: 'numeric',
      }).format(focusDate)
    case 'schedule':
      return new Intl.DateTimeFormat(undefined, {
        month: 'long',
        year: 'numeric',
      }).format(focusDate)
    default:
      return ''
  }
}

function shiftFocusDate(current: Date, view: CalendarView, direction: -1 | 1): Date {
  const next = new Date(current)
  switch (view) {
    case 'day':
      next.setDate(next.getDate() + direction)
      return next
    case 'week':
    case 'schedule':
      next.setDate(next.getDate() + 7 * direction)
      return next
    case 'month':
      next.setMonth(next.getMonth() + direction)
      return next
    default:
      return next
  }
}

function getWorkExpandRange(view: CalendarView, focusDate: Date): { start: Date; end: Date } {
  if (view === 'day') {
    const start = new Date(focusDate.getFullYear(), focusDate.getMonth(), focusDate.getDate())
    const end = new Date(start)
    end.setHours(23, 59, 59, 999)
    return { start, end }
  }

  if (view === 'week') {
    const start = startOfWeekSunday(focusDate)
    const end = new Date(start)
    end.setDate(end.getDate() + 6)
    end.setHours(23, 59, 59, 999)
    return { start, end }
  }

  // month + schedule: cover the full 6-week month grid around focusDate
  const { rangeStart } = getMonthWindow(focusDate)
  const start = startOfWeekSunday(rangeStart)
  const end = new Date(start)
  end.setDate(end.getDate() + 41)
  end.setHours(23, 59, 59, 999)
  return { start, end }
}

export function CalendarApp({
  profiles,
  initialEvents,
  onRequestCreateTask,
}: CalendarAppProps) {
  const [view, setView] = useState<CalendarView>('month')
  const [focusDate, setFocusDate] = useState<Date>(() => new Date())
  const [selectedProfileIds, setSelectedProfileIds] = useState<Set<string>>(
    () => new Set(profiles.map((profile) => profile.id)),
  )
  const [events, setEvents] = useState<CalendarEventDTO[]>(() =>
    initialEvents.filter((event) => event.kind !== 'work'),
  )
  const [editor, setEditor] = useState<EditorState>(null)
  const [isCreateTypePickerOpen, setIsCreateTypePickerOpen] = useState(false)

  useEffect(() => {
    setEvents(initialEvents.filter((event) => event.kind !== 'work'))
  }, [initialEvents])

  const workEvents = useMemo(() => {
    const { start, end } = getWorkExpandRange(view, focusDate)
    return expandWorkSchedule(
      profiles.map((profile) => ({
        id: profile.id,
        name: profile.name,
        color: profile.color,
        workSchedule: profile.workSchedule ?? [],
      })),
      start,
      end,
    )
  }, [profiles, view, focusDate])

  const filteredEvents = useMemo(
    () =>
      [...events, ...workEvents].filter((event) =>
        isEventVisibleForProfiles(event, selectedProfileIds),
      ),
    [events, workEvents, selectedProfileIds],
  )

  const periodLabel = useMemo(
    () => formatPeriodLabel(view, focusDate),
    [view, focusDate],
  )

  const toggleProfile = (profileId: string) => {
    setSelectedProfileIds((current) => {
      const next = new Set(current)
      if (next.has(profileId)) {
        next.delete(profileId)
      } else {
        next.add(profileId)
      }
      return next
    })
  }

  const openCreate = (draft: EventDraft) => {
    setEditor({ mode: 'create', draft })
  }

  const handleCreate = () => {
    if (!onRequestCreateTask) {
      openCreate(getDefaultCreateDraft(focusDate))
      return
    }
    setIsCreateTypePickerOpen(true)
  }

  const handleSlotClick = (slot: SlotPrefill) => {
    openCreate(slotToDraft(slot))
  }

  const handleEventClick = (eventId: string) => {
    const event = events.find((candidate) => candidate.id === eventId)
    if (!event || event.kind === 'work') {
      return
    }
    setEditor({
      mode: 'edit',
      eventId: event.id,
      draft: eventToDraft(event),
    })
  }

  const handleSaved = (savedEvent: CalendarEventDTO) => {
    setEvents((current) => {
      const index = current.findIndex((event) => event.id === savedEvent.id)
      if (index === -1) {
        return [...current, savedEvent]
      }
      const next = [...current]
      next[index] = savedEvent
      return next
    })
    setEditor(null)
  }

  const handleDeleted = (deletedId: string) => {
    setEvents((current) => current.filter((event) => event.id !== deletedId))
    setEditor(null)
  }

  return (
    <div className="calendar-app">
      <div className="display-shell__profiles" aria-label="Profile filters">
        {profiles.map((profile) => (
          <ProfileChip
            key={profile.id}
            profile={profile}
            selected={selectedProfileIds.has(profile.id)}
            onToggle={() => toggleProfile(profile.id)}
          />
        ))}
      </div>

      <CalendarToolbar
        view={view}
        onViewChange={setView}
        label={periodLabel}
        onPrev={() => setFocusDate((current) => shiftFocusDate(current, view, -1))}
        onNext={() => setFocusDate((current) => shiftFocusDate(current, view, 1))}
        onToday={() => setFocusDate(new Date())}
        onCreate={handleCreate}
      />

      {filteredEvents.length === 0 ? (
        <section className="calendar-app__empty">
          <p className="calendar-app__empty-copy">
            No events match your current filters.
          </p>
          <button
            type="button"
            className="calendar-app__empty-cta"
            onClick={handleCreate}
          >
            Add event
          </button>
        </section>
      ) : null}

      {view === 'day' ? (
        <DayView
          events={filteredEvents}
          focusDate={focusDate}
          profiles={profiles}
          onSlotClick={handleSlotClick}
          onEventClick={handleEventClick}
        />
      ) : null}
      {view === 'week' ? (
        <WeekView
          events={filteredEvents}
          focusDate={focusDate}
          profiles={profiles}
          onSlotClick={handleSlotClick}
          onEventClick={handleEventClick}
          onDayClick={(day) => {
            setFocusDate(day)
            setView('day')
          }}
        />
      ) : null}
      {view === 'month' ? (
        <MonthView
          events={filteredEvents}
          focusDate={focusDate}
          profiles={profiles}
          onSlotClick={handleSlotClick}
          onEventClick={handleEventClick}
          onDayClick={(day) => {
            setFocusDate(day)
            setView('day')
          }}
        />
      ) : null}
      {view === 'schedule' ? (
        <ScheduleView
          events={filteredEvents}
          focusDate={focusDate}
          profiles={profiles}
          onSlotClick={handleSlotClick}
          onEventClick={handleEventClick}
        />
      ) : null}

      {editor ? (
        <EventEditor
          mode={editor.mode}
          eventId={editor.eventId}
          draft={editor.draft}
          profiles={profiles}
          onClose={() => setEditor(null)}
          onSaved={handleSaved}
          onDeleted={handleDeleted}
        />
      ) : null}
      {isCreateTypePickerOpen ? (
        <CreateTypePicker
          onChooseEvent={() => {
            setIsCreateTypePickerOpen(false)
            openCreate(getDefaultCreateDraft(focusDate))
          }}
          onChooseTask={() => {
            setIsCreateTypePickerOpen(false)
            onRequestCreateTask?.()
          }}
          onClose={() => setIsCreateTypePickerOpen(false)}
        />
      ) : null}
    </div>
  )
}
