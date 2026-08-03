import { describe, expect, it } from 'vitest'
import { eventTimeRangeLabel, layoutTimedEventsForDay } from '@/lib/calendar/timedLayout'

function localIso(year: number, month: number, day: number, hour: number, minute = 0): string {
  return new Date(year, month, day, hour, minute).toISOString()
}

describe('layoutTimedEventsForDay', () => {
  const dayStart = new Date(2026, 7, 3)

  it('positions 09:00–11:00 with correct top and height percentages', () => {
    const [laidOut] = layoutTimedEventsForDay(
      [{ start: localIso(2026, 7, 3, 9), end: localIso(2026, 7, 3, 11) }],
      dayStart,
    )

    expect(laidOut.topPct).toBeCloseTo((9 / 24) * 100, 5)
    expect(laidOut.heightPct).toBeCloseTo((2 / 24) * 100, 5)
    expect(laidOut.column).toBe(0)
    expect(laidOut.columnCount).toBe(1)
  })

  it('uses 60-minute height when end is missing', () => {
    const [laidOut] = layoutTimedEventsForDay([{ start: localIso(2026, 7, 3, 10) }], dayStart)

    expect(laidOut.heightPct).toBeCloseTo((1 / 24) * 100, 5)
  })

  it('clamps events that start before midnight and end after midnight', () => {
    const [laidOut] = layoutTimedEventsForDay(
      [
        {
          start: localIso(2026, 7, 2, 22),
          end: localIso(2026, 7, 3, 2),
        },
      ],
      dayStart,
    )

    expect(laidOut.topPct).toBeCloseTo(0, 5)
    expect(laidOut.heightPct).toBeCloseTo((2 / 24) * 100, 5)
  })

  it('clamps events that extend past midnight into the next day', () => {
    const [laidOut] = layoutTimedEventsForDay(
      [
        {
          start: localIso(2026, 7, 3, 22),
          end: localIso(2026, 7, 4, 2),
        },
      ],
      dayStart,
    )

    expect(laidOut.topPct).toBeCloseTo((22 / 24) * 100, 5)
    expect(laidOut.heightPct).toBeCloseTo((2 / 24) * 100, 5)
  })

  it('assigns different columns to overlapping events', () => {
    const laidOut = layoutTimedEventsForDay(
      [
        { start: localIso(2026, 7, 3, 9), end: localIso(2026, 7, 3, 11) },
        { start: localIso(2026, 7, 3, 10), end: localIso(2026, 7, 3, 12) },
      ],
      dayStart,
    )

    expect(laidOut).toHaveLength(2)
    expect(laidOut[0].column).not.toBe(laidOut[1].column)
    expect(laidOut[0].columnCount).toBe(2)
    expect(laidOut[1].columnCount).toBe(2)
  })

  it('omits events fully outside the day', () => {
    const laidOut = layoutTimedEventsForDay(
      [{ start: localIso(2026, 7, 4, 9), end: localIso(2026, 7, 4, 10) }],
      dayStart,
    )

    expect(laidOut).toHaveLength(0)
  })

  it('enforces minimum 30-minute visible height for short events', () => {
    const [laidOut] = layoutTimedEventsForDay(
      [{ start: localIso(2026, 7, 3, 9), end: localIso(2026, 7, 3, 9, 15) }],
      dayStart,
    )

    expect(laidOut.heightPct).toBeCloseTo((0.5 / 24) * 100, 5)
  })
})

describe('eventTimeRangeLabel', () => {
  it('returns start-only label when end is missing', () => {
    const label = eventTimeRangeLabel(localIso(2026, 7, 3, 8))
    expect(label).toMatch(/8/)
    expect(label).not.toContain('–')
  })

  it('returns start–end label when end exists', () => {
    const label = eventTimeRangeLabel(
      localIso(2026, 7, 3, 8),
      localIso(2026, 7, 3, 17),
    )
    expect(label).toContain('–')
  })
})
