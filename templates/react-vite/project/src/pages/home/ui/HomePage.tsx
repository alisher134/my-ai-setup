const INCLUDED_CHECKS = [
  'TypeScript strict',
  'Oxlint with React, jsx-a11y and Vitest plugins',
  'Vitest + Testing Library + MSW',
  'Playwright E2E + axe accessibility scan',
  'Bundle size budget',
  'GitHub Actions CI',
] as const;

export function HomePage() {
  return (
    <main className="home-page">
      <h1>AI-ready React starter</h1>
      <p className="home-page__lead">
        Feature-Sliced Design structure with quality gates already wired.
      </p>

      <section aria-labelledby="checks-heading">
        <h2 id="checks-heading">Included checks</h2>
        <ul>
          {INCLUDED_CHECKS.map((check) => (
            <li key={check}>{check}</li>
          ))}
        </ul>
      </section>
    </main>
  );
}
