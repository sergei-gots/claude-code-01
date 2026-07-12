# План: аутентификация и авторизация (JWT)

## Контекст

В приложении expense-tracker пока нет аутентификации — Nest-структура намеренно оставлена плоской, чтобы позже добавить `AuthModule` + JWT-guard без реструктуризации (см. `CLAUDE.md`). Цель — добавить управление пользователями и аутентификацию на основе JWT: модель `User`, репозиторий пользователей, отдельный `UsersModule` (управление пользователями) и отдельный `AuthModule` (аутентификация), с login и logout.

## Принятые решения

- **Logout — stateless**: endpoint `/api/auth/logout` возвращает 200, реальный отзыв делает клиент (удаляет токен). Denylist/refresh не вводим.
- **Регистрация**: публичный endpoint `POST /api/auth/register`.
- **Защита маршрутов**: `ExpensesController` закрывается `JwtAuthGuard` (демонстрация авторизации end-to-end).
- **JWT-слой**: Passport (`@nestjs/passport` + `passport-jwt`) + `@nestjs/jwt`.
- **Хеш пароля**: `bcrypt`.
- **Межмодульное взаимодействие — CQRS** (`@nestjs/cqrs`): `AuthModule` общается с `UsersModule` не через прямой инжект `UsersService`, а через `CommandBus` / `QueryBus`. `UsersModule` — «write/read»-сторона (регистрирует command- и query-handler'ы), `AuthModule` — диспетчер.

## Шаг 1. Зависимости (workspace `@expense-tracker/api`)

Установить в `apps/api`:
```
npm i @nestjs/jwt @nestjs/passport passport passport-jwt bcrypt @nestjs/cqrs --workspace=@expense-tracker/api
npm i -D @types/passport-jwt @types/bcrypt --workspace=@expense-tracker/api
```

## Шаг 2. Модель User + миграция

В `packages/database/prisma/schema.prisma` добавить модель (стиль как у `Expense` — uuid PK, `@@map`):
```prisma
model User {
  id           String   @id @default(uuid())
  name         String
  email        String   @unique
  passwordHash String
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt

  @@map("users")
}
```
Применить: `npm run db:migrate --workspace=@expense-tracker/database -- --name add_user` (auto-регенерирует клиент). После этого `this.prisma.user` доступен.

## Шаг 3. Переменные окружения

В корневой `.env` (и `.env.example`) добавить:
```
JWT_SECRET=<секрет>
JWT_EXPIRES_IN=900s
```
Читать через `ConfigService` (паттерн из `main.ts`: `config.get<string>('JWT_SECRET')`).

## Шаг 4. UsersModule (управление пользователями, CQRS write/read сторона)

`apps/api/src/users/`:
- **`users.repository.ts`** — `@Injectable() UsersRepository`, инжектит `PrismaService` (глобальный), инкапсулирует доступ к `prisma.user`:
  - `findByEmail(email)`, `findById(id)`, `create({ name, email, passwordHash })`.
- **CQRS-контракты** (в `users/` — общие DTO/классы, импортируются `AuthModule`):
  - `commands/create-user.command.ts` — `CreateUserCommand { name, email, passwordHash }`.
  - `queries/get-user-by-email.query.ts` — `GetUserByEmailQuery { email }` (возвращает пользователя **с** `passwordHash` — нужен для проверки пароля).
  - `queries/get-user-by-id.query.ts` — `GetUserByIdQuery { id }`.
- **Handler'ы**:
  - `commands/handlers/create-user.handler.ts` — `@CommandHandler(CreateUserCommand)`: проверка уникальности email через репозиторий → `ConflictException` при дубле, иначе `create`.
  - `queries/handlers/get-user-by-email.handler.ts`, `get-user-by-id.handler.ts` — `@QueryHandler(...)`, читают из репозитория.
- **`users.module.ts`** — `imports: [CqrsModule]`; `providers: [UsersRepository, ...commandHandlers, ...queryHandlers]`. Экспортировать сервис-класс **не нужно** — связь идёт через шины. Классы команд/запросов импортируются `AuthModule` напрямую как обычные классы.

## Шаг 5. AuthModule (аутентификация, CQRS-диспетчер)

`apps/api/src/auth/`:
- **`dto/register.dto.ts`** — `name` (`@IsString @IsNotEmpty`), `email` (`@IsEmail`), `password` (`@IsString @MinLength(8)`). `class-validator` уже установлен, глобальный `ValidationPipe` их применит.
- **`dto/login.dto.ts`** — `email` (`@IsEmail`), `password` (`@IsString @IsNotEmpty`).
- **`auth.service.ts`** — инжектит `CommandBus`, `QueryBus`, `JwtService`:
  - `register(dto)` — `bcrypt.hash` → `commandBus.execute(new CreateUserCommand(...))` → выдать пользователя без хеша + access-токен.
  - `validateUser(email, password)` — `queryBus.execute(new GetUserByEmailQuery(email))`, `bcrypt.compare`, иначе `UnauthorizedException`.
  - `login(user)` — подписать JWT (`JwtService.sign`) с payload `{ sub: user.id, email }`, вернуть `{ accessToken, user }`.
  - `logout()` — stateless, вернуть `{ success: true }` (клиент удаляет токен).
- **`strategies/jwt.strategy.ts`** — `PassportStrategy(Strategy)` из `passport-jwt`: `jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken()`, `secretOrKey` из `ConfigService`. `validate(payload)` → подгрузить пользователя через `queryBus.execute(new GetUserByIdQuery(payload.sub))` (или вернуть `{ userId, email }`).
- **`guards/jwt-auth.guard.ts`** — `JwtAuthGuard extends AuthGuard('jwt')`.
- **`decorators/current-user.decorator.ts`** (опц.) — `@CurrentUser()` достаёт `request.user`.
- **`auth.controller.ts`** (`@Controller('auth')` → `/api/auth/...`):
  - `POST register` → `authService.register(dto)`.
  - `POST login` → валидирует через `validateUser`, затем `login`.
  - `POST logout` (`@UseGuards(JwtAuthGuard)`) → `authService.logout()`.
  - `GET me` (`@UseGuards(JwtAuthGuard)`, опц.) → текущий пользователь для проверки.
- **`auth.module.ts`** — `imports: [CqrsModule, UsersModule, PassportModule, JwtModule.registerAsync({ inject: [ConfigService], useFactory... secret: JWT_SECRET, signOptions.expiresIn: JWT_EXPIRES_IN })]`; `providers: [AuthService, JwtStrategy]`; `controllers: [AuthController]`. Импортирует `UsersModule`, чтобы его handler'ы были зарегистрированы в тех же шинах.

## Шаг 6. Регистрация модулей и защита expenses

- В `apps/api/src/app.module.ts` добавить `UsersModule` и `AuthModule` в `imports`.
- В `apps/api/src/expenses/expenses.controller.ts` навесить `@UseGuards(JwtAuthGuard)` на контроллер.

## Критические файлы

- `packages/database/prisma/schema.prisma` (+ новая миграция)
- `apps/api/src/users/**` — `users.module.ts`, `users.repository.ts`, `commands/**`, `queries/**` (новые)
- `apps/api/src/auth/**` (новые)
- `apps/api/src/app.module.ts`, `apps/api/src/expenses/expenses.controller.ts` (правка)
- корневой `.env` / `.env.example`, `apps/api/package.json`

## Проверка (end-to-end)

1. `npm run db:up`, `npm run db:migrate ... --name add_user`, `npm run dev:api`.
2. `POST /api/auth/register` `{name,email,password}` → 201, тело без `passwordHash`, есть `accessToken`.
3. `POST /api/auth/login` с теми же email/password → `accessToken`; с неверным паролем → 401.
4. `GET /api/expenses` без токена → 401; с `Authorization: Bearer <token>` → 200.
5. `POST /api/auth/logout` с токеном → 200.
6. `npm run lint` и `npm run build` проходят.
