# Technical Decisions

## Stack & Runtime
- **Frontend:** Next.js 16 (App Router, Turbopack), React 19, TypeScript, Tailwind CSS v4, TanStack Query, React Hook Form + Zod, `html5-qrcode`, `react-toastify`.
- **Backend:** Express 5, TypeScript, Zod, Helmet, CORS with credentials, signed HttpOnly cookies, `express-rate-limit`.
- **Database:** PostgreSQL (Neon `neondb`), Prisma 7 (`@prisma/adapter-pg`), client generated to `backend/src/generated/prisma`.
- **Node:** Requires Node `>=22.0.0`. Use `mise exec node@26 --` when running commands in this environment.

## Order Status Lifecycle (Existing Prisma Enum)
`PENDING` → `ACCEPTED` → `PREPARING` → `READY_FOR_PICKUP` → `COMPLETED`  
Terminal alternatives: `REJECTED`, `CANCELLED`, `EXPIRED`.

## QR Security & Expiry Strategy
- `QRPickup` model stores `tokenHash` (`@unique`), `issuedAt`, `expiresAt`, `consumedAt`, `revokedAt`, `consumedById`, `isActive`.
- Raw token is never stored in DB (only hash).
- Rate-limited via `qrPickupLimiter` (`SENSITIVE_RATE_LIMIT_MAX` per 15 min).

## Budget & Order Totals
- Server recalculates totals using `OrderItem` snapshots (`unitPriceSnapshot`, `productNameSnapshot`, `categoryIdSnapshot`, `lineTotal`).
- Monthly budget stored in `MonthlyBudget` (`@@unique([customerId, month])`).

## Payment Strategy
- `Payment` model enforces one payment per order (`orderId @unique`), `method: CASH`, `status: CONFIRMED`.
- Prevents duplicate payment confirmation at DB constraint level as well as service level.
