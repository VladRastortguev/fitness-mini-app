# Backend

NestJS REST API for Fitness Mini App.

## Stack

- NestJS 12
- TypeScript
- Node.js 26
- PostgreSQL 18
- Prisma ORM 8
- Vitest
- Oxlint

## Development

Run from the repository root:

```powershell
pnpm dev:backend
```

## Build

```powershell
pnpm --filter ./apps/backend build
```

## Production

```powershell
pnpm --filter ./apps/backend start:prod
```

## Tests

```powershell
pnpm --filter ./apps/backend test
pnpm --filter ./apps/backend test:e2e
```

## Database

Prisma contract:

`src/prisma/contract.prisma`

Prisma client:

`src/prisma/db.ts`

Prisma configuration:

`prisma.config.ts`

Generate contract:

```powershell
pnpm --filter ./apps/backend contract:emit
```

Check PostgreSQL connection:

```powershell
pnpm --filter ./apps/backend db:check
```

## API

Base prefix:

`/api/v1`

Health endpoint:

`GET /api/v1/health`