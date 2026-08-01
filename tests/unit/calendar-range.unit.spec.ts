import { describe, expect, it } from 'vitest'
import {
  eventOverlapsRange,
  isEventVisibleForProfiles,
  resolveEventColor,
  startOfWeekSunday,
} from '@/lib/calendar/range'
import { COLOR_OPTIONS } from '@/fields/color'

describe('calendar range helpers', () => {
  it('startOfWeekSunday returns Sunday for a Wednesday', () => {
    const wed = new Date(2026, 7, 5) // Aug 5 2026 is Wednesday
    const start = startOfWeekSunday(wed)
    expect(start.getDay()).toBe(0)
    expect(start.getDate()).toBe(2)
  })

  it('eventOverlapsRange includes events that start inside range', () => {
    const rangeStart = new Date(2026, 7, 1)
    const rangeEnd = new Date(2026, 7, 31, 23, 59, 59)
    expect(
      eventOverlapsRange(
        { start: '2026-08-15T10:00:00.000Z', end: '2026-08-15T11:00:00.000Z' },
        rangeStart,
        rangeEnd,
      ),
    ).toBe(true)
  })

  it('isEventVisibleForProfiles hides events when no profiles selected', () => {
    expect(isEventVisibleForProfiles({ assignees: ['a'] }, new Set())).toBe(false)
  })

  it('isEventVisibleForProfiles shows unassigned when any profile selected', () => {
    expect(isEventVisibleForProfiles({ assignees: [] }, new Set(['a']))).toBe(true)
  })

  it('isEventVisibleForProfiles shows event when an assignee is selected', () => {
    expect(isEventVisibleForProfiles({ assignees: ['a', 'b'] }, new Set(['b']))).toBe(true)
  })

  it('resolveEventColor prefers event color then assignee then default', () => {
    const profiles = new Map([['p1', { color: COLOR_OPTIONS[1] }]])
    expect(resolveEventColor({ color: COLOR_OPTIONS[2] }, profiles, ['p1'])).toBe(COLOR_OPTIONS[2])
    expect(resolveEventColor({ color: null }, profiles, ['p1'])).toBe(COLOR_OPTIONS[1])
    expect(resolveEventColor({ color: null }, profiles, [])).toBe(COLOR_OPTIONS[0])
  })
})
