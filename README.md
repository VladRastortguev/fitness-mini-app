# Fitness Mini App

Telegram fitness platform.

## Architecture

### Frontend

- React
- TypeScript
- Vite

Frontend contains:
- Telegram Mini App
- Admin Panel

### Backend

- NestJS 12
- TypeScript
- REST API
- Telegram Bot (planned)

### Database

- PostgreSQL 18
- Prisma ORM 8

### Infrastructure

- pnpm workspaces
- Docker Compose
- Node.js 26

### Planned technologies

- grammY — Telegram Bot
- pg-boss — background jobs
- S3-compatible storage — media files

## Project structure

```text
fitness-mini-app/
│
├── apps/
│   ├── frontend/
│   │   ├── src/
│   │   └── package.json
│   │
│   └── backend/
│       ├── src/
│       │   └── prisma/
│       ├── scripts/
│       └── package.json
│
├── packages/
│
├── docs/
│
├── infrastructure/
│
├── docker-compose.yml
├── package.json
├── pnpm-lock.yaml
└── pnpm-workspace.yaml
```

## Requirements

- Node.js 26.13.0
- pnpm 12.30.1
- Git
- Docker Desktop

Check versions:

```powershell
node --version
pnpm --version
git --version
docker --version
docker compose version
```

## Installation

Install project dependencies:

```powershell
pnpm install --frozen-lockfile
```

Create local environment file:

```powershell
Copy-Item apps/backend/.env.example apps/backend/.env
```

Configure `DATABASE_URL` in `apps/backend/.env`.

## PostgreSQL

Start PostgreSQL:

```powershell
pnpm db:up
```

Check container:

```powershell
pnpm db:status
```

Check database connection through Prisma ORM 8:

```powershell
pnpm db:check
```

Stop PostgreSQL:

```powershell
pnpm db:down
```

## Development

Start Frontend:

```powershell
pnpm dev:frontend
```

Frontend:

http://127.0.0.1:5173

Start Backend in a separate terminal:

```powershell
pnpm dev:backend
```

Backend health endpoint:

http://127.0.0.1:3000/api/v1/health

## Prisma ORM

Prisma contract:

`apps/backend/src/prisma/contract.prisma`

Prisma configuration:

`apps/backend/prisma.config.ts`

Database client:

`apps/backend/src/prisma/db.ts`

Generate contract artifacts:

```powershell
pnpm --filter ./apps/backend contract:emit
```

Generated files:

- `contract.json`
- `contract.d.ts`

Both files must be committed to Git.

Database initialization and migrations will be performed after the final domain contract is prepared.

## Quality checks

Build:

```powershell
pnpm build
```

Lint:

```powershell
pnpm lint
```

Unit tests:

```powershell
pnpm test
```

End-to-end tests:

```powershell
pnpm --filter ./apps/backend test:e2e
```

## API

Base API prefix:

`/api/v1`

Current health endpoint:

`GET /api/v1/health`

## Development checkpoints

- CP0 — Infrastructure and local environment
- CP1 — Domain database model and database integration
- CP2 — Authentication, roles and user profile
- CP3 — Admin Panel
- CP4 — Exercise catalog
- CP5 — Workout program catalog
- CP6 — Program activation and calendar
- CP7 — Workout execution and journal
- CP8 — Body measurements and progress
- CP9 — Food products and moderation
- CP10 — Calorie calculator and food diary
- CP11 — Menstrual cycle calendar
- CP12 — Analytics
- CP13 — Telegram Bot and notifications
- CP14 — Educational materials
- CP15 — Testing and release

## Documentation

- [Database Architecture](docs/DATABASE.md)
- [Development Roadmap](docs/DEVELOPMENT_ROADMAP.md)
- [Authentication and User Profile](docs/AUTH_AND_PROFILE.md)
- [Admin Panel](docs/ADMIN_PANEL.md)