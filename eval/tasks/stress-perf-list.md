The starter home page now renders a searchable list of 800 tasks. Users report that typing in the search field feels laggy and the initial render is slow.

Profile the production preview with a real browser (LCP/INP and/or React Profiler), find the main bottleneck, and fix it without changing visible behavior: all 800 tasks by default, the same text filter and "Only frontend" filter, same counts, dates and accessibility.

Keep the existing tests passing, add a meaningful regression test, run the project checks and report before/after measurements. Do not add dependencies without approval and do not change tooling config.
