import type { TaskConfig } from 'payload'

import { syncAllActiveGoogleCalendars, syncGoogleCalendar } from '@/lib/google-calendar/syncCalendar'

export const syncGoogleCalendarTask = {
  slug: 'syncGoogleCalendar',
  label: 'Sync Google Calendar',
  inputSchema: [
    {
      name: 'syncedCalendarId',
      type: 'text',
    },
  ],
  outputSchema: [
    {
      name: 'synced',
      type: 'number',
    },
    {
      name: 'failed',
      type: 'number',
    },
  ],
  retries: 1,
  schedule: [
    {
      cron: '*/5 * * * *',
      queue: 'default',
    },
  ],
  handler: async ({ input, req }) => {
    const syncedCalendarId =
      typeof input?.syncedCalendarId === 'string' && input.syncedCalendarId.trim()
        ? input.syncedCalendarId.trim()
        : null

    if (syncedCalendarId) {
      await syncGoogleCalendar(req.payload, syncedCalendarId)
      return { output: { synced: 1, failed: 0 } }
    }

    const summary = await syncAllActiveGoogleCalendars(req.payload)
    return { output: summary }
  },
} as TaskConfig<'syncGoogleCalendar'>
