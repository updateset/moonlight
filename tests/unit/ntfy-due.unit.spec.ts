import { describe, expect, it } from 'vitest'

import {
  choreDueMs,
  computeNotifyAt,
  isWithinNotifyWindow,
  NOTIFY_LOOKBACK_MS,
} from '@/lib/ntfy/dueNotify'

describe('computeNotifyAt', () => {
  it('subtracts minutes before due', () => {
    const dueMs = 1_000_000
    expect(computeNotifyAt(dueMs, 15)).toBe(dueMs - 15 * 60_000)
    expect(computeNotifyAt(dueMs, 0)).toBe(dueMs)
  })
})

describe('choreDueMs', () => {
  it('returns local start of day when dueTime is missing', () => {
    const dueMs = choreDueMs('2026-08-02')
    expect(dueMs).toBe(new Date(2026, 7, 2, 0, 0, 0, 0).getTime())
  })

  it('parses date keys with dueTime', () => {
    const dueMs = choreDueMs('2026-08-02', '17:00')
    expect(dueMs).toBe(new Date(2026, 7, 2, 17, 0, 0, 0).getTime())
  })

  it('parses ISO due dates', () => {
    const dueMs = choreDueMs('2026-08-02T12:00:00.000Z', '09:30')
    expect(dueMs).toBe(new Date(2026, 7, 2, 9, 30, 0, 0).getTime())
  })

  it('returns null for invalid date or time', () => {
    expect(choreDueMs('')).toBeNull()
    expect(choreDueMs('not-a-date')).toBeNull()
    expect(choreDueMs('2026-08-02', '25:00')).toBeNull()
    expect(choreDueMs('2026-08-02', 'bad')).toBeNull()
  })
})

describe('isWithinNotifyWindow', () => {
  const nowMs = 1_000_000

  it('returns true when notifyAt is in the lookback window', () => {
    expect(isWithinNotifyWindow(nowMs - 5 * 60_000, nowMs)).toBe(true)
    expect(isWithinNotifyWindow(nowMs, nowMs)).toBe(true)
  })

  it('returns false when notifyAt is too old or in the future', () => {
    expect(isWithinNotifyWindow(nowMs - NOTIFY_LOOKBACK_MS - 1, nowMs)).toBe(false)
    expect(isWithinNotifyWindow(nowMs + 1, nowMs)).toBe(false)
  })

  it('respects custom lookback', () => {
    expect(isWithinNotifyWindow(nowMs - 3 * 60_000, nowMs, 2 * 60_000)).toBe(false)
    expect(isWithinNotifyWindow(nowMs - 90_000, nowMs, 2 * 60_000)).toBe(true)
  })
})
