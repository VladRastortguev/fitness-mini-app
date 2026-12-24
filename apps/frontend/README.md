# Frontend

Frontend application for Fitness Mini App.

## Stack

- React 19
- TypeScript
- Vite 8
- Oxlint

## Application areas

- Telegram Mini App
- Admin Panel

Both interfaces are part of the same frontend application.

## Development

Run from the repository root:

```powershell
pnpm dev:frontend
```

Local address:

http://127.0.0.1:5173

## Build

```powershell
pnpm --filter ./apps/frontend build
```

## Lint

```powershell
pnpm --filter ./apps/frontend lint
```

## Configuration

Vite configuration:

`vite.config.ts`

Application entry point:

`src/main.tsx`

Root component:

`src/App.tsx`