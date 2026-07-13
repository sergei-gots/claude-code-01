# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Expense tracker monorepo. npm workspaces with a Next.js frontend, a Nest.js backend, and a shared Prisma database package.

```
apps/
  web/                 # Next.js (App Router, TypeScript) + Tailwind CSS — port 3000
  api/                 # Nest.js (TypeScript) — port 3001, all routes under /api
packages/
  database/            # @expense-tracker/database — Prisma schema + singleton PrismaClient
```

**Core principles.** The API applies these consistently across resources:

- **CQRS** (`@nestjs/cqrs`) — writes are commands, reads are queries; each has a plain command/query
  class plus a decorated handler, and all Prisma access goes through a per-resource repository.
  Reference modules: `apps/api/src/users/`, `apps/api/src/categories/`, `apps/api/src/transactions/`.
- **Prisma** — single source of truth in `packages/database` (`@expense-tracker/database`), consumed
  in the API via `PrismaService`.
- **JWT auth guard** — protected routes use `@UseGuards(JwtAuthGuard)`; the authenticated user is read
  with the `@CurrentUser()` decorator (shape `{ userId, email, name }`).
- **class-validator DTOs** — every request payload is a DTO validated by the global `ValidationPipe`
  (`whitelist` + `forbidNonWhitelisted` + `transform`).

## Commands

Run from the repo root unless noted.

```bash
npm install                # install all workspaces

npm run db:up               # start Postgres (Docker Compose, host port 5439)
npm run db:down              # stop Postgres
npm run db:migrate           # apply Prisma migrations (dev) + regenerate client
npm run db:generate          # regenerate Prisma client only
npm run db:studio            # Prisma Studio

npm run dev                  # run api + web together
npm run dev:api              # Nest only (nest start --watch)
npm run dev:web              # Next only (next dev)

npm run build                # build all workspaces

npm run lint                 # eslint across all workspaces
npm run lint:fix
npm run format                # prettier --write
npm run format:check
```

Per-workspace commands can be run with `--workspace=@expense-tracker/<name>`, e.g.
`npm run migrate --workspace=@expense-tracker/database -- --name <migration_name>`.

There is currently no test suite configured in any workspace.

## Architecture

- **Prisma lives in its own workspace** (`packages/database`), not inside the API app. The schema
  (`packages/database/prisma/schema.prisma`) and a singleton `PrismaClient` (`packages/database/src/index.ts`)
  are exported from `@expense-tracker/database` and consumed by `apps/api` via `PrismaModule`/`PrismaService`
  (`apps/api/src/prisma/`). This keeps one source of truth for the data model, since `apps/web` may consume
  it directly later (e.g. server actions) without duplicating the schema.
- **API is Nest.js**, bootstrapped in `apps/api/src/main.ts`: global prefix `/api`, global `ValidationPipe`
  (whitelist + forbidNonWhitelisted + transform), CORS restricted to `WEB_ORIGIN`. New feature resources
  follow the **CQRS** pattern — a `controller` dispatches to a `CommandBus`/`QueryBus`, commands/queries
  are plain classes with decorated `@CommandHandler`/`@QueryHandler`, and Prisma access is isolated in a
  per-resource repository; all wired through `CqrsModule`. Use `apps/api/src/users/`,
  `apps/api/src/categories/`, and `apps/api/src/transactions/` as the reference pattern
  (`apps/api/src/expenses/` is an older flat controller→service module, not the template for new resources).
- **Ownership errors return `404 NotFoundException`, not `403`** — a resource that exists but belongs to
  another user is deliberately indistinguishable from one that doesn't exist, to avoid resource
  enumeration (established in `categories`, followed by `transactions`). Uniqueness/FK conflicts return
  `409 ConflictException` instead (e.g. duplicate category name, or deleting a category that still has
  transactions — see `apps/api/src/categories/commands/handlers/delete-category.handler.ts`, which catches
  Prisma's `P2003` foreign-key-violation code).
- **`apps/api/src/transactions/`** mirrors `categories` file-for-file (controller/repository/commands/
  queries/dto/module). `Transaction.categoryId` uses `onDelete: Restrict` (unlike `Category.userId`'s
  `Cascade`) so categories with existing transactions can't be deleted. `TransactionsModule` imports
  `CategoriesModule` (which `exports: [CategoriesRepository]`) to validate that a transaction's
  `categoryId` belongs to the current user on create/update. Route order in the controller is
  load-bearing: `GET /transactions/summary` is declared **before** `GET /transactions/:id`, otherwise
  Nest would match `summary` as an `:id` param. `GET /transactions/summary?month=&year=` (both mandatory,
  coerced to numbers via the global `ValidationPipe`'s `transform: true` + `@Type(() => Number)` in
  `TransactionSummaryDto`) aggregates via two Prisma `groupBy` calls (`by: ['type']` and
  `by: ['categoryId', 'type']`) and returns `{ month, year, totalIncome, totalExpense, balance, byCategory }`.
- **Swagger/OpenAPI** is wired in `apps/api/src/main.ts` via `@nestjs/swagger`'s `DocumentBuilder` +
  `SwaggerModule.setup('api/docs', ...)`, giving a UI at `http://localhost:3001/api/docs` with Bearer-auth
  support (`.addBearerAuth()`). The Swagger CLI plugin is enabled in `apps/api/nest-cli.json`
  (`compilerOptions.plugins: ["@nestjs/swagger"]`) so `@ApiProperty` metadata is inferred from DTO types
  and class-validator decorators without manual annotation; controllers only need `@ApiTags(...)` +
  `@ApiBearerAuth()`. Note: `SwaggerModule.setup` mounts directly on the underlying HTTP adapter and is
  **not** affected by `app.setGlobalPrefix('api')`, hence the explicit `'api/docs'` path.
- **`.env` is shared from the repo root**, not per-app. `apps/api/src/app.module.ts` loads it explicitly via
  `ConfigModule.forRoot({ envFilePath: [...root .env] })`, and `packages/database` scripts use `dotenv-cli`
  pointed at `../../.env` because the Prisma CLI only reads `.env` from its own working directory. `apps/web`
  uses its own `apps/web/.env.local` for `NEXT_PUBLIC_API_URL` (must be prefixed `NEXT_PUBLIC_` to reach the browser).
- **Postgres runs on host port 5439**, not the default 5432 — deliberately, to avoid clashing with a
  Postgres instance already running locally. `DATABASE_URL` and `docker-compose.yml` must stay in sync on this.
- **Web fetches from the API at request time** (`apps/web/app/page.tsx`, `cache: 'no-store'`), not through
  Prisma directly — the frontend has no direct DB access in the current setup.
- **Authentication is JWT-based** (`apps/api/src/auth/`). `AuthModule` signs tokens via `@nestjs/jwt`
  (secret `JWT_SECRET`, `expiresIn` `JWT_EXPIRES_IN`); `JwtStrategy` (`passport-jwt`) validates the payload
  `{ sub, email }` and puts `request.user = { userId, email, name }`. Guard protected routes with
  `@UseGuards(JwtAuthGuard)` and read the current user via `@CurrentUser()`
  (`apps/api/src/auth/decorators/current-user.decorator.ts`). User-scoped resources (e.g. `categories`)
  pass `user.userId` into their commands/queries so every read and write is scoped to the owner.
  `POST /auth/register` (`AuthController` → `AuthService.register`) hashes the password with `bcrypt`
  before persisting, then dispatches `CreateUserCommand` (`apps/api/src/users/commands/`); the handler
  checks `UsersRepository.findByEmail` and throws `ConflictException` on a duplicate email. Register
  returns the same `{ accessToken, user }` shape as login via the shared `buildAuthResponse` helper.
- **Linting**: `eslint.config.base.mjs` at the root is the shared flat ESLint config (typescript-eslint +
  eslint-config-prettier); each workspace's `eslint.config.mjs` extends it. `apps/web` additionally layers
  `next/core-web-vitals` via `FlatCompat` since Next.js doesn't yet ship a native flat-config preset.

## Frontend architecture (Feature-Sliced Design)

`apps/web` is organized with **Feature-Sliced Design (FSD)**, layered at the workspace root
alongside the Next.js `app/` router (no `src/` directory):

```
apps/web/
  app/                 # Next.js App Router — routing only, plays the FSD app/pages role
  widgets/             # composite UI blocks made of features/entities (none yet)
  features/            # user-facing actions, e.g. features/auth (login form, login schema/api)
  entities/            # domain concepts, e.g. entities/session (JWT token storage)
  shared/
    ui/                # shadcn/ui components (button, input, label, card, ...)
    lib/                # cn() helper, API client (shared/lib/api.ts)
```

**Import rule**: a layer may only import from layers below it
(`app → widgets → features → entities → shared`); never sideways or upward. Cross-slice imports
go through a slice's `index.ts` (its public API), e.g. `import { LoginForm } from '@/features/auth'`,
not a deep import into `features/auth/ui/login-form.tsx`.

**shadcn/ui** is installed with components routed into `shared/ui` (not the default `components/ui`) —
`components.json` aliases (`ui`, `components`, `utils`, `lib`, `hooks`) are all repointed at
`@/shared/*`. Add new components with `npx shadcn@latest add <name>` from `apps/web`; they land in
`shared/ui` automatically. The installed style (`base-nova`) is built on `@base-ui/react`, not Radix,
and its registry currently has no `form` block — forms are hand-composed from `Label`/`Input` plus
`react-hook-form` + `zod` (see `apps/web/features/auth/ui/login-form.tsx`) rather than a generated
`shared/ui/form.tsx`.

**Auth flow**: `POST /api/auth/login` (`apps/api/src/auth/auth.controller.ts`) returns
`{ accessToken, user }` in the JSON body — the backend does not set a cookie. The frontend calls it
from `features/auth/api/login.ts` via `shared/lib/api.ts#postJson`, validates the form with
`features/auth/model/login-schema.ts` (zod), and on success stores the token with
`entities/session` (`getToken/setToken/clearToken`, `apps/web/entities/session/lib/token-storage.ts`).
Registration (`app/register/page.tsx`, `features/auth/ui/register-form.tsx`) mirrors this exactly —
same `Card`/`Label`/`Input` composition, `react-hook-form` + `zod` (`register-schema.ts`, which adds a
`confirmPassword` field validated with `.refine()` and stripped before the request in
`features/auth/api/register.ts` since the API DTO doesn't accept it), same `postJson`/`setToken` flow,
posting to `/auth/register` and redirecting home on success. The login and register pages cross-link
via plain `next/link` (`Don't have an account? Register` / `Already have an account? Sign in`).
The register form also requires a `shared/ui/checkbox.tsx` (`@base-ui/react` checkbox, added via
`npx shadcn@latest add checkbox`) agreement checkbox (`agreeToTerms: z.boolean().refine(...)` in
`register-schema.ts` — note plain `z.literal(true)` fails to surface a custom message when the value is
`false` rather than `undefined`, so `useForm` must set `agreeToTerms: false` in `defaultValues`). Since
`CheckboxRoot` is controlled via `checked`/`onCheckedChange` rather than a native `onChange`, it's wired
to the form with react-hook-form's `Controller`, not `register()`. Both password fields (login and
register) use `shared/ui/password-input.tsx`, a thin wrapper around `Input` that adds a
show/hide toggle (`lucide-react` `Eye`/`EyeOff`) — a hand-rolled addition, not a shadcn-generated
component, since the installed registry has no password-input block.

**Token storage is `localStorage`** — a deliberate, discussed choice, not the only option:

- **localStorage (current)**: simplest, no backend changes, token attached manually as
  `Authorization: Bearer <token>`. Vulnerable to theft via XSS since any injected script can read it.
- **httpOnly cookie**: safer against XSS since JS can't read the cookie, but needs backend changes
  (set-cookie on login, CORS `credentials: 'include'`, reading the token from the cookie instead of
  the body, CSRF protection).
- **Memory / React context**: token never touches persistent storage, but is lost on every page
  refresh and needs a silent re-auth mechanism.

If this project's auth model changes (e.g. to httpOnly cookies), update `shared/lib/api.ts` and
`entities/session` together — they're the only places that know how the token is stored and attached.

## Commit conventions

Commit messages follow **Conventional Commits**: `<type>[optional scope]: <description>`.

- Common types: `feat`, `fix`, `chore`, `docs`, `refactor`, `test`, `style`, `perf`, `ci`, `build`.
- Description is short, imperative mood, no trailing period (e.g. `feat: add transactions module`, not
  `feat: added the transactions module.`).
- Scope is optional but useful for this monorepo, e.g. `feat(api): ...`, `feat(web): ...`,
  `fix(transactions): ...`.
- Default branch is `main`.

## Branching (GitHub Flow)

New feature work follows **GitHub Flow**:

- `main` is always deployable; all work happens on short-lived branches created from `main`.
- Branch naming: `<type>/<short-description>`, using the same `type` values as commits
  (`feat`, `fix`, `chore`, `docs`, `refactor`, `test`, `style`, `perf`, `ci`, `build`), e.g.
  `feat/main-page`, `fix/transactions-summary-route-order`.
- Commit to the branch, push early and often, and open a PR against `main` when ready for review/feedback
  — PRs don't have to wait until the work is finished.
- Merge to `main` only after review/CI passes; prefer squash or rebase merges to keep history linear.
- Delete the branch after it's merged.
- After any PR is merged to `main`, update local `main` (`git checkout main && git pull`) and **rebase** every
  other active feature branch onto it (`git checkout <branch> && git rebase main`) before continuing work on
  that branch — don't let feature branches drift from `main`.

## Additional

I use English output and English-written CLAUDE.md.
All the output and plans should be in Russian.
Thank you
