# План: управление профилем пользователя и обработка корневого маршрута

## Контекст

Промпт `.claude/prompts/2026-07-13-18-20-fixes.md` требует:
1. Защитить все существующие страницы, требующие аутентификации (редирект на `/login`, если нет
   токена), единым переиспользуемым механизмом вместо разрозненных проверок.
2. Добавить в сайдбар дашборда ссылку «Profile» на страницу редактирования профиля.
3. Реализовать страницу профиля: просмотр/изменение имени и email (с обязательным подтверждением
   текущим паролем на бэкенде), и отдельную секцию смены пароля.
4. Починить `/`: редирект на `/dashboard` для залогиненных, на `/login` для остальных (раньше там
   был статический scaffold со списком `/expenses`).

Референсы: `apps/api/src/categories/` (CQRS commands/handlers, `409 ConflictException` на
уникальность), `apps/api/src/auth/auth.service.ts` (bcrypt-паттерн хеширования/сравнения пароля),
`apps/web/features/auth/` (zod-схема + `postJson` + `react-hook-form`).

## Backend: `apps/api/src/users/`

- `dto/update-profile.dto.ts`, `dto/change-password.dto.ts` — class-validator, `currentPassword`
  обязателен в обоих.
- `commands/update-profile.command.ts` + `handlers/update-profile.handler.ts`: проверяет
  `bcrypt.compare(currentPassword, user.passwordHash)` (`401` при неверном), проверяет уникальность
  нового email через `findByEmail` (`409` при конфликте), обновляет через новый
  `UsersRepository.update`.
- `commands/change-password.command.ts` + `handlers/change-password.handler.ts`: `400` при
  `newPassword !== confirmNewPassword`, `401` при неверном `currentPassword`, иначе перехеширует
  (`SALT_ROUNDS = 10`, как в `AuthService`).
- `users.controller.ts` (новый) — `PATCH /users/me`, `PATCH /users/me/password`, оба за
  `JwtAuthGuard`.
- `users.module.ts` — зарегистрированы контроллер и оба новых handler'а.

## Frontend: FSD

- **`entities/session/lib/use-require-auth.ts`** — общий хук `useRequireAuth()`: читает
  `getToken()` в эффекте, редиректит на `/login`, если пусто, иначе возвращает токен. Заменяет
  инлайновую проверку, ранее продублированную только в `Dashboard`; теперь также используется в
  `ProfilePage` — единая точка защиты страниц.
- **`shared/lib/api.ts`** — добавлен `patchJson` (авторизованный PATCH, зеркалит `postJson`/`getJson`).
- **`widgets/sidebar/`** (новый, общий для дашборда и профиля) — `ui/user-profile.tsx`,
  `ui/nav-menu.tsx` (добавлена ссылка «Profile» → `/profile`), `ui/sidebar.tsx` композиция,
  `index.ts`. Вынесен из `widgets/dashboard`, чтобы не дублировать между двумя виджетами.
- **`widgets/dashboard/ui/dashboard.tsx`** — рефакторинг: использует `useRequireAuth()` и
  `<Sidebar user={user} />` вместо старого инлайн-эффекта и локальных `user-profile.tsx`/
  `nav-menu.tsx` (удалены).
- **`features/profile/`** (новый) — `model/update-profile-schema.ts`,
  `model/change-password-schema.ts` (zod, `.refine()` на совпадение паролей, как в
  `register-schema.ts`), `api/update-profile.ts` (`PATCH /users/me`), `api/change-password.ts`
  (`PATCH /users/me/password`), `ui/update-profile-form.tsx` (предзаполнена текущим
  именем/email, поле `currentPassword`, показывает `ApiError.message` из 401/409),
  `ui/change-password-form.tsx` (три поля, аналогичная обработка ошибок), `index.ts`.
- **`widgets/profile/ui/profile-page.tsx`** (новый) — тот же layout, что и дашборд (`Sidebar` +
  main), грузит текущего пользователя через `useRequireAuth()` + `getCurrentUser`, рендерит обе
  формы; при успешном обновлении профиля поднимает нового пользователя в свой стейт, чтобы
  `Sidebar` сразу отразил новое имя/email без повторного запроса.
- **`app/profile/page.tsx`** — рендерит `<ProfilePage />`.
- **`app/page.tsx`** — переписан в клиентский компонент: `router.replace(getToken() ? '/dashboard'
  : '/login')` в `useEffect`; старый scaffold со списком `/expenses` удалён.

## Проверка (verification)

- `npm run build` и `npm run lint` — чисто по всем workspace.
- Backend через curl: `PATCH /users/me` с неверным паролем → `401`; с верным → `200` и обновлённые
  поля; смена email на уже занятый → `409`; `PATCH /users/me/password` с несовпадающим
  подтверждением → `400`; с верным текущим паролем → `200 {"success":true}`, залогинен новым
  паролем.
- Frontend через headless-Chrome (CDP): `/` без токена → `/login`, с токеном → `/dashboard`;
  `/profile` без токена → `/login`; форма профиля — неверный пароль показывает inline-ошибку без
  изменения сайдбара, верный пароль обновляет сайдбар (имя) сразу и очищает поле пароля.

## Результат реализации

Все пункты выполнены и подтверждены сквозной проверкой (curl по API + headless-Chrome через CDP):

- **Backend**: `PATCH /users/me` и `PATCH /users/me/password` работают согласно спецификации —
  проверены неверный текущий пароль (`401`), конфликт email (`409`), несовпадение
  `newPassword`/`confirmNewPassword` (`400`), успешное обновление профиля и успешная смена пароля
  с последующим логином новым паролем.
- **Защита страниц**: единый хук `useRequireAuth()` защищает и `/dashboard`, и `/profile` —
  переход без токена на любую из них редиректит на `/login`.
- **Корневой маршрут**: `/` редиректит на `/dashboard` (есть токен) или `/login` (нет токена);
  старый scaffold со списком `/expenses` удалён.
- **UI профиля**: сайдбар с новой ссылкой «Profile», форма редактирования профиля (предзаполнена,
  требует текущий пароль, показывает ошибки 401/409 инлайн) и форма смены пароля — обе проверены
  визуально через скриншоты (в т.ч. живое обновление сайдбара после успешного сохранения имени).
- `npm run build` и `npm run lint` проходят чисто по всем workspace.

Работа сделана в ветке `feat/dashboard-page`, изменения не закоммичены.

## Code review и фиксы (2026-07-14)

Полное ревью диффа (безопасность, качество, паттерны, FSD) выявило два значимых пункта — оба
исправлены:

1. **FSD-нарушение: sideways-импорт `widgets → widgets`.** `widgets/dashboard` и `widgets/profile`
   импортировали `Sidebar` из `widgets/sidebar` напрямую — виджеты одного слоя не должны знать друг
   о друге. Исправлено превращением `Sidebar` в полностью самодостаточный виджет: он сам вызывает
   `useRequireAuth()` и `entities/user#getCurrentUser`, без пропса `user`. Композиция `<Sidebar />`
   + `<Dashboard />` / `<ProfilePage />` перенесена на уровень `app/dashboard/page.tsx` и
   `app/profile/page.tsx` (общий `flex-col md:flex-row` контейнер тоже переехал туда). Побочный
   эффект: `Dashboard` больше не делает свой отдельный запрос `GET /auth/me` (он был нужен только
   для сайдбара) — на один запрос меньше при загрузке дашборда. Осознанный компромисс: после
   сохранения имени на `/profile` сайдбар в той же сессии страницы больше не обновляется мгновенно
   (обновится при следующей навигации/рефетче) — цена за развязку виджетов.
2. **Email-change race → потенциальный 500 вместо 409.** `UpdateProfileHandler` проверял
   уникальность email только через `findByEmail` до записи — при гонке двух параллельных запросов
   на один и тот же новый email оба могли пройти проверку до того, как первый закоммитится. Добавлен
   `try/catch` вокруг `usersRepository.update` с проверкой `Prisma.PrismaClientKnownRequestError` /
   `P2002` → `409 ConflictException`, по аналогии с обработкой `P2003` в
   `delete-category.handler.ts`. Проверено намеренной гонкой (два параллельных `curl` на один email):
   один запрос — `200`, второй — корректный `409` (не `500`).

Проверено: `npm run build`/`npm run lint` чисто; grep подтвердил отсутствие sideways-импортов между
`widgets/*`; headless-Chrome (CDP) — `/dashboard` и `/profile` рендерятся идентично прежнему виду,
guard по-прежнему редиректит на `/login` без токена на обеих страницах.
