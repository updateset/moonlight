'use client'

import { useState } from 'react'

import { CalendarApp } from '@/components/frontend/CalendarApp'
import { TasksApp } from '@/components/frontend/TasksApp'
import type {
  CalendarEventDTO,
  CalendarProfileDTO,
} from '@/lib/calendar/types'
import type { TaskCompletionDTO, TaskDTO } from '@/lib/tasks/types'

type HomeShellProps = {
  profiles: CalendarProfileDTO[]
  initialEvents: CalendarEventDTO[]
  initialTasks: TaskDTO[]
  initialCompletions: TaskCompletionDTO[]
}

export function HomeShell({
  profiles,
  initialEvents,
  initialTasks,
  initialCompletions,
}: HomeShellProps) {
  const [mode, setMode] = useState<'calendar' | 'tasks'>('calendar')
  const [taskCreateNonce, setTaskCreateNonce] = useState(0)

  const handleRequestCreateTask = () => {
    setMode('tasks')
    setTaskCreateNonce((current) => current + 1)
  }

  return (
    <div className="home-shell">
      <div className="home-shell__mode-switch" role="tablist" aria-label="Home mode">
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'calendar'}
          className={`home-shell__mode-tab${
            mode === 'calendar' ? ' home-shell__mode-tab--active' : ''
          }`}
          onClick={() => setMode('calendar')}
        >
          Calendar
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'tasks'}
          className={`home-shell__mode-tab${
            mode === 'tasks' ? ' home-shell__mode-tab--active' : ''
          }`}
          onClick={() => setMode('tasks')}
        >
          Tasks
        </button>
      </div>

      {mode === 'calendar' ? (
        <CalendarApp
          profiles={profiles}
          initialEvents={initialEvents}
          onRequestCreateTask={handleRequestCreateTask}
        />
      ) : (
        <TasksApp
          profiles={profiles}
          initialTasks={initialTasks}
          initialCompletions={initialCompletions}
          createNonce={taskCreateNonce}
        />
      )}
    </div>
  )
}
