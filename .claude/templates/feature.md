# New Feature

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

### Architecture:

- CQRS
- Feature Sliced Design (FSD)
- We use `class-validator` for DTO validation
- Keep business logic inside handlers and services, not controllers

### Patterns

- Use `/apps/src/catigories` as the reference implementation for backend modules
- Follow the same folder structure, CQRS organization, DTO conventions, validation, and coding style

### Constraints

- Follow existing project conventions.
- Reuse existing modules whenever possible.
- Do not introduce new libraries without discussion.
- Keep the implementation consistent with the existing architecture.
- Build the project after implementation.
- Run lint if project configuration requires it.

## Goal

[]

## Data Model

- New Entities

- Relations

- Prisma changes

- Migrations

## API

- endpoints
- request DTOs
- response DTOs
- validation
- authorization

## SQRS

- Commands
- Queries
- Handlers
- interaction with other modules

## Frontend

- new pages
- FSD layers
- forms
- API integration
- routing

## Acceptance Criteria

[]

## Documentation

- Update README.md and CLAUDE.md when architecture or workflows change.
- Save plan for feature in `.-claude/plans/<DD-MM-YY--HH-MM-><feature-name>-plan.md`
