import type { TextField } from 'payload'

export const COLOR_OPTIONS = [
  '#7aa5d8',
  '#f59e0b',
  '#34d399',
  '#f472b6',
  '#a78bfa',
  '#fb7185',
] as const

export const colorField = (overrides?: Partial<TextField>): TextField => ({
  name: 'color',
  type: 'text',
  ...overrides,
})
