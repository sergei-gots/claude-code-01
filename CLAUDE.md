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
- **`GET /transactions` is paginated** via `page`/`size` query params on `ListTransactionsDto` (both
  optional, default `page=1`/`size=10`, `size` capped at 100, coerced with `@Type(() => Number)` same
  as `TransactionSummaryDto`). `TransactionsRepository.findAllByUser` runs `findMany` (`skip`/`take`,
  `orderBy: [{ date: 'desc' }, { createdAt: 'desc' }]`) and `count` together via `prisma.$transaction`.
  The response is an envelope — `{ data, meta: { page, size, total, totalPages } }` — not a bare array,
  assembled in `GetTransactionsHandler`.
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
- **The frontend has no direct DB access** — it only ever talks to the API, never to Prisma directly.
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
- **Email is case-insensitive by normalization, not by schema.** `email` is a plain unique `String`
  column (case-sensitive at the Postgres level) — uniqueness/matching being case-insensitive is
  enforced entirely by lowercasing on input: `RegisterDto`, `LoginDto`, and `UpdateProfileDto` all
  apply `@Transform(({ value }) => value.trim().toLowerCase())` on `email` (runs during
  `ValidationPipe`'s `transform: true` step, before `@IsEmail()` validates). Every write and lookup
  therefore only ever sees lowercase email, so `findByEmail`/uniqueness checks are consistent. A
  one-off migration (`normalize_email_lowercase`) lowercased pre-existing rows once this was added;
  if this normalization is ever removed, existing rows would need re-normalizing again. Since there's
  no DB-level `citext`/functional-index enforcement, any write path that bypasses these three DTOs
  (e.g. a script writing directly via Prisma) would not get this guarantee.
- **`apps/api/src/users/users.controller.ts`** adds self-service profile management on top of the
  `users` module scaffolded for auth: `PATCH /users/me` (`UpdateProfileDto` — optional `name`/`email`,
  mandatory `currentPassword`) and `PATCH /users/me/password` (`ChangePasswordDto` — `currentPassword`,
  `newPassword`, `confirmNewPassword`). Both are `CommandHandler`s (`UpdateProfileHandler`,
  `ChangePasswordHandler`) that re-verify `currentPassword` with `bcrypt.compare` against
  `UsersRepository.findById` before writing anything — mirroring the check already done in
  `AuthService.validateUser`, duplicated here rather than shared since each lives in its own CQRS
  handler. `UpdateProfileHandler` throws `409 ConflictException` if the new email collides with another
  user's (`findByEmail`), same pattern as category name uniqueness. `ChangePasswordHandler` throws
  `400 BadRequestException` on `newPassword`/`confirmNewPassword` mismatch before touching the DB, then
  rehashes with the same `SALT_ROUNDS = 10` as registration. `UsersRepository.update` is a plain partial
  `prisma.user.update`.
- **Linting**: `eslint.config.base.mjs` at the root is the shared flat ESLint config (typescript-eslint +
  eslint-config-prettier); each workspace's `eslint.config.mjs` extends it. `apps/web` additionally layers
  `next/core-web-vitals` via `FlatCompat` since Next.js doesn't yet ship a native flat-config preset.

## Frontend architecture (Feature-Sliced Design)

`apps/web` is organized with **Feature-Sliced Design (FSD)**, layered at the workspace root
alongside the Next.js `app/` router (no `src/` directory):

```
apps/web/
  app/                 # Next.js App Router — routing only, plays the FSD app/pages role
  widgets/             # composite UI blocks made of features/entities: widgets/dashboard,
                       #   widgets/profile, widgets/sidebar, widgets/transactions,
                       #   widgets/categories — each self-contained, composed side-by-side
                       #   at the app/ layer, never importing one another
  features/            # user-facing actions, e.g. features/auth (login form, login schema/api),
                       #   features/profile (update-profile / change-password forms),
                       #   features/transactions (create-transaction form),
                       #   features/categories (create/edit category form)
  entities/            # domain concepts, e.g. entities/session (JWT token storage + the
                       #   useRequireAuth guard hook), entities/user, entities/transaction
                       #   (also owns the shared TransactionList UI), entities/category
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
posting to `/auth/register`. On success, login redirects to `/dashboard` and register redirects to
`/login` (the user logs in explicitly after creating an account). The login and register pages cross-link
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

**Route protection**: since the auth token only lives in `localStorage` (invisible to server
components / `middleware.ts` — there is no `middleware.ts` in this project), every protected page
uses the shared `useRequireAuth()` hook (`entities/session/lib/use-require-auth.ts`, exported from
`entities/session`): on mount it reads `getToken()` and does a client-side `router.replace('/login')`
when there's no token; otherwise it returns `{ token, handleUnauthorized }`. `handleUnauthorized()`
clears the token and redirects to `/login` — every authenticated fetch (in `widgets/dashboard`,
`widgets/profile`, `widgets/sidebar`) calls it when a request comes back `401` (e.g. an expired JWT),
instead of rendering the raw "Unauthorized" API error. The root route (`app/page.tsx`) is a client
component that redirects on mount: `/dashboard` if `getToken()` is set, `/login` otherwise — it no
longer renders the old expenses scaffold.

**`widgets/sidebar`** is a fully self-contained widget (no props): it calls `useRequireAuth()` and
`entities/user#getCurrentUser` itself to render `ui/user-profile.tsx` (name + email card) and
`ui/nav-menu.tsx` (vertical links to `/dashboard`, `/transactions`, `/categories`, `/profile`),
composed by `ui/sidebar.tsx` and exported as `<Sidebar />`.
It's deliberately self-fetching rather than accepting a `user` prop so that **no widget imports
another widget** (FSD forbids same-layer/sideways imports — `widgets/dashboard` and `widgets/profile`
used to import `widgets/sidebar` directly, which was a layering violation). Instead, `<Sidebar />` and
the page's own widget (`<Dashboard />` / `<ProfilePage />`) are composed side-by-side one layer up, in
`app/dashboard/page.tsx` and `app/profile/page.tsx` — the `flex-col md:flex-row` wrapper and
`max-w-6xl` container live there, not inside the widgets. One consequence: since `Sidebar` fetches
independently, editing your name on the profile page no longer live-updates the sidebar card in the
same view (it's correct again after the next navigation/refetch) — an accepted trade-off for keeping
widgets decoupled.

**Dashboard** (`app/dashboard/page.tsx` → `<Sidebar /><Dashboard />`) is the page shown after login
(`widgets/dashboard/ui/dashboard.tsx`). Once `useRequireAuth()` yields a token it fetches, in
parallel, `GET /transactions/summary` for the current calendar month
(`entities/transaction#getTransactionsSummary`) and the current page of `GET /transactions`
(`entities/transaction#getTransactions`, `page`/`size` query params, see the pagination envelope
above) — it no longer fetches `GET /auth/me` itself since `Sidebar` (rendered alongside it by the
page) does that independently now. The widget itself renders only the `<main>` content: the
`Expense Tracker Dashboard` title, an "Add Transaction" button (`<Button>` linking to
`/transactions/new`), `ui/summary-cards.tsx` (Income/Expense/Balance cards driven by the summary
fetch above), and a `Recent transactions` card wrapping `entities/transaction#TransactionList` +
`shared/ui/pagination.tsx#Pagination` (Prev/Next, disabled at the first/last page) — both are shared
with `widgets/transactions` (see below), which is why they live in `entities/transaction/ui/` and
`shared/ui/` rather than inside `widgets/dashboard`: a pure-presentational list/pagination component
can't be made self-fetching the way `Sidebar` was, so keeping it widget-local would have forced either
a widget-to-widget import or state lifted into `app/`. `shared/lib/api.ts#getJson` is the
authenticated-GET counterpart to `postJson` — it takes an optional token and sets
`Authorization: Bearer <token>`, added specifically so `entities/user` and `entities/transaction`
could call the API from the browser.

**Transactions page** (`app/transactions/page.tsx` → `<Sidebar /><TransactionsPage />`,
`widgets/transactions/ui/transactions-page.tsx`) is the paginated, unfiltered list of all
transactions — same `GET /transactions` call, same `TransactionList`/`Pagination` components, same
`date desc` default order as the dashboard's preview, just without the summary cards and without the
10-row cap (`page`/`size` still defaults to 10 per page, but every page is reachable via Prev/Next).
It has its own "Add Transaction" button next to the title, alongside the dashboard's.

**Add Transaction** (`app/transactions/new/page.tsx` → `<Sidebar /><NewTransactionPage />`) hosts
`features/transactions/ui/create-transaction-form.tsx`: amount/type/date/category/description, where
`type` and `categoryId` are native `<select>` elements (`shared/ui/select.tsx`, a thin styled wrapper
— there's no shadcn Select installed) populated from `entities/category#getCategories`. If the user
has no categories yet, the form shows a message linking to `/categories/new` instead of an empty
select. **Important gotcha**: `<input type="date">` yields a bare `YYYY-MM-DD` string, which passes
the backend's `@IsDateString()` (permissive ISO-8601) but is **rejected by Prisma** ("premature end of
input, Expected ISO-8601 DateTime") since the DB column is a full `DateTime`. The form's `onSubmit`
converts it with `new Date(values.date).toISOString()` before calling
`entities/transaction#createTransaction` (`POST /transactions`) — any new date-accepting form must do
the same.

**Categories page** (`app/categories/page.tsx` → `<Sidebar /><CategoriesPage />`,
`widgets/categories/ui/categories-page.tsx`) lists all categories (`entities/category#getCategories`)
as clickable rows — clicking one sets it as the single `selectedId` in local state (no bulk-select,
no per-row action icons); the "Edit selected"/"Remove selected" toolbar buttons are disabled until a
row is selected. "Edit selected" navigates to `/categories/:id/edit`; "Remove selected" calls
`window.confirm(...)` (a plain native confirm, not a styled dialog — no shadcn Dialog is installed and
this is the only place one would be needed) before calling
`entities/category#deleteCategory` (`DELETE /categories/:id`), and surfaces the backend's
`409 Category has existing transactions and cannot be deleted` inline rather than letting it look like
a silent failure. **Add Category** (`/categories/new`) and **Edit Category**
(`/categories/:id/edit`, which first fetches the category via `entities/category#getCategoryById`)
both host the same `features/categories/ui/category-form.tsx` — a single component for both create
and edit, keyed on whether an optional `category` prop is passed (edit calls
`PATCH /categories/:id`, create calls `POST /categories`). The color field is a native
`<input type="color">` (always produces a valid `#rrggbb` value, matching the backend's
`@IsHexColor()`); `icon` is a free-text `Input` since there's no icon-picker component or enum —
it's stored and round-tripped as an arbitrary string (e.g. `"cart"`, `"🛒"`), not rendered as an
actual icon anywhere yet.

**`@base-ui/react` `Button` + `render` gotcha**: to make a `Button` navigate via `next/link`'s
`<Link>` instead of submitting/acting as a `<button>`, use `render={<Link href="..." />}` (base-ui's
polymorphic-rendering prop — **not** `asChild`, which is a Radix-ism this library doesn't have). When
the replacement element isn't a native `<button>` (an `<a>`, in this case), also pass
`nativeButton={false}` — otherwise base-ui logs a console error about broken button semantics (seen
on the "Add Transaction"/"Add Category"/"Edit selected" links in `widgets/dashboard`,
`widgets/transactions`, `widgets/categories`).

**Profile page** (`app/profile/page.tsx` → `<Sidebar /><ProfilePage />`) lets the authenticated user
view/edit their name and email and change their password, linked from the sidebar's "Profile" nav
item. `widgets/profile/ui/profile-page.tsx` renders only its own `<main>` content (the page composes
`<Sidebar />` alongside it, same as the dashboard) and fetches `GET /auth/me` itself — this fetch is
still needed here (unlike Dashboard's) because the form requires the current name/email to pre-fill.
`features/profile` holds the two forms: `ui/update-profile-form.tsx` (pre-filled with the current
user, requires `currentPassword` to confirm, calls `PATCH /users/me` via
`features/profile/api/update-profile.ts`) and `ui/change-password-form.tsx`
(`currentPassword`/`newPassword`/`confirmNewPassword`, zod `.refine()`-checked client-side same as
register's confirm-password field, calls `PATCH /users/me/password`). Both surface backend errors
(401 wrong password, 409 duplicate email) via the same `ApiError`-catching pattern as `features/auth`.
`shared/lib/api.ts#patchJson` is the authenticated-PATCH counterpart added for these two calls. On the
backend, `UpdateProfileHandler` checks email uniqueness with `findByEmail` before writing, then also
catches Prisma `P2002` around the `update` itself (same `try/catch` pattern as
`delete-category.handler.ts`'s `P2003` handling) — the pre-check alone leaves a race window between
two concurrent requests picking the same new email, and only the `P2002` catch turns the loser into a
`409 ConflictException` instead of an unhandled `500`.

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
- After pushing a branch, if it doesn't yet have an open PR, use `gh pr create` to open one against
  `main` (don't wait to be asked separately) — but still confirm before pushing itself, since that's
  a shared-state action.
- PR descriptions include a `## Test Plan` section — a checklist of how the change was (or should be)
  verified (build/lint, manual E2E steps, edge cases checked), not just a `## Summary`.
- Merge to `main` only after review/CI passes; prefer squash or rebase merges to keep history linear.
- Delete the branch after it's merged — both locally (`git branch -d <branch>`) and on the remote
  (`git push origin --delete <branch>`), since GitHub does not auto-delete merged branches here.
- After any PR is merged to `main`, update local `main` (`git checkout main && git pull`) and **rebase** every
  other active feature branch onto it (`git checkout <branch> && git rebase main`) before continuing work on
  that branch — don't let feature branches drift from `main`.

## Additional

I use English output and English-written CLAUDE.md.
All the output and plans should be in Russian.
Thank you
