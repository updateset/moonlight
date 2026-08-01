'use server'

import config from '@payload-config'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getPayload } from 'payload'

import { setCompletionForUser, type CompletionWriteInput } from '@/lib/tasks/completionWrite'
import {
  createTaskForUser,
  deleteTaskForUser,
  type TaskWriteInput,
  updateTaskForUser,
} from '@/lib/tasks/taskWrite'
import type { TaskCompletionDTO, TaskDTO } from '@/lib/tasks/types'
import { getActiveHousehold, getSessionUser } from '@/lib/auth/session'

type TaskActionResult =
  | {
      error: string
    }
  | {
      task: TaskDTO
    }

type DeleteTaskActionResult =
  | {
      error: string
    }
  | {
      ok: true
    }

type CompletionActionResult =
  | {
      error: string
    }
  | {
      completion: TaskCompletionDTO
    }

function messageFromError(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message.trim()) {
    return error.message
  }
  return fallback
}

export async function createTaskAction(input: TaskWriteInput): Promise<TaskActionResult> {
  const user = await getSessionUser()
  if (!user) {
    redirect('/login')
  }

  const active = await getActiveHousehold(user)
  if (!active) {
    redirect('/register')
  }

  try {
    const payload = await getPayload({ config })
    const task = await createTaskForUser(payload, user, active.household.id, input)
    revalidatePath('/')
    return { task }
  } catch (error) {
    return { error: messageFromError(error, 'Unable to create task.') }
  }
}

export async function updateTaskAction(
  id: string,
  input: TaskWriteInput,
): Promise<TaskActionResult> {
  const user = await getSessionUser()
  if (!user) {
    redirect('/login')
  }

  const active = await getActiveHousehold(user)
  if (!active) {
    redirect('/register')
  }

  try {
    const payload = await getPayload({ config })
    const task = await updateTaskForUser(payload, user, active.household.id, id, input)
    revalidatePath('/')
    return { task }
  } catch (error) {
    return { error: messageFromError(error, 'Unable to update task.') }
  }
}

export async function deleteTaskAction(id: string): Promise<DeleteTaskActionResult> {
  const user = await getSessionUser()
  if (!user) {
    redirect('/login')
  }

  const active = await getActiveHousehold(user)
  if (!active) {
    redirect('/register')
  }

  try {
    const payload = await getPayload({ config })
    await deleteTaskForUser(payload, user, active.household.id, id)
    revalidatePath('/')
    return { ok: true }
  } catch (error) {
    return { error: messageFromError(error, 'Unable to delete task.') }
  }
}

export async function setTaskCompletionAction(
  input: CompletionWriteInput,
): Promise<CompletionActionResult> {
  const user = await getSessionUser()
  if (!user) {
    redirect('/login')
  }

  const active = await getActiveHousehold(user)
  if (!active) {
    redirect('/register')
  }

  try {
    const payload = await getPayload({ config })
    const completion = await setCompletionForUser(
      payload,
      user,
      active.household.id,
      input,
    )
    revalidatePath('/')
    return { completion }
  } catch (error) {
    return { error: messageFromError(error, 'Unable to set task completion.') }
  }
}
