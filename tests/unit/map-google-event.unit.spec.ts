import { describe, expect, it } from 'vitest'

import { mapGoogleEvent, toSyncedEventWriteData } from '@/lib/google-calendar/mapGoogleEvent'

describe('mapGoogleEvent', () => {
  it('maps timed events to ISO start/end', () => {
    const mapped = mapGoogleEvent({
      id: 'evt-1',
      summary: 'Dentist',
      description: 'Bring insurance card',
      location: 'Clinic',
      start: { dateTime: '2026-08-15T14:00:00-04:00' },
      end: { dateTime: '2026-08-15T15:00:00-04:00' },
    })

    expect(mapped).toMatchObject({
      externalId: 'evt-1',
      title: 'Dentist',
      allDay: false,
      location: 'Clinic',
      notes: 'Bring insurance card',
      cancelled: false,
    })
    expect(mapped?.start).toBe('2026-08-15T18:00:00.000Z')
    expect(mapped?.end).toBe('2026-08-15T19:00:00.000Z')
  })

  it('maps all-day events with exclusive end converted to inclusive', () => {
    const mapped = mapGoogleEvent({
      id: 'evt-all-day',
      summary: 'Vacation',
      start: { date: '2026-08-10' },
      end: { date: '2026-08-12' },
    })

    expect(mapped).toMatchObject({
      externalId: 'evt-all-day',
      title: 'Vacation',
      allDay: true,
      cancelled: false,
    })
    expect(mapped?.start).toBe('2026-08-10T00:00:00.000Z')
    expect(mapped?.end).toBe('2026-08-11T00:00:00.000Z')
  })

  it('marks cancelled events', () => {
    const mapped = mapGoogleEvent({
      id: 'evt-cancelled',
      status: 'cancelled',
      summary: 'Gone',
    })

    expect(mapped).toMatchObject({
      externalId: 'evt-cancelled',
      cancelled: true,
    })
  })

  it('returns null without id or start', () => {
    expect(mapGoogleEvent({ summary: 'Nope' })).toBeNull()
    expect(mapGoogleEvent({ id: 'x' })).toBeNull()
  })

  it('builds synced write data assigned to profile', () => {
    const mapped = mapGoogleEvent({
      id: 'evt-1',
      summary: 'Practice',
      start: { dateTime: '2026-08-15T10:00:00.000Z' },
      end: { dateTime: '2026-08-15T11:00:00.000Z' },
    })
    expect(mapped).not.toBeNull()

    const data = toSyncedEventWriteData({
      mapped: mapped!,
      householdId: 'hh-1',
      syncedCalendarId: 'sc-1',
      profileId: 'pf-1',
      color: '#7aa5d8',
    })

    expect(data).toMatchObject({
      household: 'hh-1',
      source: 'synced',
      externalId: 'evt-1',
      syncedCalendar: 'sc-1',
      assignees: ['pf-1'],
      color: '#7aa5d8',
      title: 'Practice',
    })
  })
})
