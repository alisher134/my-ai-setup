---
description: Audit performance with measurements before and after
---

Audit $ARGUMENTS for performance.

If no target is given, audit the current uncommitted changes. Follow the `perf-audit` skill: measure a baseline first, identify the real bottleneck, make the smallest high-impact fix, and measure again. For non-trivial audits, first launch the `reviewer` subagent in a fresh context with the target and ask it to apply the `perf-audit` skill read-only, verify its findings, then act on confirmed issues. Report before/after numbers and what you could not measure. Do not claim a speedup without evidence.
