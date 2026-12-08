
# Restaurant SaaS

A QR-first, multi-tenant Restaurant Management SaaS platform designed for restaurants in India.

## Project Overview

Restaurant SaaS aims to simplify restaurant operations through digital ordering and centralized management.

## Key Features

- QR-based digital menu and ordering
- Restaurant owner dashboard
- Multi-tenant architecture
- User authentication
- Role-based access control
- Menu and restaurant management

## Technology Stack

- Next.js
- React
- TypeScript
- Tailwind CSS
- Supabase
- Prisma ORM
- Better Auth
- PostgreSQL

## Current Status

Currently under active development.
Core authentication, restaurant management architecture and initial database models are being developed.

## Vision

To make modern restaurant technology accessible to small and medium-sized restaurants across India.

# mise. Restaurant SaaS

A responsive owner dashboard and modular-monolith foundation built with Next.js App Router, React, TypeScript, Tailwind CSS 4, Prisma ORM 7, PostgreSQL, and Better Auth.

The dashboard's operational figures remain isolated frontend demonstration data. Owner accounts, server-managed sessions, and restaurant membership authorization use PostgreSQL when the database is configured and reachable.

## Requirements

- Node.js 20.19+ (the Prisma CLI requires Node 20.19+)
- npm
- PostgreSQL 14+ for live authentication and database features

## Install and run

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). New owners can register at `/register`; existing owners sign in at `/login`. Production runs must use HTTPS and a trusted reverse proxy that replaces inbound `X-Forwarded-For` values with the actual client address for rate limiting.

## Environment variables

Copy `.env.example` to `.env` and configure values supplied by your database and deployment provider:

- `DATABASE_URL` — PostgreSQL runtime connection string. Keep it server-side.
- `DIRECT_URL` — optional direct PostgreSQL connection used by Prisma CLI migrations where the runtime URL is pooled.
- `BETTER_AUTH_SECRET` — unique random server-only secret of at least 32 characters. Generate one with `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"`; do not commit it or reuse the example placeholder.
- `BETTER_AUTH_URL` — optional canonical application origin. Defaults to `NEXT_PUBLIC_APP_URL`, then `http://localhost:3000`.
- `NEXT_PUBLIC_APP_URL` — public application origin; it must not contain credentials.
- `SUPABASE_URL`, `SUPABASE_STORAGE_BUCKET`, and `SUPABASE_SERVICE_ROLE_KEY` — optional server-only image upload settings. Create a **private** Storage bucket first. Keep the service-role key out of frontend code and Git. Until these values and the bucket are configured, menu CRUD works but image uploads return a clear unavailable message.

`.env` is ignored by Git. Prisma CLI loads environment values through `prisma.config.ts`. No database credentials are included in this repository.

### PostgreSQL TLS

Place the Supabase project CA certificate at `certs/supabase-prod-ca.crt` in the project root. The shared server-side connection helper adds `sslmode=verify-full` and an absolute Windows-compatible `sslrootcert` path at runtime; it does not modify `.env`. This applies to both the Prisma 7 `pg` adapter and Prisma CLI configuration. The CA certificate is public trust material rather than a credential, so keep the file available in deployed runtime artifacts. Missing certificates fail closed; TLS verification is never disabled.

## Authentication and authorization

- Better Auth handles email/password registration, login, logout, password hashing, and database-backed sessions. Password hashes are stored in Better Auth's `Account` table; passwords are never stored in plaintext.
- Session cookies are HttpOnly and SameSite=Lax. Secure is enabled when the configured base URL uses HTTPS. Sessions expire after seven days and refresh on activity at most once per day.
- Better Auth applies database-backed rate limits: five sign-in attempts per minute, five registration attempts per hour, and a 120-request general limit per minute. Configure the deployment proxy to sanitize and set `X-Forwarded-For`; do not trust user-supplied forwarding headers.
- Registration creates an account first, then the server creates a restaurant and OWNER membership using the authenticated session user ID. Client requests cannot choose a user ID, restaurant ID, or role. A user with an account but no membership can finish setup at `/onboarding`.
- The dashboard resolves the current session and restaurant membership on the server. `requireRestaurantScope` verifies the session user, selected restaurant, and allowed role before returning a tenant scope. Tenant data repositories must use that scope and filter by its restaurant ID.
- Dashboard access is limited to OWNER and MANAGER roles. ADMIN and STAFF do not currently have dashboard access.
- Email verification is not enforced because no transactional email sender is configured. Add and verify an email delivery provider before relying on account email ownership in production.
- Registration and session behavior is covered by isolated in-memory auth tests. Those tests do not create accounts in Supabase.

## Database setup and migrations

Run schema validation and client generation without modifying the database:

```bash
npm run db:validate
npm run db:generate
```

The owner authentication schema adds `Session`, `Account`, `Verification`, and `RateLimit`, plus `User.emailVerified`. The migration also makes `User.displayName` required; the existing database had no user rows when this was checked. The migration is additive to existing data and contains no reset or drop operations. Review `prisma/migrations/20261031_owner_auth/migration.sql`, configure a reachable database, then apply it with:

```bash
npx prisma migrate deploy
```

Do not use reset commands on a database containing data. A migration is not considered live-applied until Prisma confirms it against the configured PostgreSQL database.

## Checks

```bash
npm run test:auth
npm run typecheck
npm run lint
npm run test:menu
```

## Restaurant menu management

Open `/menu` while signed in as a restaurant OWNER or MANAGER. The module supports restaurant-scoped categories, item create/edit/archive, availability, dietary labels, integer-minor-unit prices, variants, modifier groups/options, search/filter/pagination, category ordering, a draft/publish control, and a read-only preview at `/menu/preview`. Each API request resolves the current restaurant from the Better Auth session and an OWNER/MANAGER membership; request bodies never select a tenant, user, or role. Menu image bytes are uploaded to Supabase Storage, not PostgreSQL; stored paths are tenant-prefixed and served via short-lived signed URLs.

The additive schema migration is `prisma/migrations/20261101_menu_management/migration.sql`. It adds menu fields and modifier/variant tables and constraints without dropping tables or deleting existing rows. Review and apply it only when the configured PostgreSQL endpoint is reachable:

```bash
npx prisma migrate status
npx prisma migrate deploy
```

Do not use `prisma migrate reset` or `db push` on a database containing application data. When the app is configured for a private pooler endpoint, use the project's verified TLS CA settings for migration commands.

The database health endpoint is `GET /api/health/database`. It returns only available/unavailable status and does not return connection details.

## Project structure

- `src/app/` — App Router pages, authentication API, owner setup endpoint, and database health endpoint
- `src/components/` — owner dashboard shell, auth forms, theme, and dashboard UI
- `src/lib/server/` — Prisma client, Better Auth, session/membership authorization, tenant role policy, and scoped repositories
- `prisma/schema.prisma` — tenant, menu, and authentication schema
- `prisma/migrations/` — ordered PostgreSQL migrations
- `src/lib/demo-data.ts` — frontend-only dashboard sample records
