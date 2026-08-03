import { describe, expect, it } from 'vitest'
import {
  expandWorkSchedule,
  parseTimeHm,
  type WorkScheduleProfile,
} from '@/lib/calendar/expandWorkSchedule'

const monFriSchedule = [
  { day: '1', startTime: '09:00', endTime: '17:00' },
  { day: '2', startTime: '09:00', endTime: '17:00' },
  { day: '3', startTime: '09:00', endTime: '17:00' },
  { day: '4', startTime: '09:00', endTime: '17:00' },
  { day: '5', startTime: '09:00', endTime: '17:00' },
]

function profile(
  id: string,
  workSchedule?: WorkScheduleProfile['workSchedule'],
): WorkScheduleProfile {
  return {
    id,
    name: `Profile ${id}`,
    color: '#ff0000',
    workSchedule,
  }
}

describe('parseTimeHm', () => {
  it('parses HH:mm', () => {
    expect(parseTimeHm('09:00')).toEqual({ hours: 9, minutes: 0 })
    expect(parseTimeHm('9:00')).toEqual({ hours: 9, minutes: 0 })
    expect(parseTimeHm('17:30')).toEqual({ hours: 17, minutes: 30 })
  })

  it('parses HH:mm:ss and ignores seconds', () => {
    expect(parseTimeHm('09:00:00')).toEqual({ hours: 9, minutes: 0 })
    expect(parseTimeHm('17:30:45')).toEqual({ hours: 17, minutes: 30 })
  })

  it('returns null for invalid values', () => {
    expect(parseTimeHm('25:00')).toBeNull()
    expect(parseTimeHm('09:60')).toBeNull()
    expect(parseTimeHm('bad')).toBeNull()
    expect(parseTimeHm('09:00:00:00')).toBeNull()
  })
})

describe('expandWorkSchedule', () => {
  it('produces Work blocks with kind work and stable ids for weekday matches', () => {
    // Aug 3 2026 is a Monday (getDay() === 1)
    const rangeStart = new Date(2026, 7, 3, 0, 0, 0)
    const rangeEnd = new Date(2026, 7, 3, 23, 59, 59)

    const events = expandWorkSchedule([profile('p1', monFriSchedule)], rangeStart, rangeEnd)

    expect(events).toHaveLength(1)
    expect(events[0]).toMatchObject({
      id: 'work:p1:2026-08-03',
      title: 'Work',
      kind: 'work',
      allDay: false,
      assignees: ['p1'],
      color: '#ff0000',
      countdownEnabled: false,
      notifyEnabled: false,
    })
    expect(events[0].start).toBe(new Date(2026, 7, 3, 9, 0).toISOString())
    expect(events[0].end).toBe(new Date(2026, 7, 3, 17, 0).toISOString())
  })

  it('produces nothing for days without a schedule entry', () => {
    // Aug 2 2026 is a Sunday (getDay() === 0)
    const rangeStart = new Date(2026, 7, 2, 0, 0, 0)
    const rangeEnd = new Date(2026, 7, 2, 23, 59, 59)

    const events = expandWorkSchedule([profile('p1', monFriSchedule)], rangeStart, rangeEnd)

    expect(events).toEqual([])
  })

  it('only includes days inside the range', () => {
    // Mon Aug 3 through Wed Aug 5 2026
    const rangeStart = new Date(2026, 7, 3, 0, 0, 0)
    const rangeEnd = new Date(2026, 7, 5, 23, 59, 59)

    const events = expandWorkSchedule([profile('p1', monFriSchedule)], rangeStart, rangeEnd)

    expect(events).toHaveLength(3)
    expect(events.map((e) => e.id)).toEqual([
      'work:p1:2026-08-03',
      'work:p1:2026-08-04',
      'work:p1:2026-08-05',
    ])
  })

  it('excludes days outside the range at the edges', () => {
    // Range starts mid-day Monday, ends mid-day Tuesday — still full Mon + Tue blocks
    const rangeStart = new Date(2026, 7, 3, 12, 0, 0)
    const rangeEnd = new Date(2026, 7, 4, 12, 0, 0)

    const events = expandWorkSchedule([profile('p1', monFriSchedule)], rangeStart, rangeEnd)

    expect(events).toHaveLength(2)
    expect(events.map((e) => e.id)).toEqual(['work:p1:2026-08-03', 'work:p1:2026-08-04'])
  })

  it('expands multiple profiles independently', () => {
    const rangeStart = new Date(2026, 7, 3, 0, 0, 0)
    const rangeEnd = new Date(2026, 7, 3, 23, 59, 59)

    const events = expandWorkSchedule(
      [profile('p1', monFriSchedule), profile('p2', monFriSchedule)],
      rangeStart,
      rangeEnd,
    )

    expect(events).toHaveLength(2)
    expect(events.map((e) => e.id).sort()).toEqual(['work:p1:2026-08-03', 'work:p2:2026-08-03'])
  })

  it('skips invalid times and overnight end<=start entries', () => {
    const rangeStart = new Date(2026, 7, 3, 0, 0, 0)
    const rangeEnd = new Date(2026, 7, 3, 23, 59, 59)

    const badSchedule = [
      { day: '1', startTime: '25:00', endTime: '17:00' },
      { day: '1', startTime: '09:00', endTime: '09:00' },
      { day: '1', startTime: '17:00', endTime: '09:00' },
      { day: '1', startTime: 'bad', endTime: '17:00' },
    ]

    const events = expandWorkSchedule([profile('p1', badSchedule)], rangeStart, rangeEnd)

    expect(events).toEqual([])
  })

  it('uses last entry when duplicate days exist', () => {
    const rangeStart = new Date(2026, 7, 3, 0, 0, 0)
    const rangeEnd = new Date(2026, 7, 3, 23, 59, 59)

    const duplicateSchedule = [
      { day: '1', startTime: '09:00', endTime: '12:00' },
      { day: '1', startTime: '10:00', endTime: '18:00' },
    ]

    const events = expandWorkSchedule([profile('p1', duplicateSchedule)], rangeStart, rangeEnd)

    expect(events).toHaveLength(1)
    expect(events[0].start).toBe(new Date(2026, 7, 3, 10, 0).toISOString())
    expect(events[0].end).toBe(new Date(2026, 7, 3, 18, 0).toISOString())
  })

  it('returns empty for missing or empty workSchedule', () => {
    const rangeStart = new Date(2026, 7, 3, 0, 0, 0)
    const rangeEnd = new Date(2026, 7, 3, 23, 59, 59)

    expect(expandWorkSchedule([profile('p1', null)], rangeStart, rangeEnd)).toEqual([])
    expect(expandWorkSchedule([profile('p1', [])], rangeStart, rangeEnd)).toEqual([])
    expect(expandWorkSchedule([profile('p1', undefined)], rangeStart, rangeEnd)).toEqual([])
  })
})
