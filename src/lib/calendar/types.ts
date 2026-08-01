export type CalendarProfileDTO = {
  id: string
  name: string
  color: string | null
  emoji: string | null
  starBalance: number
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
}
