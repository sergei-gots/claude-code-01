# Реализация сущности `Category` (модель Prisma + CRUD на CQRS под защитой JWT)

## Контекст

В приложении уже реализованы аутентификация и авторизация по JWT (`JwtAuthGuard`, декоратор
`@CurrentUser()`, `JwtStrategy`). Нужно добавить ресурс **Category**, чтобы пользователь мог
организовывать расходы по именованным категориям с цветом и иконкой. Каждая категория принадлежит
ровно одному пользователю (у одного пользователя — много категорий), а `name` категории должно быть
уникальным **в пределах пользователя**. Все CRUD-эндпоинты должны быть защищены JWT и ограничены
данными текущего пользователя.

Эталонная архитектура для копирования — модуль **`users`** (`apps/api/src/users/`): это принятый в
проекте паттерн CQRS — простые классы команд/запросов + декорированные обработчики + репозиторий для
доступа к Prisma, всё связано через `CqrsModule`. (Модуль `expenses/` — это обычный сервис, НЕ
образец.) Category станет первым ресурсом, привязанным к пользователю, и задаст конвенцию: читать
`user.userId` из `@CurrentUser()` в контроллере и передавать в команды/запросы.

## Решения (согласованы с пользователем)

- `color` — обязательный hex-цвет (`@IsHexColor`, напр. `#4F46E5`).
- `icon` — **новое** обязательное строковое поле (та же валидация, что и у color).
- Метки времени `createdAt` / `updatedAt` — добавляем, по конвенции моделей User/Expense.
- Уникальность имени в пределах пользователя — составной индекс `@@unique([userId, name])`.

## 1. Схема Prisma — `packages/database/prisma/schema.prisma`

Добавить модель `Category` и обратную связь в `User`:

```prisma
model Category {
  id        String   @id @default(uuid())
  name      String
  color     String
  icon      String
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  @@unique([userId, name])
  @@map("categories")
}
```

Добавить в существующую модель `User`:

```prisma
  categories Category[]
```

Соблюдённые конвенции: uuid-строка в id, camelCase-колонки, `@@map` на множественное snake-имя
таблицы, метки времени `createdAt`/`updatedAt`. `onDelete: Cascade` удаляет категории пользователя
при удалении самого пользователя. `@@unique([userId, name])` обеспечивает уникальность имени внутри
пользователя.

## 2. Миграция, генерация, сборка

Из корня репозитория:

```bash
npm run db:up                                                    # поднять Postgres (хост-порт 5439)
npm run migrate --workspace=@expense-tracker/database -- --name add_category
npm run db:generate                                              # перегенерировать клиент Prisma
npm run build                                                    # проверить сборку всех воркспейсов
```

(`db:migrate` уже перегенерирует клиент; отдельный `db:generate` — как страховка.)

## 3. CQRS-модуль Category — `apps/api/src/categories/`

Повторяет структуру `apps/api/src/users/`, но с контроллером (как в `auth`/`expenses`). Каждый
обработчик обращается к Prisma только через `CategoriesRepository`; все чтения/записи ограничены
`userId`.

**Репозиторий** — `categories.repository.ts` (внедряет `PrismaService`):

- `create(data: { userId; name; color; icon })` → `prisma.category.create`
- `findAllByUser(userId)` → `findMany({ where: { userId }, orderBy: { name: 'asc' } })`
- `findByIdForUser(id, userId)` → `findFirst({ where: { id, userId } })`
- `findByNameForUser(userId, name)` → `findFirst({ where: { userId, name } })` (предпроверка уникальности)
- `update(id, data)` → `prisma.category.update({ where: { id }, data })`
- `remove(id)` → `prisma.category.delete({ where: { id } })`

**Команды** (`commands/` + `commands/handlers/`), каждая — простой класс + `@CommandHandler`:

- `CreateCategoryCommand(userId, name, color, icon)` → обработчик делает предпроверку
  `findByNameForUser`; при дубле бросает `ConflictException` (как `CreateUserHandler`), иначе создаёт.
- `UpdateCategoryCommand(id, userId, поля dto)` → обработчик грузит через `findByIdForUser`; если
  нет/не принадлежит — `NotFoundException`; если меняется `name` — повторная проверка уникальности →
  `ConflictException`; затем `update`.
- `DeleteCategoryCommand(id, userId)` → обработчик грузит через `findByIdForUser`; `NotFoundException`
  если нет/не принадлежит; иначе `remove`.

**Запросы** (`queries/` + `queries/handlers/`), простой класс + `@QueryHandler`:

- `GetCategoriesQuery(userId)` → `findAllByUser`.
- `GetCategoryByIdQuery(id, userId)` → `findByIdForUser`; обработчик бросает `NotFoundException`, если не найдено.

**DTO** (`dto/`, class-validator; глобальный `ValidationPipe` уже с `whitelist` +
`forbidNonWhitelisted` + `transform`):

```ts
// create-category.dto.ts
export class CreateCategoryDto {
  @IsString() @IsNotEmpty() @MaxLength(50) name!: string;
  @IsHexColor() color!: string; // напр. "#4F46E5"
  @IsString() @IsNotEmpty() @MaxLength(50) icon!: string;
}

// update-category.dto.ts
export class UpdateCategoryDto extends PartialType(CreateCategoryDto) {} // @nestjs/mapped-types
```

**Контроллер** — `categories.controller.ts`, `@Controller('categories')`, на уровне класса
`@UseGuards(JwtAuthGuard)`, внедряет `CommandBus` + `QueryBus`, берёт `user.userId` через
`@CurrentUser()`:

- `POST /api/categories` → `CreateCategoryCommand`
- `GET  /api/categories` → `GetCategoriesQuery`
- `GET  /api/categories/:id` → `GetCategoryByIdQuery`
- `PATCH /api/categories/:id` → `UpdateCategoryCommand`
- `DELETE /api/categories/:id` → `DeleteCategoryCommand` (`@HttpCode(204)`)

**Модуль** — `categories.module.ts`: `imports: [CqrsModule]`,
`controllers: [CategoriesController]`,
`providers: [CategoriesRepository, ...commandHandlers, ...queryHandlers]` (та же группировка, что в
`users.module.ts`).

## 4. Подключение к приложению

Зарегистрировать `CategoriesModule` в `imports` файла `apps/api/src/app.module.ts` (рядом с
`ExpensesModule`, `AuthModule` и т.д.).

## Ключевые файлы

- `packages/database/prisma/schema.prisma` (правка: добавить `Category`, обратную связь в `User`)
- `apps/api/src/categories/**` (новый модуль — контроллер, репозиторий, модуль, команды, запросы, dto)
- `apps/api/src/app.module.ts` (регистрация `CategoriesModule`)
- Эталон (не менять): `apps/api/src/users/**`, `apps/api/src/auth/guards/jwt-auth.guard.ts`,
  `apps/api/src/auth/decorators/current-user.decorator.ts`

## Проверка

1. `npm run build` — TypeScript собирается во всех воркспейсах (в частности, перегенерированный
   клиент Prisma даёт `prisma.category`).
2. `npm run lint` — нет ошибок линтера в новом модуле.
3. End-to-end при запущенном API (`npm run dev:api`, Postgres поднят):
   - `POST /api/auth/register` (или `login`) → получить JWT.
   - Без авторизации `GET /api/categories` → **401**.
   - С `Authorization: Bearer <token>`:
     - `POST /api/categories` `{name, color, icon}` → **201** с созданной записью.
     - Повторный `POST` с тем же `name` → **409 Conflict**.
     - `GET /api/categories` → массив только с категориями этого пользователя.
     - `GET /api/categories/:id` → запись; случайный/чужой id → **404**.
     - `PATCH /api/categories/:id` `{color}` → обновлённая запись.
     - `DELETE /api/categories/:id` → **204**; последующий `GET /:id` → **404**.
   - (Опционально) зарегистрировать второго пользователя и убедиться, что его токен не видит/не меняет
     категории первого, и что оба могут создать категорию с одинаковым `name`.
