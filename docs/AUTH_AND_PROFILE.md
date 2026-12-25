# Authentication and User Profile

## Authentication architecture

The project uses Telegram Mini App authentication.

The frontend sends the raw Telegram WebApp.initData string
to the backend.

The backend validates:

- Telegram HMAC-SHA-256 signature
- auth_date
- Telegram user ID
- Telegram user data

The backend never trusts initDataUnsafe.

## Authentication endpoint

POST /api/v1/auth/telegram

Request:

{
  "initData": "<raw Telegram initData>",
  "timezone": "Europe/Helsinki"
}

Response:

{
  "accessToken": "...",
  "tokenType": "Bearer",
  "expiresAt": "...",
  "user": {
    "id": "...",
    "firstName": "...",
    "role": "USER"
  }
}

The access token is an opaque random session token.

The database stores only its SHA-256 hash.

## Session management

- Session type: MINI_APP
- Default session lifetime: 7 days
- Revocation: AuthSession.revokedAt
- Expiration: AuthSession.expiresAt

Authenticated requests use:

Authorization: Bearer <accessToken>

## Authentication endpoints

| Method | Endpoint | Description |
|---|---|---|
| POST | /api/v1/auth/telegram | Telegram login |
| GET | /api/v1/auth/me | Current user |
| POST | /api/v1/auth/logout | Revoke session |

## User profile endpoints

All endpoints require authentication.

| Method | Endpoint | Description |
|---|---|---|
| GET | /api/v1/profile | Get profile |
| PATCH | /api/v1/profile | Update profile |
| PATCH | /api/v1/profile/settings | Update settings |
| PUT | /api/v1/profile/goal | Set primary goal |
| DELETE | /api/v1/profile/goal | Cancel primary goal |

## Profile fields

- birthDate
- calculationSex
- heightCm
- trainingExperience
- activityLevel

## Settings fields

- timezone
- language
- weightUnit
- heightUnit

## Goal rules

Only one active primary goal is allowed per user.

When a new goal is selected:

1. The previous active goal becomes CANCELLED.
2. The new goal becomes ACTIVE.
3. The operation runs in a database transaction.

## Roles

- USER
- ADMIN
- SUPER_ADMIN

SUPER_ADMIN is bootstrapped using:

SUPER_ADMIN_TELEGRAM_ID

API role assignment:

PATCH /api/v1/admin/users/:userId/role

Only SUPER_ADMIN can execute this operation.

SUPER_ADMIN cannot be assigned through this API.

## Telegram Mini App requirements

The application must be opened from Telegram.

The frontend sends:

Telegram.WebApp.initData

The application must not use:

Telegram.WebApp.initDataUnsafe

## Admin authentication

The Admin Panel browser authentication will use Telegram OIDC
Authorization Code Flow with PKCE in CP3.

The session model already supports ADMIN_OIDC.