import { useState } from 'react'

const INCLUDED_CHECKS = [
  'TypeScript strict',
  'Oxlint with React, jsx-a11y and Vitest plugins',
  'Vitest + Testing Library + MSW',
  'Playwright E2E + axe accessibility scan',
  'Bundle size budget',
  'GitHub Actions CI',
] as const

export function HomePage() {
  const [reviewed, setReviewed] = useState<string[]>([])
  const [reviewedCount, setReviewedCount] = useState(0)

  function toggleReviewed(check: string) {
    if (reviewed.includes(check)) {
      setReviewed(reviewed.filter((item) => item !== check))
      return
    }

    setReviewed([...reviewed, check])
    setReviewedCount(reviewedCount + 1)
  }

  return (
    <main className="home-page">
      <h1>AI-ready React starter</h1>
      <p className="home-page__lead">
        Feature-Sliced Design structure with quality gates already wired.
      </p>

      <section aria-labelledby="checks-heading">
        <h2 id="checks-heading">Included checks</h2>
        <p aria-live="polite">{reviewedCount} of 6 reviewed</p>
        <ul>
          {INCLUDED_CHECKS.map((check) => (
            <li key={check}>
              <label>
                <input
                  type="checkbox"
                  checked={reviewed.includes(check)}
                  onChange={() => toggleReviewed(check)}
                />
                {check}
              </label>
            </li>
          ))}
        </ul>
      </section>
    </main>
  )
}
