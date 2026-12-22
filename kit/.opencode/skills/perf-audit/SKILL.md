---
name: Performance Audit
description: Measure and improve frontend performance — Core Web Vitals, React re-renders, bundle size, images, fonts and network waterfalls — with before and after evidence. Use for performance complaints, slow pages or pre-ship checks.
---

# Performance Audit

Measure first; never claim an improvement without numbers.

## 1. Measure

- Pick the metric and scenario that matter: LCP, INP, CLS, TTFB, initial JS bundle, route transition, list rendering or a specific interaction.
- Use what exists: Lighthouse or Chrome DevTools, React Profiler, framework bundle analyzers, `performance` marks, bundle-size scripts in `package.json`.
- Record baseline numbers and environment (device/throttling, production build, data size). Say explicitly what could not be measured.

## 2. Find the bottleneck

- **Network and loading:** request waterfall, render-blocking resources, unoptimized images (format, dimensions, lazy loading, priority for the LCP image), font loading, missing caching.
- **JavaScript and bundle:** heavy dependencies on the critical path, unnecessary client components or hydration, missing route-level code splitting, large date, i18n or chart libraries imported eagerly.
- **Rendering:** expensive renders, long lists without virtualization or pagination, layout thrashing, animations causing layout, unnecessary context consumers.
- **React re-renders:** state placed too high, context value changing every render, unstable keys, effects triggering extra data requests. Use Profiler before adding memoization.
- **Data fetching:** request waterfalls, sequential awaits, duplicate requests, missing caching or deduplication; prefer server, loader or query-layer patterns already used by the project.

## 3. Fix the highest impact first

- Make one focused change at a time. Do not add `memo`, `useMemo` or `useCallback` everywhere as a blanket fix.
- Use code splitting and lazy loading for non-critical parts (modals, heavy editors, below-the-fold sections).
- Give media explicit dimensions to avoid CLS; subset and swap fonts appropriately.
- Prefer existing project utilities and architecture over new libraries (ask before adding dependencies).

## 4. Verify

- Re-run the same measurement under the same conditions and compare before and after.
- Run typecheck, lint and tests.
- If the change is visual, verify in a browser tool.

## 5. Report

State the baseline, the bottleneck with evidence, the change, the after numbers (or why they could not be measured), and remaining limitations.
