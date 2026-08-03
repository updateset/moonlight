import { describe, expect, it } from 'vitest'
import { formatCountdownLabel } from '@/lib/calendar/formatCountdownLabel'

const now = new Date('2026-08-01T12:00:00.000Z')

describe('formatCountdownLabel', () => {
  it('returns null for invalid start', () => {
    expect(formatCountdownLabel('not-a-date', null, now)).toBeNull()
  })

  it('returns days left when remaining is at least 24 hours', () => {
    expect(formatCountdownLabel('2026-08-04T12:00:00.000Z', null, now)).toBe('3 days left')
    expect(formatCountdownLabel('2026-08-02T12:00:00.000Z', null, now)).toBe('1 day left')
  })

  it('returns hours left when remaining is under 24 hours', () => {
    expect(formatCountdownLabel('2026-08-01T17:00:00.000Z', null, now)).toBe('5 hours left')
    expect(formatCountdownLabel('2026-08-01T13:00:00.000Z', null, now)).toBe('1 hour left')
  })

  it('returns minutes left when remaining is under 1 hour', () => {
    expect(formatCountdownLabel('2026-08-01T12:45:00.000Z', null, now)).toBe('45 minutes left')
    expect(formatCountdownLabel('2026-08-01T12:00:30.000Z', null, now)).toBe('1 minute left')
  })

  it('returns Started after start and before end', () => {
    expect(
      formatCountdownLabel('2026-08-01T11:00:00.000Z', '2026-08-01T14:00:00.000Z', now),
    ).toBe('Started')
  })

  it('returns Ended after end when end is set', () => {
    expect(
      formatCountdownLabel('2026-08-01T09:00:00.000Z', '2026-08-01T11:00:00.000Z', now),
    ).toBe('Ended')
  })

  it('stays on Started when end is missing', () => {
    expect(formatCountdownLabel('2026-08-01T11:00:00.000Z', null, now)).toBe('Started')
  })
})
