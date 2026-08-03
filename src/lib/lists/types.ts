export type ListType = 'grocery' | 'todo' | 'custom'

export type ListDTO = {
  id: string
  name: string
  type: ListType
  color: string | null
}

export type ListItemDTO = {
  id: string
  listId: string
  text: string
  checked: boolean
}
