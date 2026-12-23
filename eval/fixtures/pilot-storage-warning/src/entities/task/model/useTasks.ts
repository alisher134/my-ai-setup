import { useState } from 'react'
import { createId } from '@/shared/lib/createId'
import { loadTasks, saveTasks } from '../api/taskStorage'
import type { Task, TaskPriority, TaskStatus } from './task'

export const STORAGE_WRITE_ERROR_MESSAGE =
  'Не удалось сохранить задачи в браузере. Изменения останутся до перезагрузки страницы.'

export interface NewTaskInput {
  title: string
  priority: TaskPriority
}

export interface UseTasksResult {
  tasks: Task[]
  storageError: string | null
  addTask: (input: NewTaskInput) => void
  updateTaskStatus: (taskId: string, status: TaskStatus) => void
  removeTask: (taskId: string) => void
}

export function useTasks(): UseTasksResult {
  const [tasks, setTasks] = useState<Task[]>(() => loadTasks())
  const [storageError, setStorageError] = useState<string | null>(null)

  function commitTasks(nextTasks: Task[]): void {
    setTasks(nextTasks)
    setStorageError(saveTasks(nextTasks) ? storageError : STORAGE_WRITE_ERROR_MESSAGE)
  }

  function addTask(input: NewTaskInput): void {
    const newTask: Task = {
      id: createId(),
      title: input.title.trim(),
      status: 'todo',
      priority: input.priority,
      createdAt: new Date().toISOString(),
    }

    commitTasks([newTask, ...tasks])
  }

  function updateTaskStatus(taskId: string, status: TaskStatus): void {
    commitTasks(tasks.map((task) => (task.id === taskId ? { ...task, status } : task)))
  }

  function removeTask(taskId: string): void {
    commitTasks(tasks.filter((task) => task.id !== taskId))
  }

  return { tasks, storageError, addTask, updateTaskStatus, removeTask }
}
