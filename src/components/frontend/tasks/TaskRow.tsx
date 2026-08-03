'use client'

import type { CSSProperties } from 'react'

import type { CompletionStatus, TaskDTO } from '@/lib/tasks/types'

export type TaskRowProps = {
  task: TaskDTO
  dateKey: string
  profileId: string
  status: CompletionStatus
  onEdit: () => void
  onSetStatus: (status: CompletionStatus) => void
}

function getStatusLabel(status: CompletionStatus): string {
  switch (status) {
    case 'complete':
      return 'Complete'
    case 'skipped':
      return 'Skipped'
    case 'incomplete':
      return 'Incomplete'
    default: {
      const _exhaustive: never = status
      return _exhaustive
    }
  }
}

export function TaskRow({ task, dateKey, profileId, status, onEdit, onSetStatus }: TaskRowProps) {
  const accentColor = task.color ?? 'var(--profile-fallback)'

  return (
    <article
      className="task-row"
      style={{ '--task-row-accent': accentColor } as CSSProperties}
      data-date-key={dateKey}
      data-profile-id={profileId}
    >
      <div className="task-row__main">
        <span className="task-row__emoji" aria-hidden="true">
          {task.emoji || '📝'}
        </span>
        <div className="task-row__text">
          <button type="button" className="task-row__edit" onClick={onEdit}>
            {task.title}
          </button>
          <p className="task-row__status">Status: {getStatusLabel(status)}</p>
        </div>
      </div>

      <div className="task-row__actions">
        {status !== 'complete' ? (
          <button
            type="button"
            className="task-row__action task-row__action--complete"
            onClick={() => onSetStatus('complete')}
          >
            Complete
          </button>
        ) : null}
        {status === 'incomplete' ? (
          <button
            type="button"
            className="task-row__action task-row__action--skip"
            onClick={() => onSetStatus('skipped')}
          >
            Skip
          </button>
        ) : null}
        {status !== 'incomplete' ? (
          <button
            type="button"
            className="task-row__action task-row__action--reset"
            onClick={() => onSetStatus('incomplete')}
          >
            Reset
          </button>
        ) : null}
      </div>
    </article>
  )
}
