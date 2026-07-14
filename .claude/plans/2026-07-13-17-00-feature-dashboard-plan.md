# План: страница Dashboard после аутентификации

## Контекст

Промпт `.claude/prompts/2026-07-13-17-00-dashboard.md` требует создать страницу дашборда,
показываемую после успешной аутентификации. На ней: виджет профиля (имя, e-mail),
навигационное меню (Transactions, Categories) и основной контент — первые 10 последних
транзакций с пагинацией.

Сейчас в проекте этого нет:
- `GET /transactions` возвращает **голый массив** без пагинации (сортировка `date desc`).
- На фронтенде **нет** дашборда, нет `getJson`/авторизованного fetch (токен сохраняется при
  логине, но никуда не отправляется), нет защиты роутов. После логина/регистрации формы делают
  `router.push('/')`.

Решения, согласованные с пользователем:
- **Сортировка**: `date desc` (сохраняем текущее индексируемое поведение, `@@index([userId, date])`).
- **Редиректы**: login-form → `/dashboard`; register-form → `/login`.
- **Формат ответа**: envelope `{ data, page, limit, total, totalPages }`.

Референс-паттерны: backend — `apps/api/src/transactions/` и `TransactionSummaryDto`
(числовые query-параметры через `@Type(() => Number)`); frontend — FSD-слой `features/auth`
(model→api→ui + `index.ts`).

---

## Backend: пагинация в `GET /transactions`

Все файлы под `apps/api/src/transactions/`.

1. **`dto/list-transactions.dto.ts`** — добавить пагинацию (паттерн из `dto/transaction-summary.dto.ts`):
   ```ts
   @IsOptional() @Type(() => Number) @IsInt() @Min(1)
   page?: number = 1;

   @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100)
   limit?: number = 10;
   ```
   Импортировать `Type` из `class-transformer`, `IsInt/Min/Max` из `class-validator`.
   `transform: true` уже включён в глобальном `ValidationPipe` (`main.ts`), дефолты сработают.

2. **`queries/get-transactions.query.ts`** — добавить `page?`, `limit?` в конструктор.

3. **`transactions.repository.ts`** — расширить `TransactionFilters` (`page`, `limit`) и `findAllByUser`:
   считать `skip = (page-1)*limit`, `take = limit`, и вернуть `{ data, total }` через один
   `this.prisma.$transaction([findMany(...), count({ where })])`. `orderBy` оставить `{ date: 'desc' }`
   (для устойчивой пагинации можно вторичный ключ `[{ date: 'desc' }, { createdAt: 'desc' }]`).
   Единственный вызывающий `findAllByUser` — `get-transactions.handler.ts`, других потребителей нет.

4. **`queries/handlers/get-transactions.handler.ts`** — собрать envelope (бизнес-логика в хендлере):
   ```ts
   const page = query.page ?? 1; const limit = query.limit ?? 10;
   const { data, total } = await repo.findAllByUser(userId, { ...filters, page, limit });
   return { data, page, limit, total, totalPages: Math.ceil(total / limit) };
   ```

5. **`transactions.controller.ts`** — передать `query.page`, `query.limit` в `GetTransactionsQuery`.

Порядок роутов (`summary` до `:id`) не трогаем.

---

## Frontend: страница Dashboard (FSD)

Все пути относительно `apps/web/`.

1. **`shared/lib/api.ts`** — добавить `getJson<T>(path, token?)`, зеркаля обработку ошибок `postJson`
   (та же `ApiError`). Заголовок `Authorization: Bearer ${token}` при наличии токена, `cache: 'no-store'`.
   Токен передаётся аргументом (слой `shared` не может импортировать вверх из `entities/session`).

2. **`entities/user/`** (новый слайс):
   - `model/types.ts`: `export type User = { userId: string; email: string; name: string }` (форма `GET /auth/me`).
   - `api/get-current-user.ts`: `getCurrentUser(token) => getJson<User>('/auth/me', token)`.
   - `index.ts`: публичный API.

3. **`entities/transaction/`** (новый слайс):
   - `model/types.ts`: типы `Transaction` (`amount: string` — Decimal сериализуется строкой, `date`,
     `type`, `description`, вложенная `category`) и `PaginatedTransactions`
     (`{ data: Transaction[]; page; limit; total; totalPages }`).
   - `api/get-transactions.ts`: `getTransactions(token, { page, limit }) =>
     getJson<PaginatedTransactions>('/transactions?page=..&limit=..', token)`.
   - `index.ts`.

4. **`widgets/dashboard/`** (новый слой `widgets/`, первый виджет):
   - `ui/dashboard.tsx` (`'use client'`) — оркестратор:
     - Guard: в `useEffect` читаем `getToken()` из `@/entities/session`; если пусто — `router.replace('/login')`.
     - Загрузка `getCurrentUser(token)` и `getTransactions(token, { page, limit: 10 })`;
       состояние `page`, `data`, `loading`, `error`.
     - Композиция под-компонентов ниже.
   - `ui/user-profile.tsx` — `Card` с именем и e-mail (виджет профиля).
   - `ui/nav-menu.tsx` — ссылки `next/link` «Transactions» → `/transactions`, «Categories» → `/categories`
     (роуты-заглушки, пока могут 404 — это отдельная будущая работа; в рамках задачи только навигация).
   - `ui/transaction-list.tsx` — список строк (div-ы + Tailwind, **без** shadcn Table, чтобы не тянуть
     новых компонентов): дата, категория (имя/цвет), тип, сумма, описание.
   - `ui/pagination.tsx` — кнопки `Button` Prev/Next (Prev disabled на 1-й, Next disabled на последней),
     подпись «Page X of totalPages»; смена страницы → перезапрос.
   - `index.ts`: `export { Dashboard }`.
   Виджет-слой вправе импортировать из `entities/*`, `features/*`, `shared/*`.

5. **`app/dashboard/page.tsx`** (новый роут) — рендерит `<Dashboard />` из `@/widgets/dashboard`.

6. **Редиректы**:
   - `features/auth/ui/login-form.tsx`: `router.push('/')` → `router.push('/dashboard')`.
   - `features/auth/ui/register-form.tsx`: `router.push('/')` → `router.push('/login')`.

Переиспользуем: `shared/ui/card`, `shared/ui/button`, существующий `ApiError`, `entities/session`.
Новых библиотек и shadcn-компонентов не добавляем.

---

## Документация

- **CLAUDE.md**: envelope-ответ `GET /transactions` (пагинация `page`/`limit`); `getJson` +
  `Authorization: Bearer` в `shared/lib/api.ts`; новые слайсы `entities/user`,
  `entities/transaction`, первый `widgets/dashboard`; клиентский auth-guard; новые редиректы форм.
- **README.md**: упомянуть страницу дашборда и пагинацию, если там описаны фичи/маршруты.
- Сохранить копию плана в проектный путь `.claude/plans/2026-07-13-17-00-feature-dashboard-plan.md`
  (конвенция из промпта) на этапе реализации.

---

## Проверка (verification)

1. `npm run build` — сборка всех воркспейсов проходит.
2. `npm run lint` — линт без ошибок.
3. E2E вручную: `npm run db:up`, `npm run dev`; зарегистрироваться → редирект на `/login`;
   войти → редирект на `/dashboard`; убедиться, что видны профиль (имя, e-mail), меню (Transactions,
   Categories), до 10 последних транзакций (`date desc`) и работают Prev/Next.
4. API напрямую (Swagger `http://localhost:3001/api/docs` или curl с Bearer):
   `GET /api/transactions?page=1&limit=10` возвращает `{ data, page, limit, total, totalPages }`;
   проверить `page=2`, граничные `limit`.
5. Guard: открыть `/dashboard` без токена → редирект на `/login`.

## Результат реализации

Все пункты плана выполнены и проверены end-to-end (curl по API + headless-Chrome через CDP для
фронтенда): пагинация `GET /transactions` работает (проверено 15 транзакций → страницы 1/2,
границы `limit`/`page`), guard редиректит на `/login` без токена, дашборд после логина показывает
профиль, меню и список транзакций с рабочей пагинацией Prev/Next. `npm run build` и `npm run lint`
проходят чисто.

## Доработка: `.claude/prompts/2026-07-13-18-10-dashboard-fixes.md`

По итогам этого промпта дашборд получил production-вид и пагинация была доработана:

- **Пагинация**: query-параметр `limit` переименован в `size` (`page`/`size`, default `size=10`,
  cap 100). Ответ `GET /transactions` теперь оборачивает метаданные в `meta`:
  `{ data, meta: { page, size, total, totalPages } }` вместо плоских полей — везде по цепочке
  (`ListTransactionsDto` → `GetTransactionsQuery` → `TransactionsRepository` → `GetTransactionsHandler`
  → `TransactionsController`).
- **Layout**: `widgets/dashboard/ui/dashboard.tsx` переписан на sidebar (~25%, `md:w-1/4`) + основная
  область, `flex-col md:flex-row`, стек в один столбец ниже `md`. Сайдбар: `UserProfile` + `NavMenu`
  (теперь вертикальный список, не горизонтальный). Основная область: заголовок «Expense Tracker
  Dashboard», `ui/summary-cards.tsx` (Income/Expense/Balance, три `Card` в `grid sm:grid-cols-3`) и
  карточка «Recent transactions» с существующими `TransactionList`/`Pagination` внутри.
- **Новое**: `entities/transaction/api/get-transactions-summary.ts` — вызывает существующий
  `GET /transactions/summary?month=&year=` (без изменений на бэкенде) для текущего календарного
  месяца; тип `TransactionsSummary` в `entities/transaction/model/types.ts`.
- Переиспользованы существующие компоненты (`Card`, `Button`) — новых shadcn-компонентов не
  добавлено, бэкенд-бизнес-логика (кроме пагинации) не тронута.
- Проверено: `npm run build`/`npm run lint` чисто; E2E через headless-Chrome (CDP) — desktop-скриншот
  (sidebar 25% + summary cards + список + пагинация) и mobile-viewport 390px (стек в один столбец).
