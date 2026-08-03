import { describe, expect, it } from 'vitest'
import {
  expandTasksForRange,
  isUndatedChore,
  taskOccursOnDate,
  toDateKey,
} from '@/lib/tasks/occurrence'
import type { TaskDTO } from '@/lib/tasks/types'

function makeTask(overrides: Partial<TaskDTO> & Pick<TaskDTO, 'kind'>): TaskDTO {
  return {
    id: 'task-1',
    title: 'Test task',
    emoji: null,
    description: null,
    color: null,
    assignees: [],
    recurrence: { frequency: 'none', interval: 1, endDate: null },
    dueDate: null,
    dueTime: null,
    timeOfDay: null,
    habitTracking: false,
    starValue: 0,
    notifyEnabled: false,
    notifyMinutesBefore: 15,
    createdAt: '2026-08-01T10:00:00.000Z',
    ...overrides,
  }
}

describe('toDateKey', () => {
  it('formats local calendar date as YYYY-MM-DD', () => {
    expect(toDateKey(new Date(2026, 7, 5))).toBe('2026-08-05')
    expect(toDateKey(new Date(2026, 0, 1))).toBe('2026-01-01')
  })
})

describe('isUndatedChore', () => {
  it('returns true for chore with no dueDate', () => {
    expect(isUndatedChore(makeTask({ kind: 'chore' }))).toBe(true)
  })

  it('returns false for chore with dueDate or routines', () => {
    expect(isUndatedChore(makeTask({ kind: 'chore', dueDate: '2026-08-10' }))).toBe(false)
    expect(isUndatedChore(makeTask({ kind: 'routine' }))).toBe(false)
  })
})

describe('taskOccursOnDate — chore frequency none', () => {
  it('occurs only on dueDate', () => {
    const task = makeTask({ kind: 'chore', dueDate: '2026-08-10' })
    expect(taskOccursOnDate(task, new Date(2026, 7, 10))).toBe(true)
    expect(taskOccursOnDate(task, new Date(2026, 7, 9))).toBe(false)
    expect(taskOccursOnDate(task, new Date(2026, 7, 11))).toBe(false)
  })

  it('returns false when chore has no dueDate', () => {
    const task = makeTask({ kind: 'chore' })
    expect(taskOccursOnDate(task, new Date(2026, 7, 1))).toBe(false)
  })
})

describe('taskOccursOnDate — routine frequency none', () => {
  it('occurs every day until endDate', () => {
    const task = makeTask({
      kind: 'routine',
      createdAt: '2026-08-01T10:00:00.000Z',
      recurrence: { frequency: 'none', interval: 1, endDate: '2026-08-05' },
    })
    expect(taskOccursOnDate(task, new Date(2026, 7, 1))).toBe(true)
    expect(taskOccursOnDate(task, new Date(2026, 7, 5))).toBe(true)
    expect(taskOccursOnDate(task, new Date(2026, 7, 6))).toBe(false)
  })

  it('occurs every day when no endDate', () => {
    const task = makeTask({ kind: 'routine', createdAt: '2026-08-01T10:00:00.000Z' })
    expect(taskOccursOnDate(task, new Date(2026, 11, 31))).toBe(true)
  })
})

describe('taskOccursOnDate — daily', () => {
  it('occurs every interval days from anchor', () => {
    const task = makeTask({
      kind: 'chore',
      dueDate: '2026-08-01',
      recurrence: { frequency: 'daily', interval: 2, endDate: null },
    })
    expect(taskOccursOnDate(task, new Date(2026, 7, 1))).toBe(true)
    expect(taskOccursOnDate(task, new Date(2026, 7, 3))).toBe(true)
    expect(taskOccursOnDate(task, new Date(2026, 7, 2))).toBe(false)
    expect(taskOccursOnDate(task, new Date(2026, 6, 30))).toBe(false)
  })

  it('respects endDate inclusively', () => {
    const task = makeTask({
      kind: 'routine',
      createdAt: '2026-08-01T10:00:00.000Z',
      recurrence: { frequency: 'daily', interval: 1, endDate: '2026-08-03' },
    })
    expect(taskOccursOnDate(task, new Date(2026, 7, 3))).toBe(true)
    expect(taskOccursOnDate(task, new Date(2026, 7, 4))).toBe(false)
  })
})

describe('taskOccursOnDate — weekly', () => {
  it('occurs on same weekday every interval weeks from anchor', () => {
    // Aug 5 2026 is Wednesday; anchor dueDate Wed Aug 5, interval 1
    const task = makeTask({
      kind: 'chore',
      dueDate: '2026-08-05',
      recurrence: { frequency: 'weekly', interval: 1, endDate: null },
    })
    expect(taskOccursOnDate(task, new Date(2026, 7, 5))).toBe(true)
    expect(taskOccursOnDate(task, new Date(2026, 7, 12))).toBe(true)
    expect(taskOccursOnDate(task, new Date(2026, 7, 6))).toBe(false)
    expect(taskOccursOnDate(task, new Date(2026, 7, 19))).toBe(true)
  })

  it('respects interval of 2 weeks', () => {
    const task = makeTask({
      kind: 'chore',
      dueDate: '2026-08-05',
      recurrence: { frequency: 'weekly', interval: 2, endDate: null },
    })
    expect(taskOccursOnDate(task, new Date(2026, 7, 5))).toBe(true)
    expect(taskOccursOnDate(task, new Date(2026, 7, 12))).toBe(false)
    expect(taskOccursOnDate(task, new Date(2026, 7, 19))).toBe(true)
  })
})

describe('taskOccursOnDate — monthly', () => {
  it('occurs on same day-of-month every interval months', () => {
    const task = makeTask({
      kind: 'routine',
      createdAt: '2026-01-15T10:00:00.000Z',
      recurrence: { frequency: 'monthly', interval: 1, endDate: null },
    })
    expect(taskOccursOnDate(task, new Date(2026, 0, 15))).toBe(true)
    expect(taskOccursOnDate(task, new Date(2026, 1, 15))).toBe(true)
    expect(taskOccursOnDate(task, new Date(2026, 1, 16))).toBe(false)
  })

  it('skips months shorter than anchor day-of-month', () => {
    const task = makeTask({
      kind: 'routine',
      createdAt: '2026-01-31T10:00:00.000Z',
      recurrence: { frequency: 'monthly', interval: 1, endDate: null },
    })
    expect(taskOccursOnDate(task, new Date(2026, 0, 31))).toBe(true)
    expect(taskOccursOnDate(task, new Date(2026, 1, 28))).toBe(false)
    expect(taskOccursOnDate(task, new Date(2026, 2, 31))).toBe(true)
  })
})

describe('expandTasksForRange', () => {
  it('returns TaskInstance for each matching local day in range', () => {
    const task = makeTask({
      kind: 'chore',
      id: 'chore-a',
      dueDate: '2026-08-10',
    })
    const instances = expandTasksForRange(
      [task],
      new Date(2026, 7, 8),
      new Date(2026, 7, 12),
    )
    expect(instances).toHaveLength(1)
    expect(instances[0]).toEqual({
      taskId: 'chore-a',
      date: '2026-08-10',
      task,
    })
  })

  it('expands daily routine across range', () => {
    const task = makeTask({
      kind: 'routine',
      id: 'routine-a',
      createdAt: '2026-08-01T10:00:00.000Z',
      recurrence: { frequency: 'none', interval: 1, endDate: null },
    })
    const instances = expandTasksForRange(
      [task],
      new Date(2026, 7, 1),
      new Date(2026, 7, 3),
    )
    expect(instances).toHaveLength(3)
    expect(instances.map((i) => i.date)).toEqual(['2026-08-01', '2026-08-02', '2026-08-03'])
  })
})
