# User Authentication Design

## Overview

Add user authentication to Shipr so every user must sign up, confirm their email, and log in before accessing the app. All existing entities (Checks, Heartbeats, AlertChannels, EnvironmentVariables, Tags) become user-scoped.

## Decisions

- **Auth library:** Passport.js with `passport-local` strategy
- **Session management:** Server-side sessions stored in Redis (already running for BullMQ)
- **Session middleware:** `express-session` with `connect-redis` store
- **Password hashing:** bcrypt
- **Email:** Resend (already configured)
- **Unconfirmed users:** Blocked completely — cannot access the app until email is confirmed

## Route Structure

| Route                            | Purpose                                          | Auth Required |
| -------------------------------- | ------------------------------------------------ | ------------- |
| `/`                              | Landing page (public)                            | No            |
| `/auth/login`                    | Two-step login (email → password)                | No            |
| `/auth/signup`                   | Two-step signup (email → password → check email) | No            |
| `/auth/confirm-email?token=xxx`  | Email confirmation handler                       | No            |
| `/auth/forgot-password`          | Request password reset                           | No            |
| `/auth/reset-password?token=xxx` | Set new password                                 | No            |
| `/app/*`                         | All authenticated app routes                     | Yes           |

Existing routes (`/`, `/playground`, `/checks/:id`, etc.) move under `/app/` prefix.

## Data Model

### New: `users` table

```sql
CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  hash_id VARCHAR(64) UNIQUE NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  is_email_confirmed BOOLEAN DEFAULT FALSE,
  email_confirmation_token VARCHAR(255),
  email_confirmation_expires_at TIMESTAMP WITH TIME ZONE,
  password_reset_token VARCHAR(255),
  password_reset_expires_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
```

### Modified tables

Add `user_id INTEGER REFERENCES users(id)` to:

- `checks` (replace existing text `user_id` column)
- `heartbeats`
- `alert_channels`
- `environment_variables`
- `tags`

## Auth Flows

### Signup (Two-Step)

**Screen 1 — Email input:**

- Email field + "Continue" button
- Client-side email format validation

**Screen 2 — Password input:**

- Shows entered email with "back" option
- Password field + "Create Account" button
- `POST /api/auth/signup` → creates user, sends confirmation email

**Screen 3 — Check Your Email:**

- "We sent a confirmation link to {email}"
- "Resend email" link → `POST /api/auth/resend-confirmation`

**Confirmation link** (`/auth/confirm-email?token=xxx`):

- `GET /api/auth/confirm-email?token=xxx`
- Verifies token + expiry, sets `is_email_confirmed = true`
- Creates session (auto-login)
- Redirects to `/app`

### Login (Two-Step)

**Screen 1 — Email input:**

- Email field + "Continue" button
- Links to signup

**Screen 2 — Password input:**

- Shows entered email with "back" option
- Password field + "Log In" button
- "Forgot password?" link
- `POST /api/auth/login` → validates credentials, checks email confirmed, creates session
- Redirects to `/app`

### Forgot Password

**Screen 1 — Email input:**

- `POST /api/auth/forgot-password` → generates reset token, sends email
- Shows "Check your email" message regardless (no user enumeration)

**Screen 2 — Reset Password** (`/auth/reset-password?token=xxx`):

- New password field + "Reset Password" button
- `POST /api/auth/reset-password` → verifies token, updates password hash
- Redirects to `/auth/login`

### Logout

- `POST /api/auth/logout` → destroys session
- Redirects to `/auth/login`

## Backend Architecture

### New Files

- `backend/src/models/User.ts` — Sequelize User model
- `backend/src/routes/auth.ts` — Auth API routes
- `backend/src/middleware/auth.ts` — `requireAuth` middleware
- `backend/src/config/passport.ts` — Passport local strategy config
- `backend/src/config/session.ts` — Session + Redis store config
- `backend/migrations/007_create_users.sql` — Migration

### Middleware Stack Changes

Add to `index.ts` (before route handlers):

1. `express-session` with Redis store
2. `passport.initialize()`
3. `passport.session()`

### Route Protection

- `requireAuth` middleware checks `req.isAuthenticated()` AND `req.user.isEmailConfirmed`
- Applied to all `/api/*` routes except `/api/auth/*` and `/api/health`
- All data queries filter by `req.user.id`

### API Endpoints

| Method | Endpoint                        | Description               |
| ------ | ------------------------------- | ------------------------- |
| POST   | `/api/auth/signup`              | Create account            |
| POST   | `/api/auth/login`               | Log in                    |
| POST   | `/api/auth/logout`              | Log out                   |
| GET    | `/api/auth/me`                  | Get current user          |
| GET    | `/api/auth/confirm-email`       | Confirm email             |
| POST   | `/api/auth/resend-confirmation` | Resend confirmation email |
| POST   | `/api/auth/forgot-password`     | Request password reset    |
| POST   | `/api/auth/reset-password`      | Reset password with token |

## Frontend Architecture

### New Files

- `frontend/src/pages/auth/LoginPage.tsx` — Two-step login
- `frontend/src/pages/auth/SignupPage.tsx` — Two-step signup
- `frontend/src/pages/auth/ForgotPasswordPage.tsx` — Forgot password
- `frontend/src/pages/auth/ResetPasswordPage.tsx` — Reset password
- `frontend/src/pages/auth/ConfirmEmailPage.tsx` — Handles confirmation redirect
- `frontend/src/pages/LandingPage.tsx` — Public landing page
- `frontend/src/hooks/useAuth.ts` — Auth context/hook (calls `/api/auth/me`)
- `frontend/src/components/AuthGuard.tsx` — Route protection wrapper

### Router Changes

```tsx
// Public routes
"/" → LandingPage
"/auth/login" → LoginPage
"/auth/signup" → SignupPage
"/auth/forgot-password" → ForgotPasswordPage
"/auth/reset-password" → ResetPasswordPage
"/auth/confirm-email" → ConfirmEmailPage

// Protected routes (wrapped in AuthGuard)
"/app" → Layout with sidebar
"/app/checks" → ChecksList
"/app/checks/:hashId" → CheckDetail
"/app/playground" → Playground
// ... all existing routes under /app prefix
```

### Auth Hook

`useAuth()` hook backed by TanStack Query:

- Calls `GET /api/auth/me` on mount
- Returns `{ user, isLoading, isAuthenticated }`
- `AuthGuard` uses this to redirect unauthenticated users to `/auth/login`

### Axios Configuration

- Add `withCredentials: true` to axios client (sends session cookie)
- Add response interceptor: on 401, redirect to `/auth/login`

## Email Templates

### Confirmation Email

- Subject: "Confirm your email — Shipr"
- Body: Welcome message + confirmation link
- Link: `{APP_URL}/auth/confirm-email?token={token}`
- Token expires in 24 hours

### Password Reset Email

- Subject: "Reset your password — Shipr"
- Body: Reset instructions + link
- Link: `{APP_URL}/auth/reset-password?token={token}`
- Token expires in 1 hour

## Implementation Order

1. **Database:** Migration for users table + userId columns on existing tables
2. **Backend model:** User.ts with Sequelize
3. **Session + Passport:** Configure session store, passport strategy
4. **Auth routes:** signup, login, logout, confirm-email, forgot/reset password
5. **Auth middleware:** requireAuth, apply to existing routes
6. **Scope existing queries:** Add userId filter to all data queries
7. **Frontend auth hook + guard:** useAuth, AuthGuard
8. **Frontend auth pages:** Login, Signup, ForgotPassword, ResetPassword, ConfirmEmail
9. **Frontend routing:** Restructure under /app, add public routes
10. **Landing page:** Simple public landing page
