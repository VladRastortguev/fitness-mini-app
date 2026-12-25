# Database Architecture

## Database

- PostgreSQL 18
- Prisma ORM 8
- Prisma contract-first architecture

## Source of truth

The database model is described in:

`apps/backend/src/prisma/contract.prisma`

Generated contract artifacts:

- `contract.json`
- `contract.d.ts`

Do not edit generated files manually.

## Prisma integration

Prisma client:

`apps/backend/src/prisma/db.ts`

NestJS service:

`apps/backend/src/prisma/prisma.service.ts`

NestJS module:

`apps/backend/src/prisma/prisma.module.ts`

The Prisma client is initialized once during application startup
and closed during application shutdown.

## Database migrations

Migrations are stored in:

`apps/backend/migrations/app/`

Contract snapshots:

`apps/backend/migrations/snapshots/`

## Workflow for contract changes

1. Edit `contract.prisma`.
2. Emit contract:

   `pnpm --filter ./apps/backend contract:emit`

3. Plan migration:

   `pnpm --filter ./apps/backend exec prisma migration plan --name <name>`

4. Review migration:

   `pnpm --filter ./apps/backend exec prisma migration show <migration-directory>`

5. Check migrations:

   `pnpm db:migration:check`

6. Apply migration:

   `pnpm db:migrate`

7. Verify database:

   `pnpm db:verify`

## Current database rules

- A user can have only one active fitness goal.
- A user can have only one active workout program.
- A user can have only one current nutrition target.
- Only one non-deleted SUPER_ADMIN is allowed.
- Workout programs contain seven day slots per week.
- Completed workout history is stored independently from templates.
- Food diary entries preserve nutrition snapshots.
- User-owned content is separated from global catalog records.
- Moderation events and administrative audit logs are retained.

## Local development

Start PostgreSQL:

`pnpm db:up`

Check PostgreSQL:

`pnpm db:status`

Check Prisma connection:

`pnpm db:check`

Run Backend:

`pnpm dev:backend`