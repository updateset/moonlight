import type { Field } from 'payload'

export const recurrenceFields = (): Field => ({
  name: 'recurrence',
  type: 'group',
  fields: [
    {
      name: 'frequency',
      type: 'select',
      options: [
        { label: 'None', value: 'none' },
        { label: 'Daily', value: 'daily' },
        { label: 'Weekly', value: 'weekly' },
        { label: 'Monthly', value: 'monthly' },
      ],
      defaultValue: 'none',
    },
    { name: 'interval', type: 'number', defaultValue: 1, min: 1 },
    { name: 'endDate', type: 'date' },
  ],
})
