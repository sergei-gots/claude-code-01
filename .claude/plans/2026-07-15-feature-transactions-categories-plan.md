# План: страницы Transactions и Categories, CRUD-действия

## Контекст

Пользователь запросил: страница `/transactions` (сейчас 404) с пагинированным списком транзакций
(сортировка по дате desc, как на дашборде), страница `/categories` (сейчас 404) со списком
категорий; кнопка «Add Transaction» на дашборде и на странице Transactions; кнопка «Add Category»,
а также «Edit selected»/«Remove (selected) category» на странице Categories.

Уточнения у пользователя (через AskUserQuestion):
- **Формы**: отдельные страницы (`/transactions/new`, `/categories/new`, `/categories/:id/edit`),
  не модалки — проще, без новых зависимостей, соответствует стилю `/login`/`/register`.
- **Выбор категории**: клик по строке выбирает её (одиночный select в локальном стейте), кнопки
  Edit/Remove в тулбаре активны только когда что-то выбрано.
- **Удаление**: подтверждение перед вызовом DELETE.

Бэкенд не менялся — весь необходимый CRUD (`categories`, `transactions`) уже существовал.

## Реализация

### Рефакторинг перед началом (чтобы не повторить FSD-ошибку с Sidebar)

`TransactionList` и `Pagination` были локальными для `widgets/dashboard`, но нужны также
`widgets/transactions`. Виджет не может импортировать другой виджет (FSD), а сделать их
самодостаточными (как Sidebar) нельзя — это чисто презентационные компоненты, получающие данные
через пропсы. Поэтому:
- `TransactionList` → `entities/transaction/ui/transaction-list.tsx` (сущность имеет право на
  собственный UI для рендера своего домена — стандартный FSD-паттерн).
- `Pagination` → `shared/ui/pagination.tsx` (полностью generic компонент, не завязан на
  transactions).

### Новые слайсы (frontend)

- **`entities/category`**: типы `Category`/`CategoryInput`, API `getCategories`,
  `getCategoryById`, `createCategory`, `updateCategory`, `deleteCategory`. `entities/transaction`
  теперь импортирует `Category` оттуда (легитимный cross-entity импорт — Transaction реально
  вложенно содержит Category).
- **`entities/transaction`** (доп.): `CreateTransactionInput`, `createTransaction`.
- **`shared/lib/api.ts`** (доп.): `deleteRequest` (обрабатывает `204 No Content` без тела);
  `postJson` получил опциональный `token`-параметр (был нужен только для login/register без токена).
- **`shared/ui/select.tsx`**: нативный `<select>`, стилизованный как `Input` (shadcn Select не
  устанавливался — нет такой необходимости для двух простых dropdown'ов).
- **`features/transactions`**: `create-transaction-schema.ts` (zod) + `create-transaction-form.tsx`
  (amount/type/date/category/description; категория подтягивается через `getCategories`; если
  категорий нет — подсказка со ссылкой на `/categories/new` вместо пустого select).
- **`features/categories`**: `category-schema.ts` + `category-form.tsx` — один компонент на
  create/edit, режим определяется наличием пропса `category` (edit → `PATCH`, create → `POST`).
  Цвет — нативный `<input type="color">` (всегда валидный `#rrggbb`), иконка — обычный текстовый
  `Input` (нет icon-picker, поле остаётся произвольной строкой).
- **`widgets/transactions`**: `TransactionsPage` (список + пагинация + «Add Transaction»),
  `NewTransactionPage` (обёртка формы создания).
- **`widgets/categories`**: `CategoriesPage` (список с click-select строк + тулбар Edit/Remove,
  `window.confirm` перед удалением, инлайн-показ `409` от бэкенда), `NewCategoryPage`,
  `EditCategoryPage` (фетчит категорию по id перед рендером формы).
- **`widgets/dashboard`**: добавлена кнопка «Add Transaction»; импорты `TransactionList`/
  `Pagination` обновлены на новые расположения.
- **Роуты**: `app/transactions/page.tsx`, `app/transactions/new/page.tsx`,
  `app/categories/page.tsx`, `app/categories/new/page.tsx`, `app/categories/[id]/edit/page.tsx` —
  каждый композирует `<Sidebar /> + <Виджет />` по уже установленному паттерну.

## Найденные и исправленные баги в процессе E2E-проверки

1. **`@base-ui/react` `Button` + `render={<Link/>}`** без `nativeButton={false}` — консольная
   ошибка о нарушенной семантике кнопки (`<a>` вместо `<button>`). Пофикшено на всех 4 местах
   (`widgets/dashboard`, `widgets/transactions`, `widgets/categories` ×2).
2. **`<input type="date">` → Prisma 500.** Нативный date-input отдаёт `"YYYY-MM-DD"` — проходит
   бэкендную `@IsDateString()` (permissive ISO-8601), но Prisma требует полный `DateTime` и падает
   с `PrismaClientValidationError: premature end of input`. Исправлено в
   `create-transaction-form.tsx`: `new Date(values.date).toISOString()` перед отправкой.

## Проверка

- `npm run build` и `npm run lint` — чисто по всем workspace.
- grep подтвердил отсутствие sideways-импортов между `widgets/*` и deep-импортов мимо `index.ts`.
- E2E через headless Chrome (CDP): создание категории → редактирование (переименование,
  сохранилось) → попытка удаления с существующими транзакциями (`409`, показан инлайн, категория
  осталась) → удаление категории без транзакций (успех, исчезла из списка); создание транзакции
  (после фикса даты — редирект на `/transactions`, сумма/тип/категория отображаются верно);
  пагинация на `/transactions` (13 транзакций → 2 страницы); дашборд с новой кнопкой «Add
  Transaction» и превью последних 10; мобильный вьюпорт (390px) — корректный стек в одну колонку.
- Побочно подтверждён более ранний фикс на протухший токен: истёкший JWT в процессе тестирования
  корректно редиректнул на `/login` вместо ошибки.
