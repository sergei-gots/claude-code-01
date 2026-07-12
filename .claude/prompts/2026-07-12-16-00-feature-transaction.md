# New Feature - Create Transactions Module

## Context

### Project

- NestJS
- Next.js
- PostgreSQL
- Prisma

### Existing functionality

- User
- JWT Authentication
- Categories
- Frontend authentication

### Authorization Rules

- Every operation is performed in the context of the authenticated user.
- List endpoints return only resources owned by the current user.
- Any operation on another user's resource must return `Forbidden`.

### Prisma conventions

- Primary keys follow existing project conventions.
- New models should use the same id strategy as existing models.

### Architecture:

- CQRS
- Feature Sliced Design (FSD)
- We use `class-validator` for DTO validation
- Keep business logic inside handlers and services, not controllers

### Patterns

- Use `/apps/src/catigories` as the reference implementation for backend modules
- Follow the same folder structure, CQRS organization, DTO conventions, validation, and coding style

### Query Parameters

- Design request DTOs for filtering, pagination and sorting where appropriate.
- Use validation decorators for all query parameters.

### Constraints

- Follow existing project conventions.
- Reuse existing modules whenever possible.
- Do not introduce new libraries without discussion.
- Keep the implementation consistent with the existing architecture.
- Build the project after implementation.
- Run lint if project configuration requires it.

## Goal

Implement backend for `Transactions module`

## Data Model

### New Entity

- New Entitiy `Transaction` in `schema.prisma` with fields:
  - `id`
  - `amount` (Decimal)
  - `type` (Enum: INCOME, EXPENSE)
  - `description` (String, nullable)
  - `date` (DateTime)
  - `categoryId` (reference to `Category`)
  - `userId` (reference to `User`)
  - `createdAt` (DateTime, @default(now()))

### Relations

- Update models `User` and `Category` - add references to transactions `Transaction[]`

### Migrations

- After changes in the schema: create and apply migrations:

  ```
    npx prisma migrate dev --name add-transactions
  ```

## API

### Endpoints

- `POST /transactions` - create transaction
- `GET /transactions` - get transactions list by query parameters `dateFrom`, `dateTo`, `type`, `categoryId` (by user)
- `GET /transactions/summary` - get aggregation result by <b>mandatory</b> query parameteres `month` and `year` (by user)
- `GET /transactions/:id` - get transaction by `id`
- `PATCH /transactions/:id` - update transaction by `id`
- `DELETE /transactions/:id` - delete transaction by `id`throw.

## Documentation

- Update README.md and CLAUDE.md when architecture or workflows change.
- Save plan for feature in `.-claude/plans/<YYYY-MM-DD-HH-MM>-feature-<name>-plan.md`
