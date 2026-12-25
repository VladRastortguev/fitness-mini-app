# Admin Panel

## Architecture

The Admin Panel is part of the existing React frontend.

Route:

/admin

Backend:

NestJS REST API.

## Authentication

Admin authentication uses Telegram OpenID Connect.

Flow:

Authorization Code + PKCE S256.

Scopes:

- openid
- profile

OIDC endpoints are provided by Telegram:

- https://oauth.telegram.org/auth
- https://oauth.telegram.org/token
- https://oauth.telegram.org/.well-known/jwks.json

The ID Token must be verified server-side.

## Sessions

Admin browser sessions use HttpOnly cookies.

Database:

AuthSession.

Session type:

ADMIN_OIDC.

Only SHA-256 hashes of session tokens are stored in PostgreSQL.

Admin login does not use Mini App initData.

## Roles

- ADMIN
- SUPER_ADMIN

Only SUPER_ADMIN can manage administrator roles.

SUPER_ADMIN is bootstrapped using SUPER_ADMIN_TELEGRAM_ID.

## Admin API

| Method | Endpoint | Purpose |
|---|---|---|
| GET | /api/v1/admin-auth/login | Start OIDC login |
| GET | /api/v1/admin-auth/callback | Complete OIDC login |
| GET | /api/v1/admin-auth/me | Current admin |
| POST | /api/v1/admin-auth/logout | Revoke session |
| GET | /api/v1/admin/overview | Dashboard statistics |
| GET | /api/v1/admin/users | Search users |
| GET | /api/v1/admin/users/:id | User details |
| PATCH | /api/v1/admin/users/:id/status | Block or activate user |
| PATCH | /api/v1/admin/users/:id/role | Assign or revoke ADMIN |
| GET | /api/v1/admin/moderation | Pending content |
| PATCH | /api/v1/admin/moderation/:type/:id | Approve or reject |
| GET | /api/v1/admin/tasks | Admin tasks |
| PATCH | /api/v1/admin/tasks/:id/assign | Assign task |
| PATCH | /api/v1/admin/tasks/:id/status | Change task status |
| GET | /api/v1/admin/notifications | Admin notifications |
| PATCH | /api/v1/admin/notifications/:id/read | Mark as read |

## User privacy

The general Admin Panel does not automatically grant access
to personal menstrual cycle data or personal food diary records.

## Content moderation

Supported entity types:

- EXERCISE
- WORKOUT_PROGRAM
- FOOD_PRODUCT

Approved personal content is moved into the global catalog.

Rejected content remains private to its owner.

All moderation actions are recorded in ContentModerationEvent.