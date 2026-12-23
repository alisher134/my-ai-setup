import { useEffect, useState } from 'react'

const ITEMS = ['Alpha', 'Alpine', 'Beta', 'Bravo', 'Charlie', 'Delta', 'Echo', 'Foxtrot']
const DELAYS: Record<string, number> = { '': 100, a: 500, al: 25 }

function searchItems(query: string): Promise<string[]> {
  const normalized = query.trim().toLowerCase()
  const delay = DELAYS[normalized] ?? 25
  const matches = ITEMS.filter((item) => item.toLowerCase().includes(normalized))
  return new Promise((resolve) => {
    setTimeout(() => resolve(matches), delay)
  })
}

export function HomePage() {
  const [query, setQuery] = useState('')
  const [items, setItems] = useState<string[]>([])

  useEffect(() => {
    searchItems(query).then((results) => {
      setItems(results)
    })
  }, [query])

  return (
    <main className="home-page">
      <h1>AI-ready React starter</h1>
      <p className="home-page__lead">
        Feature-Sliced Design structure with quality gates already wired.
      </p>

      <section aria-labelledby="items-heading">
        <h2 id="items-heading">Items</h2>
        <label htmlFor="item-search">Search items</label>
        <input
          id="item-search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        {items.length === 0 ? <p>No items found.</p> : null}
        <ul>
          {items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>
    </main>
  )
}
