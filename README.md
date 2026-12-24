# my-ai-setup — проектный AI-кит для React/TypeScript

Переносимый набор правил, команд, скиллов и агентов для OpenCode V2, который живёт **внутри каждого проекта**, а не в глобальном конфиге. Кит коммитится вместе с репозиторием, шарится с командой и обновляется в проектах одной командой.

Проверено на OpenCode `v2.5.1`, Node `>= 20`, React/TypeScript-проектах (Next.js и Vite определяются автоматически).

## Что даёт

- **`AGENTS.md` в корне проекта** — генерируется из фактов репозитория: стек, пакетный менеджер, готовые команды проверок, правила работы, ссылки на доки и чек-листы.
- **Контекст проекта в `.opencode/docs/`** — архитектура, конвенции, дизайн-система, тестирование, рецепт проверки приложения как пользователя (`verification.md`), reference patterns и правило минимального изменения, lessons learned (подтверждённые `/retro`), ADR, Definition of Done и чек-лист фронтенд-ревью. Не конфликтует с обычной папкой `docs/` проекта.
- **Ревьюер и приёмка в чистом контексте** — read-only субагенты `reviewer` (`/review`) и `verifier` (`/verify`): verifier сначала использует проектный рецепт из `.opencode/docs/verification.md`, затем `ui-verification`; `/finish` — closing gate по risk-tier: Tier 2 (UI, хранение/сеть/состояние, безопасность, публичные контракты, >2 файлов или сомнения) обязателен с reviewer + verifier; Tier 1 — только docs/copy/test-only или ≤2 файла без изменения поведения.
- **Повторяемые сценарии** — 14 команд (`/spec`, `/review`, `/verify`, `/verify-setup`, `/finish`, `/fix`, `/refactor`, `/test`, `/security`, `/a11y`, `/perf`, `/pr`, `/retro`, `/audit`) + 22 скилла под React-задачи, включая браузерную проверку UI и безопасный рефакторинг.
- **CLI без зависимостей** — `ai-kit create` (новый проект со стартовым шаблоном), `init` / `sync` с манифестом и защитой локальных правок, `doctor` для диагностики здоровья проекта.

## Быстрый старт

### Новый проект одной командой

```bash
npx my-ai-setup create my-app
# или после глобальной установки:
npm install -g my-ai-setup
ai-kit create my-app

cd my-app
pnpm install
pnpm exec playwright install chromium
pnpm run validate
pnpm run e2e
```

`create` копирует стартовый шаблон `react-vite` (Vite + React 19 + строгий TypeScript, FSD-слои, oxlint, oxfmt, steiger, Vitest + Testing Library + MSW + coverage-пороги, Playwright + axe, lefthook + commitlint, bundle-бюджет, GitHub Actions CI), затем сам устанавливает кит (`.opencode/`), генерирует `AGENTS.md` с уже заполненными стеком и `Project map` и записывает стартовые доки проекта. Доступны `--profile full|core` и `--template react-vite`.

Git-hooks (`lefthook`: форматирование и lint на pre-commit, commitlint на commit-msg) ставятся автоматически при `pnpm install`, если проект уже в git-репозитории. Если сделать `git init` позже — выполни `pnpm run hooks:install`.

### Кит в существующий проект

```bash
# из корня репозитория my-ai-setup; target может быть существующим проектом или путём под новый
node bin/ai-kit.mjs init /path/to/project

# компактный профиль для большинства проектов: 14 базовых скиллов и 13 команд
node bin/ai-kit.mjs init /path/to/project --profile core

# полный набор (22 скилла, 14 команд) — профиль по умолчанию
node bin/ai-kit.mjs init /path/to/project --profile full
```

Профили помогают не раздувать каталог скиллов: `core` убирает специализированные и стековые скиллы (`design-to-code`, `forms-validation`, `error-handling-observability`, `quality-gates`, `codebase-audit`, `design-system`, `seo-and-i18n`, `nextjs-app-router`) и команду `/audit`. Позже можно расшириться: `ai-kit init <target> --profile full` добавит недостающие файлы, не ломая существующие. Профиль хранится в манифесте, `sync` его соблюдает.

### Из исходников

```bash
git clone https://github.com/alisher134/my-ai-setup.git
cd my-ai-setup
npm test
node bin/ai-kit.mjs create ../my-app
```

В проекте появится:

```text
<project>/
├── AGENTS.md                        # проектные правила, создаётся один раз и не перезаписывается
└── .opencode/
    ├── opencode.jsonc               # проектный конфиг OpenCode (минимальный и переносимый)
    ├── .ai-kit-manifest.json        # манифест кита: версия и хэши файлов
    ├── agents/reviewer.md           # read-only ревьюер кода (субагент)
    ├── agents/verifier.md           # read-only приёмка по ТЗ и браузерная проверка (субагент)
    ├── commands/                    # /spec /review /verify /verify-setup /finish /fix /refactor /test /security /a11y /perf /pr /retro /audit
    ├── skills/                      # 22 скилла, см. раздел «Скиллы» ниже
    └── docs/                        # architecture, conventions, design-system, testing, verification, decisions, checklists
```

### После init

1. Открой `AGENTS.md`: заполни `## Project map` реальными директориями, проверь команды (они взяты из `package.json`; для TypeScript-проекта с `tsconfig.json` без скрипта `typecheck` подставится `npx tsc --noEmit`, а для solution-style tsconfig с `references`, как в Vite-шаблоне, — `npx tsc -b`). Если чего-то не хватает — добавь скрипты `typecheck` / `lint` / `test` / `build`.
2. Заполни `.opencode/docs/` тем, что уже знаешь о проекте: архитектура, конвенции, токены дизайн-системы, тесты. Для проверки приложения как пользователя запусти `/verify-setup` — он создаст/обновит `.opencode/docs/verification.md` (launch/doctor/drive/evidence/cleanup и карта 3–5 ключевых фич) и один раз прогонит рецепт end-to-end. Пустые шаблоны — это приглашение зафиксировать факты, а не обязательство заполнить всё сразу.
3. Закоммить `AGENTS.md` и `.opencode/` в репозиторий.
4. Дальше работа идёт через команды OpenCode: `/spec <задача>`, реализация, `/finish`, `/pr`.

## Команды OpenCode

| Команда | Что делает |
| --- | --- |
| `/spec <задача>` | В агенте `plan`: спека с целью, scope, acceptance criteria, UI-состояниями, контрактами, планом и тестами |
| `/review [scope]` | Запускает read-only субагента `reviewer` в чистом контексте; находки по severity с `file:line`. Можно указать фокус `a11y` / `security` / `performance` / `architecture` / `tests` — reviewer загрузит профильный скилл |
| `/verify [scope]` | Запускает read-only субагента `verifier`: проверка каждого acceptance criterion в реальном браузере/рантайме по проектному рецепту `verification.md` (если есть), вердикт PASS/FAIL/PARTIAL с доказательствами |
| `/verify-setup [scope]` | Создаёт или обновляет project-owned `.opencode/docs/verification.md`: launch/doctor/drive/evidence/cleanup + карта 3–5 пользовательских фич; затем один раз прогоняет рецепт и фиксирует доказательства |
| `/finish [scope]` | Closing gate: проверки → risk tier (Tier 2 по умолчанию) → при необходимости reviewer, исправления и verifier → отчёт с доказательствами |
| `/fix <баг>` | Воспроизведение → root cause → падающий регресс-тест → минимальный фикс → checks → closing gate |
| `/refactor <target>` | Безопасный рефакторинг по `refactoring`: baseline → characterization-тесты → маленькие шаги с проверками → reviewer/verifier |
| `/test <цель>` | Тесты по `testing-strategy`: выбрать уровень, покрыть поведение и edge-кейсы, прогнать проверки |
| `/security <цель>` | Аудит безопасности по `frontend-security`: XSS, ссылки/редиректы, секреты, токены, third-party, PII; для нетривиальных — свежая reviewer-линза |
| `/a11y <цель>` | Аудит доступности (семантика, клавиатура, фокус, формы, ARIA, контраст, WCAG 2.2) и исправления; для нетривиальных — свежая reviewer-линза |
| `/perf <цель>` | Замеры до/после, поиск узкого места, точечный фикс; LCP/CLS/INP и React Profiler |
| `/pr` | Прогон проверок из `AGENTS.md`, self-review дифа, черновик описания PR |
| `/retro` | Разбор сессии: что повторно правил агент → подтверждённые уроки в `.opencode/docs/lessons.md`, правила, доки, тесты |
| `/audit [scope]` | Read-only аудит проекта (`plan`-агент) по `codebase-audit`: отчёт P0–P3 с доказательствами и планом |

## Скиллы

- `frontend-feature` — фича целиком: спека → план → вертикальные срезы → тесты → проверка → отчёт.
- `react-component` — компонент: типизированный API, состояние/эффекты, токены, доступность, тесты.
- `bugfix` — багфикс через воспроизведение и регресс-тест; reference `systematic-debugging.md`: гипотезы и доказательства, сравнение working vs broken, трассировка к root cause, стоп-правило после 3 неудачных фиксов, defense-in-depth.
- `code-review` — ревью по корректности, состояниям, React-семантике, a11y, перфу, безопасности и тестам; reference `review-feedback.md`: как проверять находки, исправлять подтверждённые Blocker/Major с регресс-тестами, аргументированно отклонять неверные и не застревать в бесконечном цикле ревью.
- `a11y-audit` — доступность: семантика, клавиатура/фокус, формы, ARIA, контраст, motion, WCAG 2.2 (target size 24px, focus appearance/not obscured, dragging alternatives, redundant entry, accessible authentication).
- `ui-verification` — проверка UI в реальном браузере: desktop/tablet/mobile скриншоты, клавиатура и фокус, все состояния, console/network, axe (включая incomplete contrast), Core Web Vitals smoke, персистентность и визуальная полировка. Референс `browser-recipes.md`: Playwright-скрипты для скриншотов, ошибок, axe, фокуса, сбоя storage, reduced-motion и LCP/CLS.
- `perf-audit` — производительность: Core Web Vitals (LCP ≤ 2.5s, CLS ≤ 0.1, INP ≤ 200ms), React Profiler и ререндеры, бандл, изображения, шрифты, waterfalls, long tasks.
- `design-to-code` — макет (Pencil/Figma/скриншот) → токены → компоненты → состояния → визуальная сверка.
- `readability-first` — читаемый код и мощная архитектура: осмысленные имена, ранние возвраты, разделение UI / бизнес-логики / данных / состояния / утилит, один смысл на файл, адаптация к существующим конвенциям, инкрементальный рефакторинг и обязательный self-review. Референсы: принципы, React-паттерны, рефакторинг легаси, примеры «плохо → хорошо».
- `refactoring` — поведенчески-сохраняющий рефакторинг и миграции: инварианты и baseline, characterization-тесты до перемещения кода, маленькие проверяемые шаги, сохранение публичных контрактов, остановка при изменении поведения, финальные reviewer/verifier. Референс `characterization-tests.md`: где и как фиксировать текущее поведение pure rules, UI, API/storage и e2e с примерами.
- `fsd-architecture` — Feature-Sliced Design v2.1: слои `app → pages → widgets → features → entities → shared`, слайсы, сегменты `ui/api/model/lib/config`, правило импортов, публичный API через `index.ts` без `export *`, стратегии cross-imports и `@x`, инкрементальная миграция. **Обязателен только вместе с `readability-first`**: FSD задаёт, где лежит код и какие импорты разрешены, `readability-first` — как этот код написан внутри модуля; в скилле есть таблица соответствия и правила разрешения кажущихся конфликтов.
- `testing-strategy` — тесты по уровням (unit → hook → component → page → e2e), поведенческие тесты через RTL, MSW для сети, Playwright для критических сценариев, фабрики данных, детерминизм и борьба с флаки, regression-test-first. Референс: рецепты и настройка Vitest/RTL/MSW/Playwright.
- `type-safety` — типы как контракт: без `any`/`as`/`@ts-ignore`, discriminated unions для состояний, exhaustive-проверки, валидация внешних данных (Zod/Valibot) на границах API/env/storage/URL, типизированные хуки, компоненты и ошибки, безопасное ужесточение tsconfig. Референс: TypeScript-паттерны.
- `frontend-security` — XSS и санитизация, безопасные URL и редиректы, секреты и публичные env (`VITE_*`/`NEXT_PUBLIC_*`), хранение токенов, авторизация только на сервере, CSRF/CORS, third-party/iframe, загрузки файлов, зависимости, заголовки безопасности, PII в логах. Референс: чек-лист и безопасные паттерны.
- `state-and-data` — где живёт состояние (server / URL / form / local / global / derived), query-слой, кеш и инвалидация, гонки и отмена, optimistic updates с rollback, URL-фильтры, границы context/store, привязка к FSD `model/` и `api/`. Референс: паттерны данных и состояния.
- `forms-validation` — схемы как источник истины, валидация и тайминг, маппинг серверных ошибок, submit/pending/двойная отправка, доступность полей и error summary, динамические поля, multi-step мастера, черновики. Референс: рецепты форм.
- `error-handling-observability` — классификация ошибок, error boundaries и fallback UI, typed `ApiError`, безопасные retry с backoff, отмена запросов, error tracking без PII, typed analytics-события, feature flags и graceful degradation. Референс: паттерны ошибок и наблюдаемости.
- `quality-gates` — скрипты проверок, строгий TypeScript, линтер/форматтер, pre-commit, CI с frozen lockfile и раздельными гейтами, e2e/a11y/bundle-бюджеты, Dependabot/Renovate и безопасные обновления зависимостей. Референс: CI и тулинг.
- `codebase-audit` — аудит существующего проекта: baseline-команды, инвентаризация, оценка по всем измерениям, приоритизация P0–P3 с `file:line` и доказательствами, quick wins и фазированный план. Референс: шаблон отчёта и чек-листы.
- `design-system` — токены и темы, API примитивов (`variant`/`size`, композиция вместо boolean-взрыва), доступность внутри примитивов, Storybook-истории и visual regression, версионирование и депрекация. Референс: гайдлайны компонентов.
- `seo-and-i18n` — SEO публичных страниц (crawlability, title/description/canonical/OG, sitemap/robots, JSON-LD, hreflang, noindex-гигиена) и i18n (локальные маршруты, каталоги сообщений, ICU-плюрализация, `Intl`-форматирование, RTL, локализованные метаданные). Референс: SEO/i18n-паттерны.
- `nextjs-app-router` — границы Server/Client Components, `'use client'` на минимальных листьях, загрузка и кеширование данных, Server Actions с валидацией и авторизацией, Route Handlers, `loading`/`error`/`not-found`, metadata, streaming, изображения/шрифты и совместимая с FSD раскладка. Референс: паттерны App Router.

## Модель: deepseek-v4.1-flash

Политика сетапа — использовать `opencode-go/deepseek-v4.1-flash` для всех ролей: основной агент, планировщик, `reviewer`, `verifier`, `explore` и любые субагенты. Модель не зашита в файлы кита, чтобы командные репозитории оставались переносимыми, но в личном или рабочем проекте её можно закрепить в `.opencode/opencode.jsonc`:

```jsonc
{
  "model": "opencode-go/deepseek-v4.1-flash"
}
```

Субагенты без собственного `model` наследуют модель сессии, поэтому `reviewer` и `verifier` тоже работают на `deepseek-v4.1-flash` — в чистом контексте. Это не кросс-семейное ревью, но свежий контекст всё равно ловит ошибки, пропущенные автором при self-review, и по результатам экспериментов такой авто-ревьюер реально улучшал итоговый код. Если когда-нибудь захочешь усилить — можно добавить вторую модель только для `reviewer`/`verifier`, но по умолчанию используется одна `deepseek-v4.1-flash`.

**Приватность.** Для командного и клиентского кода используй модели с 0-day retention. `DeepSeek V4.1 Flash 1214` в OpenCode Go заявлен с 0-day retention (ZDR-соглашение DeepSeek продлевается ежемесячно — сверяйся с актуальными условиями провайдера). Бесплатные и contributor-модели, которые могут обучаться на запросах, — только для пет-проектов.

**MCP.** В проектный конфиг клади только то, что полезно команде и не привязано к твоей машине (например, Playwright MCP). Локальные пути вроде `/Applications/...` в общий репозиторий не коммить. Pencil/Figma MCP подключай в личных проектах или через локальные, не коммитируемые настройки.

## Три контекста

- **Команда:** коммить `AGENTS.md` и `.opencode/` после согласования; модели не пинить; `/review` дополняет человеческое ревью, а не заменяет его; PR маленькие, CI обязателен.
- **Фриланс:** в личном репо можно закрепить Go-модели с 0-day retention; `/spec` — для объёма и оценки; Definition of Done и `/pr` — для предсказуемой сдачи; скриншоты/замеры — в отчёт.
- **Петы:** полигон для новых моделей, скиллов и стека; раз в неделю `/retro` и правки кита в `my-ai-setup`.

## Обновление кита в проектах

`my-ai-setup` — источник правды. После изменения файлов в `kit/` подними `version` в `package.json` и в проекте выполни:

```bash
ai-kit sync /path/to/project
ai-kit sync /path/to/project --refresh-agents   # обновить только блок правил кита в AGENTS.md
```

Правила:

- `AGENTS.md` принадлежит проекту: `sync` и `init --force` его **никогда не перезаписывают**.
- `sync --refresh-agents` обновляет только блок между маркерами `<!-- ai-kit:rules:start -->` / `<!-- ai-kit:rules:end -->` из свежего шаблона; `Project map`, команды и пометки проекта вне маркеров сохраняются. Если маркеров нет — команда честно попросит смержить шаблон вручную.
- Файл под `.opencode/`, который не менялся локально с прошлого sync, обновляется до новой версии кита.
- Файл, изменённый локально, получает статус `conflict`, остаётся нетронутым, команда выходит с кодом `1`. Осознанно перезаписать — `ai-kit sync <target> --force`.
- Удалённый в проекте файл кита восстанавливается; файл, убранный из кита, из манифеста исчезает, но на диске остаётся.
- Профиль (`full`/`core`) фиксируется в манифесте; `sync` обновляет только файлы выбранного профиля. Сменить профиль — `ai-kit init <target> --profile <name>` (недостающие файлы добавятся, существующие не пострадают).
- `.opencode/docs/**` — проектные шаблоны: устанавливаются один раз при `init`, `sync` их не трогает и не считает конфликтами. Новые шаблоны доков можно добрать повторным `init` (существующие файлы не перезаписываются, статус `kept`).
- Без манифеста `sync` подскажет сначала выполнить `init`.

## Проверка здоровья проекта: `ai-kit doctor`

```bash
ai-kit doctor /path/to/project
ai-kit doctor /path/to/project --json     # машиночитаемый отчёт
ai-kit doctor /path/to/project --strict   # exit 1 даже из-за предупреждений
```

Доктор проверяет: манифест, актуальность версии кита, валидность профиля, целостность managed-файлов (пропавшие — `fail`, локально изменённые — `warn`), наличие `AGENTS.md`, актуальность блока правил и заполненность `Project map`, заполненность доков (`architecture`, `conventions`, `design-system`, `testing`), скрипты `typecheck`/`lint`/`test`/`build`, `strict` в TypeScript (включая solution-style `references`), git-репозиторий, CI-конфиг и **agent-security** — статический скан `AGENTS.md`/`.opencode` на секреты, prompt-override/опасные shell-паттерны и локальные абсолютные пути. Провалы дают exit 1, предупреждения — exit 0 (кроме `--strict`).

## Разработка

```bash
npm test              # node --test tests/*.test.mjs
node bin/ai-kit.mjs --help
```

Структура репозитория:

- `kit/` — то, что устанавливается в проекты (`AGENTS.md.template`, `profiles.json`, `.opencode/`).
- `templates/react-vite/` — стартовый шаблон проекта (`project/` + стартовые `docs/`).
- `eval/` — воспроизводимый A/B-раннер и промпты задач (`node eval/run.mjs --task eval/tasks/quick-notes-vague.md --out <dir>`), см. `eval/README.md`.
- `lib/detect.mjs` — определение стека, пакетного менеджера и команд проверок.
- `lib/render.mjs` — рендер `AGENTS.md` из шаблона и профиля проекта.
- `lib/kit.mjs` — список файлов кита и хэши.
- `lib/profiles.mjs` — профили установки (`full`/`core`).
- `lib/agents.mjs` — обновление блока правил в `AGENTS.md` по маркерам.
- `lib/doctor.mjs` — диагностика здоровья проекта (`ai-kit doctor`).
- `lib/create.mjs` — генерация нового проекта из шаблона (`ai-kit create`).
- `lib/install.mjs` — `init`/`sync`, манифест, политика конфликтов.
- `bin/ai-kit.mjs` — CLI.
- `CHANGELOG.md` — история версий кита.
- `docs/superpowers/` — дизайн-док и план реализации.

## Принципы качества

Кит не делает модель умнее — он не даёт ей халтурить: спека до кода, маленькие диффы, обязательные проверки из `AGENTS.md`, кросс-модельное ревью, чек-лист Definition of Done, разбор ошибок через `/retro`. Финальное правило простое: **не мерджу то, что не могу объяснить строку за строкой**.
