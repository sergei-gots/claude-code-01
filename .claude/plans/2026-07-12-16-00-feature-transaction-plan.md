# План: Модуль Transactions (Backend + Swagger)

## Контекст

В приложении уже есть `User`, JWT-аутентификация и `Categories` (эталонный CQRS-модуль).
Нужно добавить учёт доходов/расходов — сущность `Transaction`, привязанную к пользователю и
категории, с полным CRUD, фильтрацией и агрегированной сводкой за месяц. Задача поставлена в
`.claude/prompts/2026-07-12-16-00-feature-transaction.md`.

**Согласованные решения (уточнены у пользователя):**
- **Объём: только Backend + Swagger.** Фронтенд транзакций сейчас НЕ делаем.
- **Удаление категории → `onDelete: Restrict`** (нельзя удалить категорию, пока есть транзакции).
- **Формат `/transactions/summary`:** итоги + разбивка по категориям.
- **Ownership-ошибки → `404 NotFoundException` (осознанно, как в categories).** Чужой существующий
  ресурс и несуществующий id неразличимы — защита от enumeration + полная консистентность с уже
  написанным модулем `categories` (переделывать его не нужно). Вариант с 403 отклонён.
- Уникальность/конфликты → `ConflictException`.
- Новая библиотека `@nestjs/swagger` вводится осознанно — это прямой запрос пользователя.

Эталон для копирования: `apps/api/src/categories/` (структура, CQRS, DTO, репозиторий, guard).
`PrismaModule` — `@Global`, поэтому `PrismaService` инжектится без импорта. `ValidationPipe` уже с
`transform: true, whitelist: true, forbidNonWhitelisted: true` — коэрция query-параметров работает.

---

## A. Prisma: схема + миграция

Файл `packages/database/prisma/schema.prisma`:

1. Добавить enum:
   ```prisma
   enum TransactionType {
     INCOME
     EXPENSE
   }
   ```
2. Добавить модель:
   ```prisma
   model Transaction {
     id          String          @id @default(uuid())
     amount      Decimal         @db.Decimal(12, 2)
     type        TransactionType
     description String?
     date        DateTime
     categoryId  String
     category    Category        @relation(fields: [categoryId], references: [id], onDelete: Restrict)
     userId      String
     user        User            @relation(fields: [userId], references: [id], onDelete: Cascade)
     createdAt   DateTime        @default(now())

     @@index([userId, date])
     @@map("transactions")
   }
   ```
   (Категория — `Restrict`; сам пользователь — `Cascade`, как у `Category`.)
3. Добавить обратные связи: `transactions Transaction[]` в модели `User` и в модели `Category`.
4. Из корня репозитория:
   ```bash
   npm run db:migrate -- --name add-transactions
   npm run db:generate
   ```

---

## B. Backend-модуль `apps/api/src/transactions/` (пофайловое зеркало categories)

Структура:
```
transactions/
├── transactions.controller.ts
├── transactions.module.ts
├── transactions.repository.ts
├── commands/
│   ├── create-transaction.command.ts
│   ├── update-transaction.command.ts
│   ├── delete-transaction.command.ts
│   └── handlers/{create,update,delete}-transaction.handler.ts
├── queries/
│   ├── get-transactions.query.ts
│   ├── get-transaction-by-id.query.ts
│   ├── get-transactions-summary.query.ts
│   └── handlers/{get-transactions,get-transaction-by-id,get-transactions-summary}.handler.ts
└── dto/
    ├── create-transaction.dto.ts
    ├── update-transaction.dto.ts
    ├── list-transactions.dto.ts
    └── transaction-summary.dto.ts
```

**Controller** — `@Controller('transactions')` + класс-level `@UseGuards(JwtAuthGuard)`, локальный
интерфейс `AuthenticatedUser { userId; email; name }`, `user.userId` прокидывается во все команды/запросы.
Порядок роутов **критичен** (иначе `summary` попадёт в `:id`):
`POST /` → `GET /` (принимает `ListTransactionsDto` через `@Query()`) → **`GET /summary`** (`TransactionSummaryDto`) → `GET /:id` → `PATCH /:id` → `DELETE /:id` (`@HttpCode(204)`).

**Repository** — тонкие методы над `this.prisma.transaction`:
- `findAllByUser(userId, filters)` — динамический `where` (`userId` + опц. `type`, `categoryId`,
  `date: { gte: dateFrom, lte: dateTo }`), `orderBy: { date: 'desc' }`, `include: { category: true }`.
- `findByIdForUser(id, userId)` → `findFirst({ where: { id, userId } })`.
- `create(data)`, `update(id, data)` (без userId — ownership уже проверен), `remove(id)`.
- Для сводки: `groupBy` по `type` (`_sum.amount`) и `groupBy` по `['categoryId','type']`, плюс подгрузка
  имён категорий (`category.findMany` по собранным id) — join имён в JS.

**Commands + handlers:**
- `Create`/`Update` — в handler'е проверяют, что `categoryId` принадлежит пользователю
  (через `CategoriesRepository.findByIdForUser` или собственный метод) → иначе `NotFoundException('Category not found')`.
- `Update`/`Delete` — сначала `findByIdForUser` (→ `NotFoundException('Transaction not found')`), затем мутация.

**Queries + handlers:** list, by-id (→404 если не найдено/не своё), summary.

**Summary-логика** (`get-transactions-summary.handler.ts`):
- Окно месяца в UTC: `gte = new Date(Date.UTC(year, month - 1, 1))`, `lt = new Date(Date.UTC(year, month, 1))`
  (использовать `lt`, не `lte`).
- `totalIncome`, `totalExpense` из `groupBy(['type'])`; `balance = income - expense`.
- `byCategory: [{ categoryId, categoryName, type, total }]` из `groupBy(['categoryId','type'])`.
- `Decimal` сериализовать через `.toFixed(2)`, `null` `_sum.amount` → `'0.00'`.
- Ответ: `{ month, year, totalIncome, totalExpense, balance, byCategory }`.

**DTO (class-validator):**
- `CreateTransactionDto`: `amount` (`@IsNumber({ maxDecimalPlaces: 2 })` + `@IsPositive`), `type`
  (`@IsEnum(TransactionType)`), `description?` (`@IsOptional @IsString @MaxLength`), `date`
  (`@IsDateString`), `categoryId` (`@IsUUID`).
- `UpdateTransactionDto`: все поля опциональны (рукописный, как `UpdateCategoryDto`, с `@IsOptional`).
- `ListTransactionsDto`: `dateFrom?`/`dateTo?` (`@IsOptional @IsDateString`), `type?`
  (`@IsOptional @IsEnum`), `categoryId?` (`@IsOptional @IsUUID`).
- `TransactionSummaryDto`: `month` и `year` **обязательны** — `@Type(() => Number) @IsInt`,
  `month` `@Min(1) @Max(12)`, `year` `@Min(2000) @Max(2100)`.

**Module** — `imports: [CqrsModule]`, регистрирует controller, `TransactionsRepository`, массивы
command- и query-handler'ов. Если для проверки категории нужен `CategoriesRepository` — добавить его в
`providers` (или импортировать через отдельный публичный метод). Зарегистрировать `TransactionsModule`
в `apps/api/src/app.module.ts`.

---

## C. Swagger / OpenAPI

1. Установить: `npm install @nestjs/swagger --workspace=@expense-tracker/api` (v11 под NestJS 11).
2. В `apps/api/src/main.ts` (после `setGlobalPrefix('api')`, до `listen`):
   - `DocumentBuilder` с `.setTitle('Expense Tracker API').setVersion('1.0').addBearerAuth()`;
   - `SwaggerModule.createDocument(app, config)` + `SwaggerModule.setup('docs', app, document)` →
     UI будет на `http://localhost:3001/api/docs`.
3. Включить Swagger CLI-плагин в `apps/api/nest-cli.json`
   (`"plugins": ["@nestjs/swagger"]`), чтобы `@ApiProperty` авто-генерировались из типов и
   class-validator — минимум ручного декорирования, консистентно с рукописными DTO.
4. На контроллерах — `@ApiTags('transactions')` и `@ApiBearerAuth()`; по желанию так же аннотировать
   существующие `auth`/`categories` контроллеры для полноты документации (в рамках задачи — минимум
   `transactions`).

---

## D. Документация

- **README.md**: таблица эндпоинтов `/transactions` (+ query-параметры `dateFrom/dateTo/type/categoryId`
  и обязательные `month/year` для summary), шаг миграции `add-transactions`, ссылка на Swagger UI
  (`/api/docs`).
- **CLAUDE.md**: модуль `transactions` зеркалит `categories`; правило порядка роутов (`summary` до
  `:id`); `onDelete: Restrict` на категории; добавление Swagger (`@nestjs/swagger`, CLI-плагин, `/api/docs`).

## E. Сохранить план как артефакт

Скопировать финальный план в `.claude/plans/2026-07-12-16-00-feature-transaction-plan.md`
(конвенция именования из промпта). — **выполнено (этот файл).**

---

## Верификация

1. `npm run db:migrate -- --name add-transactions` и `npm run db:generate` — миграция применяется, клиент генерируется.
2. `npm run build --workspace=@expense-tracker/api` и `npm run lint` — без ошибок.
3. Поднять API (`npm run dev:api`), открыть `http://localhost:3001/api/docs` — эндпоинты видны, есть Bearer-авторизация.
4. Ручной smoke (через Swagger UI с токеном после `/auth/login`):
   - создать категорию → создать транзакцию (`POST /transactions`);
   - `GET /transactions` с фильтрами `type=EXPENSE`, `dateFrom/dateTo`;
   - `GET /transactions/summary?month=7&year=2026` → корректные `totalIncome/totalExpense/balance/byCategory`;
   - `PATCH /transactions/:id`, `DELETE /transactions/:id` (204);
   - чужой/несуществующий `:id` → 404;
   - попытка удалить категорию с транзакциями → ошибка (Restrict).

---

## Риски / примечания

- **Restrict-конфликт при удалении категории**: Prisma бросит ошибку внешнего ключа (P2003). Стоит
  решить, обрабатывать ли её в `DeleteCategoryHandler` и возвращать `409 Conflict` с понятным
  сообщением, или оставить дефолтную 500. Рекомендую поймать P2003 → `ConflictException`.
- **`amount` на проводе — строка**: Prisma сериализует `Decimal` как строку (как у существующего
  `Expense.amount`) — консистентно, менять не нужно.
- **Проверка владения категорией при create/update** добавляет один запрос — защищает от привязки к
  чужой категории; это желаемое поведение.
- **Новая зависимость `@nestjs/swagger`** — единственная новая библиотека, добавляется по прямому
  запросу пользователя.
- Ответы про клиентский guard и формат summary учтены: guard — на будущее (фронта сейчас нет); формат
  summary (итоги + разбивка) реализуем уже в backend-ответе.
