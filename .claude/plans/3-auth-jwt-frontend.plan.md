# План: страница аутентификации фронтенда (login) + shadcn/ui + FSD

## Контекст

Бэкенд-аутентификация уже готова: JWT, `AuthModule`, CQRS, защищённые эндпоинты.
Нужно реализовать фронтенд-флоу входа. Из прочтения кода установлено:

- **Контракт логина:** `POST /api/auth/login` → HTTP 200, тело `{ email, password }`,
  ответ `{ accessToken, user: { id, name, email } }`. Неверные данные → `401 { message: "Invalid credentials" }`.
  Токен приходит **в теле JSON**, cookie бэкенд сейчас не ставит (`apps/api/src/auth/auth.controller.ts`, `auth.service.ts`).
- **Фронтенд:** Next.js 15 (App Router) + React 19 + **Tailwind v4**, alias `@/*` → `./*`
  (`apps/web/tsconfig.json`). shadcn/ui и библиотек форм ещё нет. `apps/web/app/globals.css`
  использует простые `--background/--foreground` — shadcn их заменит.
- **API URL:** `NEXT_PUBLIC_API_URL=http://localhost:3001/api` (`apps/web/.env.local`).

**Решения пользователя:** токен → **localStorage**; FSD-слои в корне `apps/web/` (папка `app/`
остаётся); валидация → **react-hook-form + zod**.

## Целевая структура (FSD в корне `apps/web/`)

Next `app/` = слой роутинга (играет роль FSD `app`/`pages`). Прикладные слои — рядом, в корне.
Правило импортов: слой импортирует только из слоёв ниже (`app → widgets → features → entities → shared`),
между слайсами — только через `index.ts` (public API).

```
apps/web/
  components.json                 # конфиг shadcn (алиасы указывают в shared/)
  app/
    layout.tsx                    # без изменений (при желании — Toaster)
    page.tsx                      # без изменений
    login/page.tsx                # тонкий роут → рендерит <LoginForm/>
    globals.css                   # перегенерится shadcn (theme-токены)
  shared/
    ui/                           # shadcn-компоненты: button, input, label, card, form
    lib/
      utils.ts                    # cn() (создаёт shadcn)
      api.ts                      # API_URL + обёртка fetch, единая обработка ошибок
  entities/
    session/
      lib/token-storage.ts        # getToken/setToken/clearToken над localStorage
      index.ts
  features/
    auth/
      model/login-schema.ts       # zod-схема + тип LoginValues
      api/login.ts                # POST /auth/login → { accessToken, user } | throw
      ui/login-form.tsx           # 'use client' форма на RHF + zodResolver
      index.ts
```

## Шаги реализации

**1. Установка и конфигурация shadcn/ui** (из `apps/web`)
- `npx shadcn@latest init` (Tailwind v4 определится автоматически; base color — Neutral,
  CSS-переменные — да, CSS-файл — `app/globals.css`).
- В `components.json` переопределить алиасы под FSD:
  `ui`/`components` → `@/shared/ui`, `utils` → `@/shared/lib/utils`, `lib` → `@/shared/lib`.
- Добавить компоненты: `npx shadcn@latest add button input label card form`
  (пакет `form` подтянет `react-hook-form`, `zod`, `@hookform/resolvers`).
- React 19: при конфликте peer-зависимостей использовать `--legacy-peer-deps`.
  Зависимости попадут в `apps/web/package.json` (workspaces хойстят в корневой `node_modules`).
- Проверить, что перегенерированный `globals.css` сохранил light/dark; лишние старые
  `--background/--foreground` убрать/слить.

**2. `shared/lib/api.ts`** — экспорт `API_URL` (из `NEXT_PUBLIC_API_URL` с фолбэком),
маленький хелпер `postJson()` для POST + разбор ошибки (читать `message` из ответа, иначе generic).

**3. `entities/session`** — `token-storage.ts`: `getToken()/setToken(t)/clearToken()`
над `localStorage` с гардом `typeof window !== 'undefined'`, ключ напр. `access_token`.
`index.ts` реэкспортирует их (public API слайса).

**4. `features/auth`**
- `model/login-schema.ts`: zod-схема `{ email: z.string().email(), password: z.string().min(1) }`
  + `type LoginValues = z.infer<...>`.
- `api/login.ts`: `login(values)` → `postJson('/auth/login', values)`, возвращает `{ accessToken, user }`,
  бросает ошибку с сообщением при !ok.
- `ui/login-form.tsx` (`'use client'`): `useForm<LoginValues>({ resolver: zodResolver(schema) })`,
  поля email/password через shadcn `Form`/`FormField`/`Input`, кнопка submit с disabled/loading.
  `onSubmit`: вызвать `login()`, при успехе — `setToken(accessToken)` (из `entities/session`) и
  `router.push('/')`; при ошибке — показать сообщение (inline-alert или `form.setError`).
- `index.ts`: экспорт `LoginForm`.

**5. `app/login/page.tsx`** — серверный тонкий роут, рендерит `<LoginForm/>` в центрированной
`Card` (shadcn), заголовок «Sign in».

**6. Документация в `CLAUDE.md`** (на английском, по правилу проекта) — новый раздел
«Frontend architecture (FSD)»: слои и правило импортов, где живут shadcn-компоненты (`shared/ui`),
алиасы, флоу логина и хранение токена (localStorage) с краткой заметкой о компромиссах
(localStorage — просто, но уязвим к XSS; httpOnly-cookie — безопаснее, но требует изменений бэкенда;
memory — эфемерно).

## Хранение токена — выбор и компромиссы (для протокола)

Выбран **localStorage** (по решению пользователя): просто, без изменений бэкенда, токен
прикрепляется вручную как `Authorization: Bearer`. Минус — уязвимость к XSS. Альтернативы
(httpOnly-cookie — безопаснее, нужна доработка бэкенда/CORS/CSRF; memory/Context — теряется при
refresh) задокументированы в CLAUDE.md для сравнения с курсом.

## Проверка (end-to-end)

1. `npm run db:up` и при необходимости `npm run db:migrate`; создать пользователя через
   `POST /api/auth/register` (если ещё нет).
2. `npm run dev` (api + web). Открыть `http://localhost:3000/login`.
3. Неверные данные → отображается «Invalid credentials», редиректа нет.
4. Верные данные → в `localStorage` появляется `access_token`, редирект на `/`.
5. Клиентская валидация: пустой/невалидный email и пустой пароль блокируют submit с сообщениями.
6. `npm run lint` и `npm run build` (workspace web) проходят.
