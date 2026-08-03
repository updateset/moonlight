'use client'

import { useMemo, useState } from 'react'

import type { ListItemDTO } from '@/lib/lists/types'

export type ListChecklistProps = {
  listName?: string
  items: ListItemDTO[]
  onToggle: (id: string, checked: boolean) => void
  onAdd: (text: string) => void
  onRename: (id: string, text: string) => void
  onDeleteItem: (id: string) => void
  onClearChecked: () => void
  disabled?: boolean
}

export function ListChecklist({
  listName,
  items,
  onToggle,
  onAdd,
  onRename,
  onDeleteItem,
  onClearChecked,
  disabled = false,
}: ListChecklistProps) {
  const [newItemText, setNewItemText] = useState('')
  const [draftTexts, setDraftTexts] = useState<Record<string, string>>({})

  const sortedItems = useMemo(() => {
    const unchecked = items.filter((item) => !item.checked)
    const checked = items.filter((item) => item.checked)
    return [...unchecked, ...checked]
  }, [items])

  const hasChecked = items.some((item) => item.checked)

  const submitNewItem = () => {
    const text = newItemText.trim()
    if (!text || disabled) {
      return
    }

    onAdd(text)
    setNewItemText('')
  }

  const getItemText = (item: ListItemDTO): string => draftTexts[item.id] ?? item.text

  const updateItemDraft = (itemId: string, text: string) => {
    setDraftTexts((current) => ({ ...current, [itemId]: text }))
  }

  const commitItemText = (item: ListItemDTO) => {
    const text = getItemText(item).trim()
    if (!text) {
      setDraftTexts((current) => {
        if (!(item.id in current)) {
          return current
        }

        const next = { ...current }
        delete next[item.id]
        return next
      })
      return
    }

    if (text !== item.text) {
      onRename(item.id, text)
    }

    setDraftTexts((current) => {
      if (!(item.id in current)) {
        return current
      }

      const next = { ...current }
      delete next[item.id]
      return next
    })
  }

  const handleRowToggle = (item: ListItemDTO, target: EventTarget | null) => {
    if (disabled || !target || !(target instanceof HTMLElement)) {
      return
    }

    if (
      target.closest('.list-checklist__text, .list-checklist__delete, .list-checklist__checkbox-label')
    ) {
      return
    }

    onToggle(item.id, !item.checked)
  }

  return (
    <section className="list-checklist" aria-label="List items">
      <div className="list-checklist__header">
        <h2 className="list-checklist__title">{listName ?? 'Items'}</h2>
        {hasChecked ? (
          <button
            type="button"
            className="list-checklist__clear"
            disabled={disabled}
            onClick={onClearChecked}
          >
            Clear checked
          </button>
        ) : null}
      </div>

      <ul className="list-checklist__list">
        {sortedItems.length === 0 ? (
          <li className="list-checklist__empty">No items yet. Add one below.</li>
        ) : null}
        {sortedItems.map((item) => (
          <li
            key={item.id}
            className={
              item.checked ? 'list-checklist__row list-checklist__row--checked' : 'list-checklist__row'
            }
            onClick={(event) => handleRowToggle(item, event.target)}
          >
            <label className="list-checklist__checkbox-label">
              <input
                type="checkbox"
                checked={item.checked}
                disabled={disabled}
                aria-label={item.checked ? `Mark ${item.text} unchecked` : `Mark ${item.text} checked`}
                onChange={(event) => onToggle(item.id, event.target.checked)}
              />
            </label>

            <input
              type="text"
              className="list-checklist__text"
              value={getItemText(item)}
              disabled={disabled}
              aria-label="Item text"
              onChange={(event) => updateItemDraft(item.id, event.target.value)}
              onBlur={() => commitItemText(item)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  commitItemText(item)
                  event.currentTarget.blur()
                }
              }}
            />

            <button
              type="button"
              className="list-checklist__delete"
              aria-label={`Delete ${item.text}`}
              disabled={disabled}
              onClick={() => onDeleteItem(item.id)}
            >
              ×
            </button>
          </li>
        ))}
      </ul>

      <form
        className="list-checklist__add"
        onSubmit={(event) => {
          event.preventDefault()
          submitNewItem()
        }}
      >
        <input
          type="text"
          className="list-checklist__add-input"
          value={newItemText}
          placeholder="Add item…"
          disabled={disabled}
          aria-label="Add item"
          onChange={(event) => setNewItemText(event.target.value)}
        />
      </form>
    </section>
  )
}
