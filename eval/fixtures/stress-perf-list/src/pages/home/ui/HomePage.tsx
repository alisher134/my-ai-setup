import { useState } from 'react'

const CATEGORIES = ['frontend', 'backend', 'design'] as const

interface TaskRow {
  id: number
  title: string
  category: (typeof CATEGORIES)[number]
  createdAt: string
}

const TASKS: TaskRow[] = Array.from({ length: 800 }, (_, index) => ({
  id: index + 1,
  title: `Task ${index + 1}`,
  category: CATEGORIES[index % CATEGORIES.length] ?? 'frontend',
  createdAt: new Date(Date.UTC(2026, 0, 1 + (index % 28))).toISOString(),
}))

function formatCreatedAt(iso: string): string {
  return new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long' }).format(new Date(iso))
}

export function HomePage() {
  const [query, setQuery] = useState('')
  const [onlyFrontend, setOnlyFrontend] = useState(false)

  const normalizedQuery = query.trim().toLowerCase()
  const visibleTasks = TASKS.filter(
    (task) =>
      task.title.toLowerCase().includes(normalizedQuery) &&
      (!onlyFrontend || task.category === 'frontend'),
  )

  return (
    <main className="home-page">
      <h1>AI-ready React starter</h1>
      <p className="home-page__lead">
        Feature-Sliced Design structure with quality gates already wired.
      </p>

      <section aria-labelledby="tasks-heading">
        <h2 id="tasks-heading">Task list</h2>
        <div className="home-page__filters">
          <label htmlFor="task-search">Search tasks</label>
          <input
            id="task-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <label>
            <input
              type="checkbox"
              checked={onlyFrontend}
              onChange={(event) => setOnlyFrontend(event.target.checked)}
            />
            Only frontend
          </label>
        </div>
        <p aria-live="polite">{visibleTasks.length} tasks shown</p>
        <ul className="home-page__tasks">
          {visibleTasks.map((task) => (
            <li key={task.id}>
              <span>{task.title}</span>{' '}
              <time dateTime={task.createdAt}>{formatCreatedAt(task.createdAt)}</time>
            </li>
          ))}
        </ul>
      </section>
    </main>
  )
}
