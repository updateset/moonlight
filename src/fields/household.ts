import type { RelationshipField } from 'payload'

export const householdField = (
  overrides?: Partial<RelationshipField>,
): RelationshipField => ({
  name: 'household',
  type: 'relationship',
  relationTo: 'households',
  required: true,
  index: true,
  ...overrides,
})
