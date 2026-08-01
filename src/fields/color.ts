import type { TextField } from 'payload'

export const colorField = (overrides?: Partial<TextField>): TextField => ({
  name: 'color',
  type: 'text',
  ...overrides,
})
