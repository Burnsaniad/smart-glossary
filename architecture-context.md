# Architecture Context

## Architecture Style
Use a **modular monolith**: one Express application, one PostgreSQL database, feature-oriented modules. No microservices for MVP. Next.js owns UI/rendering; Express owns business rules, authorization, transactions, and persistence; external providers are accessed through adapters.

## Stack
| Layer | Technology | Responsibility |
|---|---|---|
| Web | Next.js 16 App Router + TypeScript | Customer/shop/admin UI |
| UI | Tailwind CSS + shadcn/ui | Styling/components |
| Animation | Framer Motion + GSAP | UI motion; see `ui-context.md` |
| Server state | TanStack Query | API cache/mutations |
| Forms | React Hook Form + Zod | Form state/validation |
| API | Node.js + Express.js + TypeScript | REST/business rules |
| ORM/DB | Prisma + PostgreSQL | Persistence/migrations |
| QR | Library to be selected | QR generation/scanning |
| Tests | Select after repo inspection | Unit/integration/E2E |

Do not assume Clerk, Turborepo, Stripe, workspace tenancy, S3/R2, or unrelated SaaS infrastructure. These are not approved project decisions.

## Suggested Repository
```text
grocery-planner/
├── frontend/src/{app,components,features,hooks,lib,types}/
├── backend/
│   ├── prisma/{schema.prisma,migrations/}
│   └── src/{config,middlewares,modules,lib,app.ts,server.ts}
└── docs/diagrams/
```
Inspect the actual repository first; adapt without unnecessary restructuring.

## Backend Modules
`auth`, `users`, `shops`, `categories`, `products`, `grocery-lists`, `orders`, `qr-pickup`, `payments`, `notifications`, `admin`; `shop-staff`, `budgets`, and `pantry` may be separate modules when scope justifies them.

A feature module may contain routes, controllers, services, schemas, and types. Add repositories only where useful, not mechanically.

## Responsibility Boundaries
- Routes map HTTP methods/paths to middleware/controllers.
- Middleware handles authentication, authorization, validation, rate limiting.
- Controllers map HTTP requests/responses; no domain workflow logic.
- Services own business rules, state transitions, and transaction coordination.
- Prisma handles persistence/transactions.
- Integrations isolate QR, email, SMS, and other providers.
- Frontend feature modules contain UI, hooks, API functions, schemas, and types.

## Authentication and Authorization
Roles: `CUSTOMER`, `SHOP_OWNER`, `SHOP_STAFF`, `ADMIN`. Application-managed authentication uses a signed, HttpOnly cookie carrying a short-lived JWT; cookies are Secure in production and SameSite Strict. Passwords are hashed. Google sign-in is not in the current MVP. Only admin-approved shops operate. Each staff member belongs to one shop; a shop can have many staff. Verify role, resource ownership, and shop membership on every protected request.

## Data and Persistence
PostgreSQL + Prisma stores users, shops/staff, categories/products, lists/items, orders/items, payments, QR metadata, notifications; budgets/pantry depend on release scope.
- Preserve order item name and unit-price snapshots.
- Store QR token hash/non-reversible credential, order link, expiry, consumed/revoked timestamps.
- Use foreign keys, unique constraints, indexes, and transactions.
- Use Prisma migrations for schema changes.
- `ShopStaff.shopId` must not be unique; `ShopStaff.userId` must be unique.
- Each order belongs to exactly one shop.
- Each grocery list belongs to one shop; do not split mixed-shop lists into multiple orders.
- QR replacement history may have multiple rows; only one active usable token.
- An order owner or authorized owner/staff of the order's shop may replace a QR only while the order is `READY_FOR_PICKUP` and no QR has ever been consumed.
- Payment confirmation is scoped to the order's shop.

## API Design
- Base path `/api/v1`.
- Resource areas: `/auth`, `/users`, `/shops`, `/categories`, `/products`, `/grocery-lists`, `/orders`, `/qr`, `/payments`, `/notifications`, `/admin`; add `/budgets` and `/pantry` only if approved.
- REST/JSON over HTTPS.
- Define DTOs, validation, pagination, error envelope, and status-code conventions consistently.
- Never expose Prisma internals/stack traces.
- Never accept client-authoritative prices, totals, roles, payment status, or order status.

## Critical Transactions
- Order placement: validate shop/product/availability/stock, atomically reserve stock with conditional product updates, load prices, calculate total, and create order/item snapshots in one transaction. Reject insufficient stock without creating an order.
- Inventory release: restore reserved quantities transactionally on shop rejection, customer cancellation before preparation, customer-approved item removal, or cancellation after declining a preparation-time change. Order item edits reserve/release only the quantity delta; completing an order does not change stock again.
- Budget spending: aggregate `CustomerOrder.total` only for `COMPLETED` orders with `completedAt` inside the UTC budget month. Reuse this rule for checkout budget checks and the customer budget summary; do not create a duplicate spending ledger.
- QR: issue after acceptance; one-hour validity; replacement revokes prior token; validate expiry/use/revocation/order/staff shop; consume atomically.
- Payment: QR is not payment; authorized staff confirms cash; record payment and complete order atomically/idempotently.
- Notifications: persist in-app/email notification rows before dispatch; Resend email calls use an adapter outside DB transactions. In-app covers approved events; email covers acceptance, rejection, ready-for-pickup, and payment-confirmed events; SMS is deferred. Transient email failures retry up to three times with exponential backoff and delivery failures are recorded.

## Invariants
Backend is authoritative; one shop per order; approved shops only; owner-only price/availability/stock changes; staff shop-scoped; stock reservation uses atomic conditional updates; state transitions enforced server-side; post-preparation changes require customer confirmation; QR one-hour/single-use/replacement; payment separate from QR; completion requires payment; concurrency-safe QR/payment; no AI predictions/recommendations; no external notification call inside DB transaction.

## Open Architecture Decisions
Deployment provider and production origins; image storage; unanswered change-request timeout and no-show expiry policies; whether a durable notification outbox is needed for production-scale dispatch. These remain unapproved or unresolved and must not be inferred.
