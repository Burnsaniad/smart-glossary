# Implementation Plan — Smart Grocery Planner & QR Pickup System

**Project Directory:** `~/Projects/smart-glossary/`  
**Branch:** `dev` (commit `da91589`)  
**Audit Date:** 2026-12-30  

## 1. Audit Summary

The application is built on **Next.js 16 (App Router, TypeScript, Tailwind CSS v4, TanStack Query, React Hook Form + Zod, Framer Motion, GSAP, `html5-qrcode`, `react-toastify`)**, **Express 5 (TypeScript, Helmet, CORS, rate limiting, Zod)**, **Prisma 7**, and **PostgreSQL (Neon `neondb`)**.

All core domain models, REST API routes, and UI pages for requirements 51–66 **already exist** in the codebase:
- **Backend tests:** 16/16 test files passed (125/125 tests), `type-check` passed, `lint` passed.
- **Database:** 8 Prisma migrations applied; schema is up to date on Neon PostgreSQL.
- **Frontend tests:** 29/30 test files passed (91/92 tests). `type-check` (after `next typegen`) and `lint` passed.
  - **Known failure:** `frontend/src/components/customer/customer-catalogue.test.tsx:253` (`shows out-of-stock products and prevents adding them to the cart` — `toBeVisible()` fails on `<p class="mt-1 text-sm font-medium text-rose-700" />`).

## 2. Existing Architecture & Key Modules

### Backend (`backend/src/modules/`)
- `auth/` — Registration, login, logout, session cookie, role-based auth (`CUSTOMER`, `SHOP_OWNER`, `SHOP_STAFF`, `ADMIN`).
- `shops/` — Shop registration, admin approval, shop management, staff management.
- `catalogue/` — Shop categories, products, availability/stock, Cloudinary image upload.
- `grocery-lists/` — Customer grocery lists & items per shop.
- `budgets/` — Monthly budget CRUD & `/check` endpoint.
- `orders/` — Preflight, order placement, customer modification/cancellation, shop accept/reject/prepare/ready, change requests.
- `qr-pickup/` — Customer QR view/replace, shop QR replace, shop QR verify (rate-limited via `qrPickupLimiter`).
- `payments/` — Cash payment confirmation (`POST /api/v1/shops/:shopId/orders/:orderId/payment/confirm`).
- `notifications/` — In-app and email (Resend) notifications with event deduplication (`eventKey`).
- `analytics/` — Shop/customer analytics endpoints.

### Frontend (`frontend/src/app/(dashboard)/`)
- Customer: `/customer`, `/customer/shops`, `/customer/shops/[shopId]`, `/customer/lists`, `/customer/lists/[listId]`, `/customer/budget`, `/customer/orders`, `/customer/orders/[orderId]`, `/customer/notifications`, `/customer/register-shop`.
- Shop: `/shop`, `/shop/catalogue`, `/shop/orders`, `/shop/orders/history`, `/shop/pickup`, `/shop/profile`, `/shop/staff`.
- Admin: `/admin`, `/admin/shop-applications/[id]`.

## 3. Identified Gaps / Items to Verify & Fix

1. **Fix failing frontend unit test** (`customer-catalogue.test.tsx:253`) — investigate why the out-of-stock `<p>` element is reported as not visible in jsdom/component logic.
2. **Audit end-to-end behavior of Requirements 51–66** across service implementations (`order.service.ts`, `qr-pickup.service.ts`, `payment.service.ts`, `budget.service.ts`) and UI pages (`customer-checkout.tsx`, `shop-orders-page.tsx`, `shop/pickup/page.tsx`, `customer/orders/[orderId]/page.tsx`) to catch any subtle gaps (e.g., manual order ID verification, QR 1-hour expiry enforcement, budget confirmation dialog wiring, atomic completion).
3. **Run full build & verification** after any targeted fix.

## 4. Implementation Phases

- **Phase A (Completed):** Repository setup, env config, Prisma client generation, DB status check, baseline tests, initial plan docs.
- **Phase B (Next):** Deep-verify `order.service.ts`, `qr-pickup.service.ts`, `payment.service.ts`, and `shop/pickup/page.tsx` against requirements 51–66; fix `customer-catalogue.test.tsx` / out-of-stock UI issue.
- **Phase C:** Fix any verified functional, security, or UX gaps found in Phase B.
- **Phase D:** Full verification (Prisma validate, type-check, lint, unit tests, production build check).
