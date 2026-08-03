export type TaskKind = 'chore' | 'routine'
export type TimeOfDay = 'morning' | 'afternoon' | 'evening'
export type CompletionStatus = 'complete' | 'skipped' | 'incomplete'

export type TaskDTO = {
  id: string
  kind: TaskKind
  title: string
  emoji: string | null
  description: string | null
  color: string | null
  assignees: string[]
  recurrence: {
    frequency: 'none' | 'daily' | 'weekly' | 'monthly'
    interval: number
    endDate: string | null
  }
  dueDate: string | null
  dueTime: string | null
  timeOfDay: TimeOfDay | null
  habitTracking: boolean
  starValue: number
  notifyEnabled: boolean
  notifyMinutesBefore: number
  createdAt: string
}

export type TaskCompletionDTO = {
  id: string
  taskId: string
  profileId: string
  date: string
  status: CompletionStatus
}

export type TaskInstance = {
  taskId: string
  date: string
  task: TaskDTO
}
