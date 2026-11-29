# Spec: BLOOM Fullstack Migration — V1

## Objective
Transform BLOOM (`bloomstore-materialyou`) from a browser-only `localStorage` prototype into a production-ready, zero-cost (`$0`, no credit card) fullstack floral e-commerce web application backed by a real PostgreSQL database, secure server-side authentication and authorization, transactional checkout/inventory management, cloud object storage for product images, and server-side order tracking synchronization—while preserving the existing Material You frontend visual design, responsiveness, animations, and bilingual (`id`/`en`) experience.

## Tech Stack
- **Hosting & Serverless API:** Vercel Hobby (`$0`, no credit card, non-commercial/educational use)
- **Backend Framework:** Hono (`hono`) with TypeScript and Zod (`zod`) boundary validation
- **Database:** Neon Serverless Postgres (`$0`, no credit card) via `@neondatabase/serverless` (`Pool` for `db.transaction()` support) in production, and `@electric-sql/pglite` for zero-config local/test PostgreSQL
- **ORM & Migrations:** Drizzle ORM (`drizzle-orm`) + Drizzle Kit (`drizzle-kit`)
- **File / Image Storage:** Vercel Blob (`@vercel/blob`) in production (`BLOB_READ_WRITE_TOKEN`), with local filesystem `.data/uploads` fallback in local development
- **Frontend:** Existing vanilla HTML/CSS/JS Material You UI served statically from `public/`

## Commands
```bash
npm run dev          # Start local fullstack server (static public/ + /api/* + auto PGlite/Neon DB)
npm run db:generate  # Generate Drizzle SQL migrations from server/db/schema.ts
npm run db:migrate   # Run Drizzle SQL migrations against DATABASE_URL
npm run db:seed      # Seed initial catalog, coupons, reviews, and admin/sample records
npm test             # Run automated unit and API integration tests (Vitest + PGlite)
npm run typecheck    # Run TypeScript check (npx tsc --noEmit)
```

## Project Structure
```text
api/
  index.ts                # Vercel Serverless Function entrypoint (Hono + Neon + Vercel Blob)
server/
  app.ts                  # Hono application factory accepting injected db, storage, and config
  dev.ts                  # Local Node server (@hono/node-server) with static serving & PGlite fallback
  db/
    schema.ts             # PostgreSQL Drizzle schema (users, sessions, products, cart, orders, reviews, coupons)
    index.ts              # Neon Pool DB connector
    local.ts              # PGlite connector + Drizzle migrator for local dev and tests
    seed.ts               # Idempotent seed logic + initial data definitions
  lib/
    auth.ts               # scrypt password hashing, session token hashing, HTTP-only cookie helpers
    errors.ts             # Uniform { error: { code, message, details? } } response helpers
    pricing.ts            # Authoritative server-side size pricing, delivery fee, and coupon calculations
    tracking.ts           # Server-side tracking schedule builder & lazy syncOrderProgress()
    rate-limit.ts         # DB-backed auth rate limiter
    storage.ts            # Storage adapter (Vercel Blob in prod, local disk in dev)
  routes/
    auth.ts               # /api/auth/*
    bootstrap.ts          # /api/bootstrap
    products.ts           # /api/products & /api/products/:id/reviews
    cart.ts               # /api/cart/*
    wishlist.ts           # /api/wishlist/*
    coupons.ts            # /api/coupons/validate
    orders.ts             # /api/orders/* & /api/tracking/:query
    reviews.ts            # /api/reviews/*
    admin.ts              # /api/admin/* & /api/admin/upload
drizzle/                  # Generated SQL migrations
public/                   # Static frontend (12 HTML pages, css/, js/, assets/)
tests/                    # Vitest integration & unit tests against in-memory PGlite
```

## Code Style & API Contract
- Every API error uses `{ error: { code: string, message: string, details?: unknown } }`.
- Validate all incoming payloads with Zod at route boundaries; reject invalid payloads with `422` (`VALIDATION_ERROR`).
- Never return `passwordHash` or raw session tokens in responses.
- Keep functions focused, small, and typed end-to-end without `any` leakage.

## Testing Strategy
- **Framework:** Vitest (`tests/*.test.ts`) running against fresh in-memory PostgreSQL (`PGlite`) per test suite.
- **Coverage:** Auth & RBAC boundaries, rate limiting, product catalog & filtering, cart/wishlist isolation, server-side checkout pricing/coupon validation, atomic stock deduction & idempotency key deduplication, order cancellation restock, tracking sync & PII masking, review verification, admin CRUD, and image upload magic-byte validation.
- **Browser E2E:** Verify live pages in headless/DevTools browser against `npm run dev` with zero console errors.

## Boundaries
- **Always:** Validate all inputs with Zod; run `db.transaction()` for order creation and cancellation restock; enforce `requireAuth`/`requireAdmin` and resource ownership checks; run `npm test` and `npm run typecheck` after changes.
- **Ask first:** Changing payment integration to real gateway, adding email providers, or changing hosting platform.
- **Never:** Commit `.env` or secrets; expose `passwordHash` or admin credentials in `public/`; trust client-supplied prices, discounts, or user roles.

## Success Criteria
1. All 12 storefront and admin pages work seamlessly against PostgreSQL and Hono REST APIs without `localStorage` data storage (keeping only theme & language prefs in `localStorage`).
2. `npm test` and `npm run typecheck` pass cleanly.
3. Local fullstack server (`npm run dev`) starts, migrates, seeds, and serves the app cleanly; browser E2E checks confirm zero console/network errors across auth, cart, checkout, payment, tracking, reviews, and admin CRUD.
4. Vercel configuration (`vercel.json`, `api/index.ts`, `public/`) deploys cleanly on Vercel Hobby + Neon + Vercel Blob at `$0`.

## Out of Scope (Deferred to V2)
- Real payment gateway integration (Midtrans production requires merchant verification & transaction fees).
- Transactional email verification / password reset emails (Resend requires custom domain for external recipients).
- OAuth social login (Google OAuth).
