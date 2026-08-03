'use client'

import { useEffect, useMemo, useState } from 'react'

import { ListEditor, type ListDraft } from '@/components/frontend/ListEditor'
import { ListChecklist } from '@/components/frontend/lists/ListChecklist'
import { ListsRail } from '@/components/frontend/lists/ListsRail'
import { COLOR_OPTIONS } from '@/fields/color'
import {
  clearCheckedListItemsAction,
  createListAction,
  createListItemAction,
  deleteListAction,
  deleteListItemAction,
  ensureDefaultGroceryListAction,
  updateListAction,
  updateListItemAction,
} from '@/lib/lists/actions'
import type { ListWriteInput } from '@/lib/lists/listWrite'
import type { ListDTO, ListItemDTO } from '@/lib/lists/types'

export type ListsAppProps = {
  initialLists: ListDTO[]
  initialItems: ListItemDTO[]
}

type EditorState = null | {
  mode: 'create' | 'edit'
  listId?: string
  draft: ListDraft
}

function getCreateDraft(): ListDraft {
  return {
    name: '',
    type: 'custom',
    color: COLOR_OPTIONS[0],
  }
}

function listToDraft(list: ListDTO): ListDraft {
  return {
    name: list.name,
    type: list.type,
    color: list.color ?? COLOR_OPTIONS[0],
  }
}

function preferredListId(lists: ListDTO[]): string | null {
  return lists.find((list) => list.type === 'grocery')?.id ?? lists[0]?.id ?? null
}

export function ListsApp({ initialLists, initialItems }: ListsAppProps) {
  const [lists, setLists] = useState<ListDTO[]>(initialLists)
  const [items, setItems] = useState<ListItemDTO[]>(initialItems)
  const [selectedListId, setSelectedListId] = useState<string | null>(() =>
    preferredListId(initialLists),
  )
  const [editor, setEditor] = useState<EditorState>(null)
  const [error, setError] = useState<string | null>(null)
  const [itemsPending, setItemsPending] = useState(false)

  const selectedList = useMemo(
    () => lists.find((list) => list.id === selectedListId) ?? null,
    [lists, selectedListId],
  )

  const selectedItems = useMemo(
    () => items.filter((item) => item.listId === selectedListId),
    [items, selectedListId],
  )

  useEffect(() => {
    const ensureGroceryList = async () => {
      const result = await ensureDefaultGroceryListAction()
      if ('error' in result) {
        setError(result.error)
        return
      }

      let updatedLists: ListDTO[] = initialLists
      setLists((current) => {
        if (current.some((list) => list.id === result.list.id)) {
          updatedLists = current
          return current
        }
        updatedLists = [...current, result.list].sort((left, right) =>
          left.name.localeCompare(right.name),
        )
        return updatedLists
      })

      setSelectedListId((selected) => {
        if (selected && updatedLists.some((list) => list.id === selected)) {
          return selected
        }
        return preferredListId(updatedLists)
      })
    }

    void ensureGroceryList()
  }, [])

  const openCreate = () => {
    setError(null)
    setEditor({ mode: 'create', draft: getCreateDraft() })
  }

  const openEdit = (list: ListDTO) => {
    setError(null)
    setEditor({ mode: 'edit', listId: list.id, draft: listToDraft(list) })
  }

  const handleSaveList = async (input: ListWriteInput) => {
    if (!editor) {
      return
    }

    setError(null)
    const result =
      editor.mode === 'create'
        ? await createListAction(input)
        : await updateListAction(editor.listId!, input)

    if ('error' in result) {
      setError(result.error)
      return
    }

    setLists((current) => {
      const existingIndex = current.findIndex((list) => list.id === result.list.id)
      if (existingIndex === -1) {
        return [...current, result.list].sort((left, right) => left.name.localeCompare(right.name))
      }
      const next = [...current]
      next[existingIndex] = result.list
      return next.sort((left, right) => left.name.localeCompare(right.name))
    })
    setSelectedListId(result.list.id)
    setEditor(null)
  }

  const handleDeleteList = async () => {
    if (!editor?.listId) {
      return
    }

    setError(null)
    const result = await deleteListAction(editor.listId)
    if ('error' in result) {
      setError(result.error)
      return
    }

    const remainingLists = lists.filter((list) => list.id !== editor.listId)
    setLists(remainingLists)
    setItems((current) => current.filter((item) => item.listId !== editor.listId))
    setSelectedListId(preferredListId(remainingLists))
    setEditor(null)
  }

  const handleAddItem = async (text: string) => {
    if (!selectedListId) {
      return
    }

    setError(null)
    setItemsPending(true)
    try {
      const result = await createListItemAction({ listId: selectedListId, text })
      if ('error' in result) {
        setError(result.error)
        return
      }
      setItems((current) => [...current, result.item])
    } finally {
      setItemsPending(false)
    }
  }

  const handleUpdateItem = async (id: string, input: { text?: string; checked?: boolean }) => {
    setError(null)
    setItemsPending(true)
    try {
      const result = await updateListItemAction(id, input)
      if ('error' in result) {
        setError(result.error)
        return
      }
      setItems((current) =>
        current.map((item) => (item.id === result.item.id ? result.item : item)),
      )
    } finally {
      setItemsPending(false)
    }
  }

  const handleDeleteItem = async (id: string) => {
    setError(null)
    setItemsPending(true)
    try {
      const result = await deleteListItemAction(id)
      if ('error' in result) {
        setError(result.error)
        return
      }
      setItems((current) => current.filter((item) => item.id !== id))
    } finally {
      setItemsPending(false)
    }
  }

  const handleClearChecked = async () => {
    if (!selectedListId) {
      return
    }

    setError(null)
    setItemsPending(true)
    try {
      const result = await clearCheckedListItemsAction(selectedListId)
      if ('error' in result) {
        setError(result.error)
        return
      }
      setItems((current) =>
        current.filter((item) => item.listId !== selectedListId || !item.checked),
      )
    } finally {
      setItemsPending(false)
    }
  }

  return (
    <div className="lists-app">
      <ListsRail
        lists={lists}
        selectedListId={selectedListId}
        onSelect={setSelectedListId}
        onCreate={openCreate}
        onEdit={openEdit}
      />

      <div>
        {selectedListId ? (
          <ListChecklist
            listName={selectedList?.name}
            items={selectedItems}
            disabled={itemsPending}
            onToggle={(id, checked) => void handleUpdateItem(id, { checked })}
            onAdd={(text) => void handleAddItem(text)}
            onRename={(id, text) => void handleUpdateItem(id, { text })}
            onDeleteItem={(id) => void handleDeleteItem(id)}
            onClearChecked={() => void handleClearChecked()}
          />
        ) : (
          <section className="list-checklist" aria-label="List items">
            <p>No list selected.</p>
          </section>
        )}

        {error && !editor ? (
          <p className="lists-app__error" role="alert">
            {error}
          </p>
        ) : null}
      </div>

      {editor ? (
        <ListEditor
          mode={editor.mode}
          listId={editor.listId}
          draft={editor.draft}
          error={error}
          onClose={() => setEditor(null)}
          onSave={handleSaveList}
          onDelete={editor.mode === 'edit' ? handleDeleteList : undefined}
        />
      ) : null}
    </div>
  )
}
