import type { TaskConfig } from 'payload'

import { sendDueNotifications } from '@/lib/ntfy/dueNotify'

export const sendDueNotificationsTask = {
  slug: 'sendDueNotifications',
  label: 'Send due notifications',
  outputSchema: [
    {
      name: 'eventsNotified',
      type: 'number',
    },
    {
      name: 'tasksNotified',
      type: 'number',
    },
    {
      name: 'sends',
      type: 'number',
    },
    {
      name: 'failures',
      type: 'number',
    },
  ],
  retries: 1,
  schedule: [
    {
      cron: '* * * * *',
      queue: 'default',
    },
  ],
  handler: async ({ req }) => {
    const output = await sendDueNotifications(req.payload)
    return { output }
  },
} as TaskConfig<'sendDueNotifications'>
