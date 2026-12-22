# Handling Review Feedback

How to act when a human or the `reviewer` subagent reports findings. Review feedback is **claims to verify**, not orders to obey, and not a performance to reward with agreement.

## Workflow

1. **Read the full set first.** Do not start editing after the first finding. Group findings by severity (Blocker / Major / Minor / Nit) and topic.
2. **Verify each finding against the code and requirements.**
   - Open the referenced file/lines and read the surrounding code path.
   - Reproduce the scenario or trace it concretely. Does the bug/warning actually occur?
   - Check whether the finding conflicts with the task requirements or project conventions.
   - If a finding is unclear, ask for a concrete example or repro before implementing anything; do not guess what the reviewer meant.
3. **For confirmed bugs/regressions:** write a failing test that reproduces the problem first, then apply the smallest fix and run the relevant checks (see `bugfix` / systematic-debugging reference).
4. **For confirmed design/simplification feedback:** make one focused change at a time, follow `readability-first`, and check that the fix does not introduce unnecessary abstraction or scope creep (YAGNI).
5. **When a finding is wrong or a trade-off is a product decision:** push back with evidence — point to the code path, requirement, or test that contradicts the finding — and propose an alternative. Ask the user when the decision is theirs. Do not silently ignore a finding.
6. **Do not blindly implement suggestions that add complexity** just because a reviewer proposed them. If you accept a suggestion, be able to explain why it is better; if you decline, say why.
7. **After fixes:** re-run the full relevant checks (typecheck, lint, tests, build/e2e), then request verification review if the workflow requires it (see `AGENTS.md` — fresh `reviewer` pass for non-trivial changes). Keep the review loop finite: fix confirmed Blocker/Major items, list deferred Minor/Nit items consciously, and do not loop forever on taste preferences.

## Response format

Report back briefly per finding:

```text
- [Blocker] path:line — Fixed: <change> (<test> covers it; checks pass).
- [Major] path:line — Verified and fixed: <brief cause + change>.
- [Minor] path:line — Pushed back: <evidence / requirement> — <why the current code stands>.
- [Nit] path:line — Deferred: <reason>.
```

Group trivial identical items when it keeps the summary readable; keep all unresolved disagreements explicit.

## Red flags

| Anti-pattern | Correct behavior |
| --- | --- |
| "You're absolutely right!" then immediate edits | Verify first; agree only with evidence |
| Implementing findings without reading the code | Reproduce/trace each claim |
| Adding tests only for the fixed happy path | Regression test reproduces the bug first |
| Accepting every suggestion, adding layers "to be safe" | Apply `readability-first`; question unnecessary complexity |
| Editing tests/assertions to make a finding disappear | Fix the cause; tests encode required behavior |
| Silently skipping a finding | Fix, defer with reason, or push back with evidence |
| Arguing over style preferences | Follow project conventions; do not bikeshed |
| Endless fix → re-review loop on Nits | Close Blocker/Major; list Minor/Nit decisions once |

## Notes

- The same rules apply to human code review comments and to `/review`, reviewer outputs, and automated review tools.
- If feedback reveals a real requirement gap, update the spec/acceptance criteria and mention it in the final report.
- Keep a short trail of what was fixed vs deferred in the final message; the user should not have to re-read the whole review thread.
