'use client'

import type { CSSProperties } from 'react'

import type { ListDTO, ListType } from '@/lib/lists/types'

export type ListsRailProps = {
  lists: ListDTO[]
  selectedListId: string | null
  onSelect: (listId: string) => void
  onCreate: () => void
  onEdit: (list: ListDTO) => void
}

function getTypeLabel(type: ListType): string {
  switch (type) {
    case 'grocery':
      return 'Grocery'
    case 'todo':
      return 'To-do'
    case 'custom':
      return 'Custom'
    default: {
      const _exhaustive: never = type
      return _exhaustive
    }
  }
}

export function ListsRail({
  lists,
  selectedListId,
  onSelect,
  onCreate,
  onEdit,
}: ListsRailProps) {
  return (
    <nav className="lists-rail" aria-label="Lists">
      <div className="lists-rail__header">
        <h2 className="lists-rail__title">Lists</h2>
        <button type="button" className="lists-rail__create" aria-label="Create list" onClick={onCreate}>
          +
        </button>
      </div>

      {lists.length === 0 ? (
        <p className="lists-rail__empty">No lists yet. Create one to get started.</p>
      ) : (
        <ul className="lists-rail__list">
          {lists.map((list) => {
            const selected = list.id === selectedListId
            const accentColor = list.color ?? 'var(--profile-fallback)'

            return (
              <li key={list.id}>
                <div
                  className={
                    selected ? 'lists-rail__item lists-rail__item--selected' : 'lists-rail__item'
                  }
                  style={{ '--lists-rail-accent': accentColor } as CSSProperties}
                >
                  <button
                    type="button"
                    className="lists-rail__select"
                    aria-current={selected ? 'true' : undefined}
                    onClick={() => onSelect(list.id)}
                  >
                    <span
                      className="lists-rail__dot"
                      style={{ backgroundColor: accentColor }}
                      aria-hidden="true"
                    />
                    <span className="lists-rail__name">{list.name}</span>
                    <span className="lists-rail__badge">{getTypeLabel(list.type)}</span>
                  </button>
                  {selected ? (
                    <button
                      type="button"
                      className="lists-rail__edit"
                      aria-label={`Edit ${list.name}`}
                      onClick={() => onEdit(list)}
                    >
                      Edit
                    </button>
                  ) : null}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </nav>
  )
}
