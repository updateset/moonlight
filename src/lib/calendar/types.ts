export type WorkScheduleEntryDTO = {
  day: string
  startTime: string
  endTime: string
}

export type CalendarProfileDTO = {
  id: string
  name: string
  color: string | null
  emoji: string | null
  starBalance: number
  workSchedule?: WorkScheduleEntryDTO[]
}

export type CalendarEventDTO = {
  id: string
  title: string
  start: string
  end: string | null
  allDay: boolean
  location: string | null
  color: string | null
  notes: string | null
  assignees: string[]
  countdownEnabled: boolean
  notifyEnabled: boolean
  notifyMinutesBefore: number
  kind?: 'event' | 'work' // missing means normal event
}
