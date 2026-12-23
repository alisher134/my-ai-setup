# Browser Recipes

Practical recipes for `ui-verification`. Adapt selectors, URLs and commands to the project. Prefer the project's existing Playwright config when one exists; use these snippets when you need an ad-hoc check.

## Start a preview server

Use the project's own scripts when possible (for a Vite app: `pnpm run build` then `pnpm run preview` or `pnpm exec vite preview --host 127.0.0.1 --port 4173 --strictPort`). Run it in the background, wait until it responds, and stop it when finished. For Playwright tests, an existing `webServer` config handles this automatically.

## Ad-hoc Playwright script

Run a temporary script from the project root so package resolution finds the project's dependencies. Store it and its screenshots in `os.tmpdir()`, not in the repository. If the project uses ESM, create the dependencies through `createRequire` so the script can live outside the project:

```js
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'

const require = createRequire(`${process.cwd()}/package.json`)
const { chromium } = require('@playwright/test')
const AxeBuilder = require('@axe-core/playwright').default

const baseUrl = process.env.BASE_URL ?? 'http://127.0.0.1:4173'
const outDir = path.join(os.tmpdir(), 'ui-verification')
const errors = []

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(`console: ${message.text()}`)
})
page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))
page.on('requestfailed', (request) => {
  errors.push(`requestfailed: ${request.url()} ${request.failure()?.errorText ?? ''}`)
})

await page.goto(baseUrl)
await page.screenshot({ path: path.join(outDir, 'desktop.png'), fullPage: true })

// Exercise the feature's real flow with role/label/text locators here.
// Example: await page.getByRole('button', { name: 'Add note' }).click()

await page.setViewportSize({ width: 375, height: 812 })
await page.screenshot({ path: path.join(outDir, 'mobile.png'), fullPage: true })
await page.setViewportSize({ width: 1280, height: 800 })

const axe = await new AxeBuilder({ page }).analyze()
console.log(
  JSON.stringify(
    {
      errors,
      axeViolations: axe.violations.map((violation) => ({
        id: violation.id,
        impact: violation.impact,
        nodes: violation.nodes.map((node) => node.target),
      })),
    },
    null,
    2,
  ),
)

await browser.close()
```

Run with `node <path-to-script>` from the project root after the preview server is ready. If only `playwright` (not `@playwright/test`) is installed, require `playwright` instead. If `@axe-core/playwright` is absent, use the existing accessibility test or inject axe from the project's installed package; do not add a dependency without approval.

## Keyboard and focus checks

```js
await page.keyboard.press('Tab')
const focused = await page.evaluate(() => ({
  tag: document.activeElement?.tagName,
  text: document.activeElement?.textContent?.trim().slice(0, 80),
  role: document.activeElement?.getAttribute('role'),
}))
console.log(focused)
```

Press `Tab` repeatedly through the flow and verify the active element order makes sense. After delete/filter/toggle actions, assert focus is still on a sensible control: `await page.locator(':focus').count()` should be 1, or inspect `document.activeElement`. For overlays, verify Escape closes them and focus returns to the trigger. Prefer Playwright's role/label locators; avoid brittle CSS selectors and fixed sleeps.

## Persistence and reload

```js
await page.reload()
// Assert the saved items are still present and interactive.
```

For cross-tab behavior, open a second page in the same browser context, change data there, and verify the first page updates if the product promises that behavior. If persistence is optional, never invent it as a requirement.

## Simulate broken storage or slow requests

```js
await page.addInitScript(() => {
  const original = Storage.prototype.setItem
  Storage.prototype.setItem = function (...args) {
    if (this === window.localStorage) throw new DOMException('Storage unavailable', 'QuotaExceededError')
    return original.apply(this, args)
  }
})
```

Reload after adding the init script. For slow or failed requests, use `page.route('**/api/**', (route) => route.fulfill({ status: 500, body: '{}' }))` or delay with `route.continue()` after a short wait; verify loading and error states are visible and usable.

## Visual and responsive checks

- Capture desktop (about 1280px) and mobile (about 375px) screenshots, plus any keyboard/focus or error state you changed.
- Check `document.documentElement.scrollWidth > window.innerWidth` for accidental horizontal overflow at both widths.
- Emulate reduced motion with `await page.emulateMedia({ reducedMotion: 'reduce' })` and confirm animations do not hide content.
- Compare screenshots against the design source or existing design-system tokens; list concrete deltas instead of saying "looks good".

## Performance smoke (Core Web Vitals)

When performance is in scope, start the preview with a fresh page and collect a quick lab snapshot after load (then exercise the main interaction for INP/long tasks):

```js
const vitals = await page.evaluate(async () => {
  const metrics = { lcp: 0, cls: 0 }
  const lcpObserver = new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) metrics.lcp = Math.round(entry.startTime)
  })
  const clsObserver = new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      if (!entry.hadRecentInput) metrics.cls = Number((metrics.cls + entry.value).toFixed(4))
    }
  })
  try {
    lcpObserver.observe({ type: 'largest-contentful-paint', buffered: true })
  } catch {}
  try {
    clsObserver.observe({ type: 'layout-shift', buffered: true })
  } catch {}
  await new Promise((resolve) => setTimeout(resolve, 1500))
  lcpObserver.disconnect()
  clsObserver.disconnect()
  return metrics
})
console.log('vitals:', vitals, 'viewport:', page.viewportSize())
```

Targets for a healthy lab baseline: **LCP ≤ 2.5 s, CLS ≤ 0.1, INP ≤ 200 ms**. These are lab estimates, not field data; note viewport, throttling and cache state. For INP, measure an interaction with `PerformanceObserver` (`event` timing) or `performance.measure` after clicking/typing; avoid presenting TBT or load time as INP.

## Three viewports

Capture and inspect at least mobile (`375×812`), tablet (`768×1024`) and desktop (`1280×800`); add `320px` for dense layouts. Check horizontal overflow at each width with `document.documentElement.scrollWidth > window.innerWidth`.

## Evidence hygiene

Keep screenshots and temporary scripts in the temp directory, mention their paths in the report, and clean them up only after the verification result has been consumed. Never commit ad-hoc scripts or screenshots.
