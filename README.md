# Expense Tracker

Monorepo для трекера расходов.

## Стек

- **Monorepo**: npm workspaces
- **Frontend** (`apps/web`): Next.js (App Router, TypeScript) + Tailwind CSS — порт `3000`
- **Backend** (`apps/api`): Nest.js (TypeScript) — порт `3001`, префикс `/api`
- **БД**: PostgreSQL в Docker Compose — хост-порт `5439`
- **ORM**: Prisma (общий пакет `packages/database`, `@expense-tracker/database`)
- **Качество кода**: ESLint + Prettier (единая конфигурация в корне)

## Структура

```
apps/
  web/                 # Next.js
  api/                 # Nest.js
packages/
  database/            # Prisma schema + singleton PrismaClient
```

## Быстрый старт

```bash
# 1. Установить зависимости
npm install

# 2. Создать .env из примера
cp .env.example .env

# 3. Поднять PostgreSQL (Docker)
npm run db:up

# 4. Применить миграции и сгенерировать Prisma-клиент
npm run db:migrate

# 5. Запустить оба приложения (api + web)
npm run dev

# 6. Проверка использования порта
lsof -i :3001

```

- Web: http://localhost:3000 (редиректит на `/dashboard`, если пользователь залогинен, иначе на `/login`)
- Страница логина: http://localhost:3000/login
- Страница регистрации: http://localhost:3000/register
- Дашборд (после логина): http://localhost:3000/dashboard
- Транзакции: http://localhost:3000/transactions (добавить — http://localhost:3000/transactions/new)
- Категории: http://localhost:3000/categories (добавить — http://localhost:3000/categories/new)
- Профиль пользователя: http://localhost:3000/profile
- API: http://localhost:3001/api
- Swagger UI: http://localhost:3001/api/docs

## Эндпоинты API

Базовый префикс: `http://localhost:3001/api`. Эндпоинты, отмеченные 🔒, требуют заголовок
`Authorization: Bearer <accessToken>` (JWT, выдаётся при регистрации/логине).

| Метод    | Путь                 | Описание                                                     |
| -------- | -------------------- | ------------------------------------------------------------ |
| `POST`   | `/auth/register`     | Регистрация пользователя, возвращает `{ accessToken, user }` |
| `POST`   | `/auth/login`        | Логин по email/паролю, возвращает `{ accessToken, user }`    |
| `POST`   | `/auth/logout` 🔒    | Логаут                                                       |
| `GET`    | `/auth/me` 🔒        | Текущий пользователь из JWT                                  |
| `PATCH`  | `/users/me` 🔒       | Обновить имя/email (требует `currentPassword`; 409 при занятом email) |
| `PATCH`  | `/users/me/password` 🔒 | Сменить пароль (`currentPassword`, `newPassword`, `confirmNewPassword`) |
| `GET`    | `/categories` 🔒     | Список категорий текущего пользователя                       |
| `POST`   | `/categories` 🔒     | Создать категорию                                            |
| `GET`    | `/categories/:id` 🔒 | Получить категорию по id                                     |
| `PATCH`  | `/categories/:id` 🔒 | Обновить категорию                                           |
| `DELETE` | `/categories/:id` 🔒 | Удалить категорию (409, если есть транзакции)                |
| `GET`    | `/expenses`          | Список расходов                                              |
| `POST`   | `/transactions` 🔒     | Создать транзакцию                                                        |
| `GET`    | `/transactions` 🔒     | Список транзакций с пагинацией (`page`, `size`, по умолчанию 1/10) и фильтрами (`dateFrom`, `dateTo`, `type`, `categoryId`); ответ — `{ data, meta: { page, size, total, totalPages } }` |
| `GET`    | `/transactions/summary` 🔒 | Сводка за месяц (обязательные `month`, `year`)                       |
| `GET`    | `/transactions/:id` 🔒 | Получить транзакцию по id                                                 |
| `PATCH`  | `/transactions/:id` 🔒 | Обновить транзакцию                                                       |
| `DELETE` | `/transactions/:id` 🔒 | Удалить транзакцию                                                        |

Полная OpenAPI-документация (со схемами DTO и возможностью протестировать запросы с Bearer-токеном)
доступна в Swagger UI: http://localhost:3001/api/docs.

## Скрипты (корень)

| Команда                                   | Описание                     |
| ----------------------------------------- | ---------------------------- |
| `npm run dev`                             | Запуск api + web параллельно |
| `npm run dev:api` / `npm run dev:web`     | Запуск по отдельности        |
| `npm run build`                           | Сборка всех workspace        |
| `npm run db:up` / `npm run db:down`       | Postgres в Docker            |
| `npm run db:migrate`                      | Prisma миграции (dev)        |
| `npm run db:generate`                     | Генерация Prisma-клиента     |
| `npm run db:studio`                       | Prisma Studio                |
| `npm run lint` / `npm run lint:fix`       | ESLint по всем workspace     |
| `npm run format` / `npm run format:check` | Prettier                     |

## Дальнейшие шаги

- CRUD расходов на фронтенде и бэкенде
- Редактирование/удаление транзакций на фронтенде (сейчас только создание)
- Фильтры в списке транзакций на фронтенде (бэкенд их уже поддерживает: `dateFrom`, `dateTo`, `type`, `categoryId`)
- Email verification при смене email (сейчас email меняется сразу, без подтверждения)
