Implement a small "Feedback" form on the starter home page.

Functional requirements:
- Fields: name (required, 2-50 characters), email (required, valid email), topic (required select: question / bug / idea), message (required, 10-500 characters).
- Use the project's existing form stack (React Hook Form + Zod) and accessible labels/inline error messages.
- Show pending, success and error states on submit; submit is simulated locally with a short async delay and must not lose entered values on failure. Prevent double submit.
- Add behavior-focused tests for validation, submit states and error handling; keep existing tests and e2e passing.
- Run `pnpm run validate` and report what you verified. Do not change tooling config or add dependencies.
