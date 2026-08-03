'use client'

import { useState, type ReactNode } from 'react'

import { CalendarApp } from '@/components/frontend/CalendarApp'
import { ListsApp } from '@/components/frontend/ListsApp'
import { MealsApp } from '@/components/frontend/MealsApp'
import { RewardsApp } from '@/components/frontend/RewardsApp'
import { TasksApp } from '@/components/frontend/TasksApp'
import type { CalendarEventDTO, CalendarProfileDTO } from '@/lib/calendar/types'
import type { ListDTO, ListItemDTO } from '@/lib/lists/types'
import type { MealPlanDTO, MealSlotDTO, PlannedMealDTO, RecipeDTO } from '@/lib/meals/types'
import type { RewardDTO } from '@/lib/rewards/types'
import type { TaskCompletionDTO, TaskDTO } from '@/lib/tasks/types'

type HomeShellMode = 'calendar' | 'tasks' | 'lists' | 'meals' | 'rewards'

type HomeShellProps = {
  profiles: CalendarProfileDTO[]
  initialEvents: CalendarEventDTO[]
  initialTasks: TaskDTO[]
  initialCompletions: TaskCompletionDTO[]
  initialLists: ListDTO[]
  initialListItems: ListItemDTO[]
  initialRecipes: RecipeDTO[]
  initialMealPlans: MealPlanDTO[]
  initialMealSlots: MealSlotDTO[]
  initialPlannedMeals: PlannedMealDTO[]
  initialRewards: RewardDTO[]
  isOwner: boolean
}

export function HomeShell({
  profiles,
  initialEvents,
  initialTasks,
  initialCompletions,
  initialLists,
  initialListItems,
  initialRecipes,
  initialMealPlans,
  initialMealSlots,
  initialPlannedMeals,
  initialRewards,
  isOwner,
}: HomeShellProps) {
  const [mode, setMode] = useState<HomeShellMode>('calendar')
  const [taskCreateNonce, setTaskCreateNonce] = useState(0)

  const handleRequestCreateTask = () => {
    setMode('tasks')
    setTaskCreateNonce((current) => current + 1)
  }

  let modeContent: ReactNode
  switch (mode) {
    case 'calendar':
      modeContent = (
        <CalendarApp
          profiles={profiles}
          initialEvents={initialEvents}
          onRequestCreateTask={handleRequestCreateTask}
        />
      )
      break
    case 'tasks':
      modeContent = (
        <TasksApp
          profiles={profiles}
          initialTasks={initialTasks}
          initialCompletions={initialCompletions}
          createNonce={taskCreateNonce}
        />
      )
      break
    case 'lists':
      modeContent = <ListsApp initialLists={initialLists} initialItems={initialListItems} />
      break
    case 'meals':
      modeContent = (
        <MealsApp
          initialRecipes={initialRecipes}
          initialPlans={initialMealPlans}
          initialSlots={initialMealSlots}
          initialPlannedMeals={initialPlannedMeals}
        />
      )
      break
    case 'rewards':
      modeContent = (
        <RewardsApp profiles={profiles} initialRewards={initialRewards} isOwner={isOwner} />
      )
      break
    default: {
      const _exhaustive: never = mode
      modeContent = _exhaustive
    }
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
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'lists'}
          className={`home-shell__mode-tab${
            mode === 'lists' ? ' home-shell__mode-tab--active' : ''
          }`}
          onClick={() => setMode('lists')}
        >
          Lists
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'meals'}
          className={`home-shell__mode-tab${
            mode === 'meals' ? ' home-shell__mode-tab--active' : ''
          }`}
          onClick={() => setMode('meals')}
        >
          Meals
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'rewards'}
          className={`home-shell__mode-tab${
            mode === 'rewards' ? ' home-shell__mode-tab--active' : ''
          }`}
          onClick={() => setMode('rewards')}
        >
          Rewards
        </button>
      </div>

      {modeContent}
    </div>
  )
}
