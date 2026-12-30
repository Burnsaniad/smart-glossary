# Project Progress Tracker

Update after every meaningful planning, design, or implementation change. Mark implementation complete only after inspecting the repository and verifying it.

## Current Phase
**Phase 11 — Integration, Security, and Release Review — IN PROGRESS; database migration applied.**

## Current Goal
Complete safe Phase 11 checks without deploying or publishing. Any further DB-backed integration verification requires an isolated local PostgreSQL test database.

## Completed — Product Management UX Follow-up (2026-12-29)
- [x] Kept the existing Product schema, catalogue APIs, Cloudinary upload flow, role/ownership checks, public approved-shop filtering, and order snapshots; no duplicate module, endpoint, dependency, or migration was added.
- [x] Refined the product image picker with a compact browse card, responsive 4:3 preview, filename, change/remove actions, validation feedback, and local replacement removal that preserves an existing Cloudinary image.
- [x] Expanded owner and staff product editing to cover name, category, description, unit, and image; price, stock, and availability remain owner-only.
- [x] Added product search/category filters, an explicit availability toggle on creation, and deletion confirmation.
- [x] Updated multipart availability parsing and added regression tests for image selection, form fields, filters, confirmation, negative prices, and approved/available public products.
- [x] Full backend tests passed (127/127), frontend tests passed (95/95), backend/frontend type-check and lint passed, and both production builds passed.

## Completed — Complete Shop Registration Workflow (2026-12-29)
- [x] Expanded the existing `Shop` record into the application record instead of introducing a duplicate application model.
- [x] Added complete registration fields for description, category, contact, location, business verification, operating information, terms acceptance, images, and review metadata.
- [x] Added a manual migration for the expanded shop/application fields and a partial unique database index preventing multiple pending applications per owner.
- [x] Reworked customer registration so submission remains `PENDING` and does not promote the applicant to `SHOP_OWNER`.
- [x] Added own-application retrieval and rejected-application resubmission that updates the existing rejected record.
- [x] Reworked approval and rejection as protected admin operations with transactional role/status updates, review metadata, mandatory rejection reasons, and persistent notifications.
- [x] Added public/private upload handling for shop images and authenticated verification documents through Multer and Cloudinary.
- [x] Added expanded customer registration UI, application status UI, admin rejection reason UI, and an admin application-detail route.
- [x] Prisma schema validation and client generation passed under Node 26.
- [x] Backend focused shop/notification tests passed (22/22); backend type-check, lint, and build passed.
- [x] Frontend focused registration/admin tests passed (6/6); frontend type-check, lint, and production build passed.
- [ ] Full frontend suite: 91/92 passed; the existing `GroceryListManager` empty-state visibility assertion remains animated-card-sensitive.
- [ ] The new migration has not been applied to an isolated database or live database; DB-backed registration/concurrency verification remains pending.
- [x] Applied `20261229000000_complete_shop_registration` to the configured database on 2026-12-29 after explicit approval.
- [x] Verified the backend health endpoint and public shop catalogue return HTTP 200; unauthenticated shop registration correctly returns HTTP 401 instead of 503.

## Completed — Shop Listing, Application Management & File Upload UI Improvements (2026-12-29)
- [x] Improved `/customer/shops` with responsive approved-shop cards, cover/logo fallbacks, search, category filtering, availability text, loading skeletons, empty/error states, and catalogue links.
- [x] Added conditional `My Shop Application` navigation using TanStack Query/application status data; only PENDING customer applications and APPROVED owner applications are eligible.
- [x] Expanded the admin application detail view with applicant, location, contact, business, operations, review, public image, rejection, and private document fields.
- [x] Added an accessible rejection-confirmation dialog that requires at least 10 characters and submits through the existing backend rejection endpoint.
- [x] Applicant status review now displays submission/review timestamps and retained rejection feedback.
- [x] Added immediate logo/cover image previews, document filename/type/size previews, remove controls, input reset, and object URL cleanup.
- [x] Added backend image/document MIME, size, and signature validation for shop registration uploads.
- [x] Kept private verification document fields excluded from public shop responses and exposed only through the admin application-detail API.
- [x] Backend full suite passed (125/125); backend type-check, lint, formatting, and build passed.
- [x] Frontend full suite passed (93/93); frontend type-check, lint, and production build passed.
- [ ] Live database status recheck was briefly unreachable at the external PostgreSQL endpoint after a previous successful migration-status check. Migration `20261229000000_complete_shop_registration` was previously confirmed applied.

## Implemented — Role-specific Analytics Dashboards (2026-12-28)
- [x] Added authenticated `/api/v1/analytics/shops/:shopId` and `/api/v1/analytics/customer` endpoints. Shop insights require `SHOP_OWNER` and verify ownership; customer metrics are derived only from the authenticated customer ID.
- [x] Analytics use completed orders with non-null `completedAt` for revenue, spending, item quantities, category rankings, top-customer rankings, and monthly activity. Order counts and recent history use `createdAt`; supported periods use UTC calendar boundaries.
- [x] Added a purchase-time `categoryIdSnapshot` to order items and a backfill migration. Category aggregates no longer shift when a product is reassigned; unavailable historical category names fall back gracefully. Existing orders are backfilled from their products' current category, since prior category changes cannot be reconstructed.
- [x] Replaced the owner `/shop` landing content with business analytics while preserving staff shortcuts and sidebar access. The customer `/customer` route is now shopping analytics; shop discovery remains available at `/customer/shops`.
- [x] Added responsive statistics, category bars, customer ranking, monthly activity, recent order history, period filters, loading/error/empty states, and role/navigation/aggregation coverage.
- [x] Fixed shop category bar fills to visualize each category's share of total units, matching the displayed percentage instead of scaling the leading category to 100%.
- [x] Backend verification passed: 125 tests, type-check, lint, formatting check, build, Prisma client generation, and Prisma schema validation.
- [x] Frontend focused analytics/navigation coverage passed (14 tests), along with type-check, lint, and production build. The full suite had 89/91 passing; two unrelated visibility assertions failed while animated cards were still at their initial Framer Motion opacity (BudgetEditor and GroceryListManager).
- [x] Applied `20261228000000_analytics_item_category_snapshot` to the configured hosted database after explicit user authorization. Prisma reports the schema is up to date; DB-backed feature fixture verification was not run.

## Completed — Customer Monthly Shopping Activity Chart (2026-12-28)
- [x] Replaced the flexible green-block visualization with a fixed-height SVG bar chart, BDT Y-axis ticks, subtle horizontal grid lines, rounded bars, and month/year X-axis labels.
- [x] Added hover and keyboard-focus details for month, spending, and completed order count; the newest month uses a darker green. Zero-spend months remain visible without overstating their value.
- [x] Added a clear title/subtitle, useful no-purchase state, and horizontal scrolling for longer histories. The adjacent Purchased Categories card and existing period query/filter remain unchanged; no chart dependency was added.
- [x] Focused chart tests passed for a single month, multiple months, zero-spending months, filter changes, highlights, and tooltips (3 tests). Frontend type-check, lint, and production build passed.

## Completed — Shop Active Queue & Order History (2026-12-28)
- [x] Shop Orders now shows only active orders, FIFO-sorted by backend `createdAt` ascending with deterministic ID tie-breaking.
- [x] Added a separate role-protected Order History route for completed and cancelled orders, sorted newest-first by backend `createdAt`.
- [x] Shared shop-order view preserves order snapshots, customer details, existing status actions on the active page, and read-only history cards.
- [x] Shop order data refreshes every 10 seconds so state transitions move orders between views without creating orders.
- [x] Added backend status-filter/sort tests, frontend status/sort tests, and owner/staff navigation tests.

## Completed — Color-Coded Order Status Badges
- [x] Added a reusable `OrderStatusBadge` covering all schema statuses: `PENDING`, `ACCEPTED`, `PREPARING`, `READY_FOR_PICKUP`, `COMPLETED`, `CANCELLED`, `REJECTED`, and `EXPIRED`; unknown statuses use a neutral fallback.
- [x] Replaced plain order statuses in customer order lists/details, the shared shop active/history pages (owners and staff), and customer budget order history. Status text and workflow behavior remain unchanged.
- [x] Added color-mapping and customer order list coverage. Frontend focused tests passed (16 tests), and type-check, lint, production build, and `git diff --check` passed.

## Completed — Customer Budget Summary & Order Spending History
- [x] Extended the existing customer budget endpoints with a customer-scoped overview, calculating spending from `COMPLETED` order totals whose `completedAt` timestamp falls in the selected UTC month.
- [x] Returned remaining budget (clamped to zero), overspend, usage percentage, and relevant order history; history includes orders placed or completed in the selected month, newest placement first.
- [x] Added responsive budget summary cards, progress bar, status-aware paginated order history, completion timestamps, empty/loading/error states, and periodic refresh to the existing Budget page.
- [x] Refreshed the budget overview after checkout, cancellation, and customer order-change decisions. Existing completed-order cash-confirmation workflow remains authoritative; no spending ledger, schema change, or migration was added.
- [x] Backend and frontend budget-focused tests passed. Full backend suite passed (117 tests); frontend full suite passed 72/73 tests, with the unrelated grocery-list empty-state test failing visibility assertion.
- [x] Backend/frontend type-check, lint, and production build passed. Prisma validation was not needed because the schema was unchanged.

## Completed — Checkout Transaction Timeout
- [x] Increased the order-placement Prisma interactive transaction timeout to 15 seconds so stock reservation, budget validation, order creation, and optional source-list clearing can finish atomically without the 5-second default expiring.
- [x] Added a regression assertion for the transaction option. Order lifecycle tests passed (19 tests), as did backend type-check, lint, and production build. Live database verification remains subject to the isolated-database requirement above.

## Completed — React-Toastify Notifications
- [x] Added `react-toastify@11.2.0` and mounted one styled `ToastContainer` in the root client provider; its CSS is imported by the root layout without converting the layout to a Client Component.
- [x] Added centralized helpers for success, error, info, warning, loading, and completion notifications. API errors show short client-error messages only; server, network, and unexpected errors use friendly fallbacks.
- [x] Integrated temporary feedback into existing auth, customer, shop owner/staff, and admin actions. Mutation handlers own errors to avoid duplicate notices; query and field-validation errors remain inline. Persistent backend notifications are unchanged.
- [x] Added helper and action-flow test coverage. Frontend type-check, lint, and production build passed. Full frontend tests: 88 passed, 1 failed on the customer-catalogue stock-visibility assertion (`Available: 3`); focused cart and grocery-list notification tests passed.
- [x] `npm install` reported one low-severity audit advisory; no automatic audit fix was applied.


---

## Completed — Documentation Only
- [x] Consolidated product scope in `project-overview.md`.
- [x] Documented architecture in `architecture-context.md`.
- [x] Established conventions in `code-standards.md`.
- [x] Added motion rules in `ui-context.md`.
- [x] Defined agent procedure in `ai-workflow-rules.md`.
- [x] Created `ANTIGRAVITY-BUILD-PLAYBOOK.md` with Prompts 0–11.

## Completed — Audit & Infrastructure (Phase 0)
- [x] Full repository audit performed and verified (2026-11-25).
- [x] Phased roadmap (11 phases) created.
- [x] Git history cleaned: `backend/node_modules/` untracked and removed.
- [x] Merged `master` → `dev`: all 4 diagram PNGs now in `dev` branch.
- [x] All missing project folders created (backend/frontend scaffold).
- [x] Backend runtime and dev dependencies installed.

## Completed — Phase 1: Foundation & Database Setup (2026-11-26)

### TypeScript
- [x] `backend/tsconfig.json` — strict mode, `NodeNext` module, ESM, `ES2022` target.
- [x] `backend/tsconfig.build.json` — production build config (excludes test files).
- [x] `backend/tsconfig.test.json` — includes test files for ESLint parser project resolution.

### Scripts (`backend/package.json`)
- [x] `dev` — `tsx watch src/server.ts` for TypeScript development execution with NodeNext `.js` imports.
- [x] `build` — `tsc --project tsconfig.build.json`.
- [x] `type-check` — `tsc --noEmit`.
- [x] `lint` / `lint:fix` — ESLint over `src/`.
- [x] `format` / `format:check` — Prettier.
- [x] `test` / `test:watch` / `test:coverage` — Vitest.
- [x] `db:generate`, `db:migrate`, `db:migrate:deploy`, `db:studio`, `db:reset` — Prisma CLI scripts.

### Express Application Foundation
- [x] `backend/src/app.ts` — `createApp()` factory with:
  - Helmet (security headers)
  - CORS (configured from `CORS_ORIGINS` env var)
  - JSON + URL-encoded body parsing (1 MB limit)
  - Cookie parsing (signed with `COOKIE_SECRET`)
  - Morgan HTTP logging (skipped in test env)
  - `GET /health` endpoint (returns status, env, timestamp, database configured flag)
  - Centralized 404 handler
  - Centralized error handler
- [x] `backend/src/server.ts` — Server entry with graceful SIGTERM/SIGINT shutdown, uncaught exception handling.

### Middleware
- [x] `backend/src/middlewares/errorHandler.ts` — Converts `AppError`, `ZodError`, and unknown errors to consistent JSON. Hides stack traces in production.
- [x] `backend/src/middlewares/notFound.ts` — 404 handler for unmatched routes.

### Shared Libraries
- [x] `backend/src/lib/errors.ts` — `AppError` base class and 7 typed subclasses: `BadRequestError`, `UnauthorizedError`, `ForbiddenError`, `NotFoundError`, `ConflictError`, `UnprocessableEntityError`, `TooManyRequestsError`.
- [x] `backend/src/lib/response.ts` — `ApiSuccessResponse`/`ApiErrorResponse` envelope types and `successResponse()`/`errorResponse()` helpers.

### Config
- [x] `backend/src/config/env.ts` — Zod-validated environment config. Fails fast on startup with readable errors. `DATABASE_URL` optional so server can start without DB.

### Linting & Formatting
- [x] `backend/eslint.config.js` — ESLint flat config with `typescript-eslint` strict + stylistic rules + prettier disables.
- [x] `backend/.prettierrc.json` — Prettier config (single quotes, trailing commas, 100 print width).
- [x] `backend/.prettierignore` — Ignores dist, node_modules, JSON, migrations, generated Prisma code.
- [x] Additional packages installed: `@eslint/js`, `typescript-eslint`.

### Testing
- [x] `backend/vitest.config.ts` — Vitest config with node environment and v8 coverage.
- [x] `backend/src/app.test.ts` — 5 tests:
  - `GET /health` → 200 with correct body
  - 404 for GET unknown route
  - 404 for POST unknown route
  - JSON body parsing doesn't crash
  - CORS OPTIONS preflight returns 200/204

### Database / Prisma
- [x] `backend/prisma/schema.prisma` — Skeleton schema with generator + datasource. No entities yet (Phase 2).
- [x] `backend/prisma.config.ts` — Prisma CLI datasource configuration aligned with Prisma 7.
- [x] `backend/src/lib/db.ts` — Lazy Prisma 7 PostgreSQL adapter singleton; no DB access during import.
- [x] Prisma packages aligned at `prisma`, `@prisma/client`, and `@prisma/adapter-pg` 7.10.1.
- [x] Generated Prisma client verified and excluded from source control and lint/format scans.
- [x] `backend/.env.example` — All placeholder keys documented (no real values).
- [x] `backend/.env` — Local environment may be configured for development; real credentials remain uncommitted.

### Phase 2: Prisma Data Model (2026-11-26)
- [x] `backend/prisma/schema.prisma` — Added User, Shop, ShopStaff, Category, Product, GroceryList, GroceryListItem, CustomerOrder, OrderItem, QRPickup, Payment, Notification, OrderChangeRequest, and OrderChangeItem.
- [x] Added confirmed role, shop, order, payment, notification, and change-request enums.
- [x] Added shop ownership/approval relations and unique staff membership (`ShopStaff.userId`).
- [x] Added grocery-list ownership/items and unresolved mixed-shop scope preserved without splitting orders.
- [x] Added order/shop/customer relations, price and name snapshots, and source-grocery-list optionality.
- [x] Added opaque QR token hash storage, expiry/revoke/consume fields, replacement history support, and one-active-token database constraint.
- [x] Added payment uniqueness per order and staff confirmer relation.
- [x] Added notification delivery/status fields and order-change request/item relations.
- [x] Added monetary and quantity check constraints through a follow-up migration.
- [x] Created and applied migration `20261126085033_phase_2_prisma_data_model`.
- [x] Created and applied migration `20261126085500_phase_2_business_constraints`.
- [x] Ran Prisma format, validate, generate, and migrate status.

### Phase 2 Verified Checks (all run, all pass)
| Command | Result |
|---|---|
| `npx prisma validate` | ✅ Schema valid |
| `npx prisma migrate status` | ✅ 2 migrations; database up to date |
| `npm run db:generate` | ✅ Prisma 7.10.1 client generated |
| `npm test` | ✅ 5/5 tests passed |
| `npm run type-check` | ✅ No errors |
| `npm run lint` | ✅ No errors |
| `npm run format:check` | ✅ All files formatted |
| `npm run build` | ✅ Compiled to `dist/` |

### Verified Checks (all run, all pass)
| Command | Result |
|---|---|
| `npm test` | ✅ 5/5 tests passed |
| `npm run type-check` | ✅ No errors |
| `npm run lint` | ✅ No errors |
| `npm run format:check` | ✅ All files formatted |
| `npm run build` | ✅ Compiled to `dist/` |

### Phase 3: Authentication and Authorization (2026-11-27)
- [x] Customer-only self-registration with Zod validation, normalized email, and bcrypt password hashing.
- [x] Login validation with generic invalid-credential responses and inactive-account rejection.
- [x] Secure signed httpOnly JWT access cookie plus bearer-token support for API clients.
- [x] Logout clears the access cookie.
- [x] `/api/v1/auth/register`, `/api/v1/auth/login`, `/api/v1/auth/logout`, and `/api/v1/auth/me` routes.
- [x] Authentication middleware rehydrates current user state from Prisma on every protected request.
- [x] Role guards for `CUSTOMER`, `SHOP_OWNER`, `SHOP_STAFF`, and `ADMIN`.
- [x] Shop-owner and staff shop-membership guards.
- [x] Client-supplied role/status values are ignored or validated server-side.
- [x] Authentication route rate limiting.
- [x] Google sign-in remains out of scope; no OAuth/OIDC implementation was added.

### Phase 3 Verified Checks (all run, all pass)
| Command | Result |
|---|---|
| `npm test` | ✅ 17/17 tests passed |
| `npm run type-check` | ✅ No errors |
| `npm run lint` | ✅ No errors |
| `npm run format:check` | ✅ All files formatted |
| `npm run build` | ✅ Compiled to `dist/` |

### Phase 4: Shops & Catalogue Management (2026-11-27)
- [x] Authenticated shop registration creates a `PENDING` shop and promotes a customer to `SHOP_OWNER`.
- [x] Administrators can list pending shops and approve or reject them.
- [x] Approved shops are exposed through public shop/catalogue browsing.
- [x] Shop owners can manage their shop profile.
- [x] Shop owners can list, assign, and remove staff for their own shop.
- [x] Staff assignment uses an existing active account and enforces the unique one-shop membership.
- [x] Staff and owner routes enforce role, ownership, and shop membership.
- [x] Shop categories support shop-scoped create, list, update, and delete operations.
- [x] Products support shop-scoped create, list, update, and delete operations.
- [x] Product category ownership is validated against the selected shop.
- [x] Only shop owners can change product price or availability.
- [x] Public catalogue endpoints expose only products from approved shops and available products.
- [x] No image storage, notification, order, QR, payment, or frontend implementation was added.

### Phase 4 Verified Checks (all run, all pass)
| Command | Result |
|---|---|
| `npm test` | ✅ 32/32 tests passed |
| `npm run type-check` | ✅ No errors |
| `npm run lint` | ✅ No errors |
| `npm run format:check` | ✅ All files formatted |
| `npm run build` | ✅ Compiled to `dist/` |
| `npx prisma validate` | ✅ Schema valid |

### Phase 5: Grocery Lists & Monthly Budget (2026-11-28)
- [x] Grocery lists are restricted to exactly one approved shop.
- [x] Customers can create, list, retrieve, rename, and delete their own grocery lists.
- [x] Grocery-list items reference only available catalogue products from the list's shop.
- [x] List item quantity create/update/delete operations enforce positive quantities.
- [x] List estimates use decimal-safe cents and current authoritative catalogue prices.
- [x] The source-list keep-or-clear choice remains prepared for order integration in Phase 6.
- [x] Monthly budgets use `YYYY-MM` keys and one non-negative decimal amount per customer/month.
- [x] Budget checks compare estimated totals against remaining budget after confirmed completed-order cash payments.
- [x] Over-budget checks return explicit confirmation-required flags; no order or payment behavior was added.
- [x] Added migration `20261128000000_phase_5_grocery_lists_and_budget`.

### Phase 5 Verified Checks (all run, all pass)
| Command | Result |
|---|---|
| `npm test` | ✅ 39/39 tests passed |
| `npm run type-check` | ✅ No errors |
| `npm run lint` | ✅ No errors |
| `npm run format:check` | ✅ All files formatted |
| `npm run build` | ✅ Compiled to `dist/` |
| `npx prisma validate` | ✅ Schema valid |
| `npx prisma migrate status` | ✅ 3 migrations; database up to date |

### Phase 6: Order Management & Lifecycle (2026-11-28)
- [x] Customers can place an order for one approved shop using direct catalogue items or a shop-specific grocery list.
- [x] Placement loads authoritative current prices and creates purchase-time product name/unit-price snapshots transactionally.
- [x] Placement validates shop approval, product ownership, availability, positive quantities, and grocery-list ownership/shop.
- [x] Placement preserves the source grocery-list keep-or-clear choice and clears list items only when requested.
- [x] Customers can retrieve and list own orders.
- [x] Customers can update or cancel `PENDING`/`ACCEPTED` orders before preparation starts.
- [x] Shop owners/staff can list, retrieve, accept, reject, start preparation, and mark preparation complete within their own shop.
- [x] State transitions are explicitly guarded: `PENDING → ACCEPTED/REJECTED`, `ACCEPTED → PREPARING`, `PREPARING → READY_FOR_PICKUP`.
- [x] QR issuance, QR verification, cash payment, notifications, and frontend functionality remain excluded.
- [x] Preparing orders track post-preparation unavailable-item removals as separate `PENDING` change requests.
- [x] The shop can create remove-item change requests only while an order is `PREPARING` and only when no request is already pending.
- [x] The customer can explicitly approve a removal; approval deletes affected order items and recalculates subtotal/total.
- [x] The customer can explicitly decline a removal; decline cancels the entire order and records the change request as `REJECTED`.
- [x] Change-request timeout and automatic timeout behavior remain intentionally undefined; `expiresAt` is not assigned by Phase 6.
- [x] No no-show expiry policy or `EXPIRED` transition was implemented.
- [x] Added migration `20261128000000_phase_6_order_lifecycle` for removal change-item quantity constraints.

### Phase 6 Verified Checks (all run, all pass)
| Command | Result |
|---|---|
| `npm test` | ✅ 50/50 tests passed |
| `npm run type-check` | ✅ No errors |
| `npm run lint` | ✅ No errors |
| `npm run format:check` | ✅ All files formatted |
| `npm run build` | ✅ Compiled to `dist/` |
| `npx prisma validate` | ✅ Schema valid |
| `npx prisma migrate status` | ✅ 4 migrations; database up to date |

### Phase 7: QR Pickup & Verification (2026-11-30)
- [x] Added the `qr-pickup` backend module with routes, controllers, Zod request validation, service logic, and tests.
- [x] Shop acceptance now updates `PENDING → ACCEPTED` and issues an opaque cryptographic QR transactionally.
- [x] QR payloads contain an opaque 256-bit base64url token only; the database stores only a SHA-256 token hash.
- [x] Issued/replacement QR validity is exactly one hour from issuance.
- [x] QR generation returns a data-URL image plus issuance/expiry metadata and the one-time opaque token only in issuance/replacement responses.
- [x] Authorized owners and staff can replace the active QR for an order in their own approved shop.
- [x] Replacement atomically revokes the prior active QR and creates a fresh one-hour QR.
- [x] Staff verification supports opaque-token and manual order-ID fallback.
- [x] Verification is restricted to `READY_FOR_PICKUP` orders from the staff member's or owner's own approved shop.
- [x] Verification validates active/revoked/consumed/expired state and atomically consumes the QR with `updateMany`.
- [x] QR verification does not change payment status or order completion status.
- [x] No Phase 8 payment, frontend, notification, or subsequent-phase behavior was implemented.
- [x] No Prisma schema or migration change was required because the Phase 2 QRPickup model and one-active-token constraint are already present.

### Phase 7 Verified Checks (all run, all pass)
| Command | Result |
|---|---|
| `npm test` | ✅ 58/58 tests passed |
| `npm run type-check` | ✅ No errors |
| `npm run lint` | ✅ No errors |
| `npm run format:check` | ✅ All files formatted |
| `npm run build` | ✅ Compiled to `dist/` |
| `npx prisma validate` | ✅ Schema valid |
| `npx prisma migrate status` | ✅ 4 migrations; database up to date |

### Phase 8: Payment & Order Completion (2026-11-30)
- [x] Added the `payments` backend module with shop routes, controller, service logic, and tests.
- [x] Cash payment confirmation is restricted to authorized owner/staff users for an approved order shop.
- [x] Payment requires `READY_FOR_PICKUP` order state.
- [x] Payment requires a prior successful QR verification, evidenced by a consumed, non-revoked `QRPickup`.
- [x] The payment amount is loaded from the order's server-authoritative total; no client amount is accepted.
- [x] Payment creation and `READY_FOR_PICKUP → COMPLETED` order completion occur in one Prisma transaction.
- [x] Completion sets `completedAt` and creates a `CASH` / `CONFIRMED` payment record.
- [x] Duplicate payment protection uses the unique `payment.orderId` constraint and an existing-payment check.
- [x] Concurrent completion protection uses a conditional `customerOrder.updateMany` requiring `READY_FOR_PICKUP`.
- [x] Wrong role/shop, wrong order state, missing consumed QR, existing payment, concurrent completion, and rollback behavior are tested.
- [x] QR verification remains separate and alone does not confirm payment or complete an order.
- [x] No online payment, notification, frontend, or subsequent-phase behavior was implemented.
- [x] No Prisma schema or migration change was required; the existing `Payment` model and order relation were sufficient.

### Phase 8 Verified Checks (all run, all pass)
| Command | Result |
|---|---|
| `npm test` | ✅ 65/65 tests passed |
| `npm run type-check` | ✅ No errors |
| `npm run lint` | ✅ No errors |
| `npm run format:check` | ✅ All files formatted |
| `npm run build` | ✅ Compiled to `dist/` |
| `npx prisma validate` | ✅ Schema valid |
| `npx prisma migrate status` | ✅ 4 migrations; database up to date |

### Phase 9: Notifications (2026-11-30)
- [x] Added the `notifications` backend module with routes, controller, service, provider adapter, types, and tests.
- [x] In-app notifications are persisted for accepted, rejected, ready-for-pickup, and payment-confirmed events.
- [x] Payment completion also persists an order-completed in-app event.
- [x] Email notifications are dispatched for acceptance, rejection, ready-for-pickup, and payment-confirmed events.
- [x] SMS channels and frontend notification functionality remain out of scope.
- [x] Added a development-safe Resend adapter behind an `EmailProvider` boundary.
- [x] External delivery is skipped when `RESEND_API_KEY` is absent; no real email is sent in development/testing.
- [x] Notification records are persisted outside external email dispatch.
- [x] Email delivery failures do not affect successful business transactions.
- [x] Transient Resend failures retry up to 3 attempts with 100 ms, 200 ms exponential backoff.
- [x] Delivery success/failure is recorded with sent/failed timestamps and failure reasons.
- [x] Duplicate notification rows are prevented with unique event keys derived from order, event type, channel, and recipient.
- [x] In-app notifications remain available independently of email delivery status.
- [x] Added authenticated list/read routes with user and in-app-channel ownership checks.
- [x] Added migration `20261130000000_phase_9_notification_event_key`.

### Phase 9 Verified Checks (all run, all pass)
| Command | Result |
|---|---|
| `npm test` | ✅ 75/75 tests passed |
| `npm run type-check` | ✅ No errors |
| `npm run lint` | ✅ No errors |
| `npm run format:check` | ✅ All files formatted |
| `npm run build` | ✅ Compiled to `dist/` |
| `npx prisma validate` | ✅ Schema valid |
| `npx prisma migrate status` | ✅ 5 migrations; database up to date |

### Phase 10: Frontend Implementation (2026-11-30)
- [x] Scaffolded Next.js 16 App Router, TypeScript, and Tailwind in `frontend/`.
- [x] Added TanStack Query, React Hook Form, Zod, Framer Motion, GSAP, Lucide, html5-qrcode, shadcn-compatible neutral primitives, and approved test tooling.
- [x] Added environment-based backend API configuration through `NEXT_PUBLIC_API_URL`.
- [x] Implemented customer registration/login and role-based dashboard routing.
- [x] Implemented customer approved-shop browsing, catalogue browsing, grocery lists, monthly budget, order tracking, QR details, and notifications.
- [x] Implemented shop dashboard, catalogue, order lifecycle, staff management, browser-camera QR verification, manual Order ID fallback, and cash-payment confirmation.
- [x] Implemented admin pending-shop approval/rejection workflows.
- [x] Added loading, empty, error, success, disabled, focus, and semantic status states.
- [x] Added Vitest, React Testing Library, Playwright desktop/mobile smoke coverage, and Playwright Chromium runtime configuration.
- [x] Verified Next.js production build and partial-prerender dynamic routes.
- [x] Added grocery-list item management and shop catalogue create/update/delete UI workflows.
- [x] Added neutral role-based navigation and responsive desktop/mobile layouts.
- [x] Live backend browser integration remains subject to a running backend and seeded role data.
- [x] Final visual branding remains intentionally neutral until client design decisions are supplied.

### Phase 10 Verified Checks (frontend)
| Command | Result |
|---|---|
| `npm test` | ✅ 11/11 unit, component, and API tests passed |
| `npm run type-check` | ✅ No errors |
| `npm run lint` | ✅ No errors or warnings |
| `npm run build` | ✅ Production build; 19 routes generated |
| `npm run test:e2e` | ✅ 24/24 authenticated and public critical-flow tests passed across desktop/mobile Chromium |

### Phase 10 Remediation (2026-11-30)
- [x] Added authenticated owner/staff shop-context discovery and made shop dashboards accept either authorized role without redirect races.
- [x] Added catalogue-backed cart quantities, one-shop grocery-list checkout, explicit keep/clear choice, server-priced budget preflight, and backend-enforced over-budget confirmation.
- [x] Added customer order modification/cancellation and change-request resolution, plus shop unavailable-item requests.
- [x] Added customer QR revisit/replacement and constrained shop replacement; replacement revokes the active token and is rejected after any token is consumed.
- [x] Added owner-only category and staff management; improved scanner lifecycle, API errors, and logout UX.
- [x] Added authenticated Playwright critical-flow coverage for customer, owner, and staff workflows, run at desktop and mobile viewports.
- [x] No schema/migration changes; no payment policy changes, frontend live-backend E2E, online payments, notifications, prediction, or deployment work was added.

### Phase 10 Remediation Verified Checks
| Command | Result |
|---|---|
| `backend: npm test` | ✅ 81/81 tests passed |
| `backend: npm run type-check` | ✅ No errors |
| `backend: npm run lint` | ✅ No errors |
| `backend: npm run format:check` | ✅ All files formatted |
| `backend: npm run build` | ✅ Compiled to `dist/` |
| `backend: npx prisma validate` | ✅ Schema valid |
| `backend: npx prisma migrate status` | ✅ 5 migrations; database up to date |

### Phase 11: Integration, Security, and Release Review (2026-11-30)
- [x] Reconciled directly relevant prose in `project-overview.md` and `architecture-context.md` with approved list scope, budget preflight, QR replacement, and notification decisions.
- [x] Corrected `AGENTS.md` references to the actual canonical context filenames.
- [x] Added per-IP rate limiting before authentication on QR pickup read/replace/verify routes (20 requests per 15 minutes by default).
- [x] Notification persistence/dispatch failures now emit sanitized server-side messages; thrown email provider errors retry up to three times and are recorded as failed.
- [x] Patched the vulnerable transitive `body-parser` dependency from 2.3.0 to 2.4.0 in `backend/package-lock.json`; no direct dependency manifest change.
- [x] Production startup now fails fast unless `DATABASE_URL` and explicit `CORS_ORIGINS` are configured; documented these requirements in `backend/.env.example`.
- [ ] Database-backed integration and concurrency verification: **BLOCKED**. No local PostgreSQL server/binaries are installed, Docker daemon access is denied, and non-interactive privileged installation is unavailable. Per approval, no write-based DB tests were run and the hosted database was not written, seeded, reset, or migrated.
- [ ] Live frontend-to-backend authentication/business workflows: **NOT VERIFIED**. Playwright uses API route interception and is not a live backend integration suite.
- [ ] Diagram artwork reconciliation: **DEFERRED**. Supplied diagrams are PNG-only with no editable source; directly relevant approved prose decisions are recorded above rather than modifying raster images without source files.

### Phase 11 Verified Checks
| Command / check | Result |
|---|---|
| `backend: DATABASE_URL=<isolated loopback placeholder> RESEND_API_KEY='' npm test` | ✅ 85/85 tests passed; the placeholder targets `127.0.0.1:65432` and does not resolve to the hosted database |
| `backend: npm run type-check` | ✅ No errors |
| `backend: npm run lint` | ✅ No errors |
| `backend: npm run format:check` | ✅ All source files formatted |
| `backend: npm run build` | ✅ Compiled successfully |
| `backend: production env validation with missing DB/CORS` | ✅ Startup exits with explicit `DATABASE_URL` and `CORS_ORIGINS` errors |
| `backend: production env validation with explicit test DB URL/CORS` | ✅ Configuration accepted; no DB connection attempted |
| `backend: npx prisma validate` | ✅ Schema valid; no DB connection or migration performed |
| `backend: npm audit --omit=dev` | ⚠️ 3 high findings remain for Prisma 7.10.1 → `@prisma/config` → vulnerable `effect` (ReDoS advisory); npm only proposes a Prisma 6.12.0 major downgrade, which was not applied |
| `backend: npm audit` — body-parser advisory | ✅ Fixed by compatible update to `body-parser@2.4.0` |
| `frontend: npm test` | ✅ 11/11 tests passed |
| `frontend: npm run type-check` | ✅ No errors |
| `frontend: npm run lint` | ✅ No errors |
| `frontend: npm run build` | ✅ Production build; 19 routes generated |
| `frontend: npm run test:e2e` | ✅ 24/24 desktop/mobile tests passed; API responses are intercepted/mocked |
| `frontend: npm audit` | ✅ 0 vulnerabilities reported |
| `backend: npx prisma migrate status` | ✅ Read-only check reported 5 migrations up to date; no hosted DB writes performed |

### Phase 11 Release-Readiness Checklist
- [x] Backend/frontend tests, type checks, lint, and builds pass.
- [x] QR sensitive routes have request rate limiting; CORS allow/deny and notification failure-handling tests pass.
- [x] Production configuration rejects missing database and explicit CORS origin settings; placeholder configuration validated without connecting to a database.
- [x] Hosted database protected; no schema writes or migrations were executed.
- [x] Real Resend delivery disabled; tests use mocked providers and no real email was sent.
- [ ] Isolated local PostgreSQL available and DB-backed workflows/concurrency verified.
- [ ] Resolve or formally accept the remaining high-severity Prisma/Effect dependency audit finding before release.
- [ ] Verify production frontend/API origins, CORS, HTTPS cookie behavior, and auth flows in the actual deployment environment.
- [ ] Reconcile diagram images from editable source and perform physical-device camera/accessibility verification.
- [ ] Decide whether no-show expiry and unanswered change-request timeout are release blockers; do not invent policies.
- [ ] Deployment/publishing remains unauthorized and unperformed.

### Customer Shop Registration UI Follow-up (2026-12-01)
- [x] Added the customer-facing shop application form and `Register Your Shop` navigation entry. It posts shop name, address, and optional phone to the existing `POST /api/v1/shops` API; blank phone values are omitted.
- [x] Added client-side constraints aligned with the API and visible pending, validation, API-error, and successful-submission feedback.
- [x] On successful submission, the page confirms the shop is pending approval and redirects to `/shop`. The owner dashboard's existing auth guard requests `/auth/me` after navigation, which reads the promoted role from the backend; no frontend role state or backend changes were required.
- [x] Updated the project overview to document customer shop registration and its admin-approval flow.
- [x] Verified: frontend `npm test` (15/15), `npm run type-check`, `npm run lint`, `npm run build`, and `npm run test:e2e` (28/28 desktop/mobile browser tests) all pass. The production build includes `/customer/register-shop`.
- [x] No database operations, migrations, seeds, or backend changes were performed.

### Frontend API Integration Audit and Follow-up
- [x] Audited the backend route groups for authentication, shops/admin approval, catalogue, grocery lists, budgets, orders/change requests, QR pickup, cash payments, and notifications against frontend pages, API calls, and role navigation.
- [x] Added owner-only shop profile editing through `PATCH /shops/:shopId`, public shop details and category filtering, month-specific budget retrieval/editing, grocery-list rename/deletion, and shop-side replacement QR presentation for ready orders.
- [x] Reconciled displayed prices and budgets in the touched customer/shop workflows to BDT (৳); no database or backend changes were made.
- [x] Added role-navigation coverage and desktop/mobile browser scenarios for the newly integrated workflows.
- [x] Verified: `npm --prefix frontend test` (17/17), `npm --prefix frontend run type-check`, `npm --prefix frontend run lint`, `npm --prefix frontend run build`, and `npm --prefix frontend run test:e2e` (38/38 desktop/mobile scenarios) all pass. `git diff --check` passes.
- [x] Browser tests use intercepted API responses. They verify frontend workflows, not a live frontend-to-backend/database integration; that remains blocked by the Phase 11 isolated PostgreSQL requirement.
- [ ] Follow-up backend limitation: customer QR retrieval exposes QR status/metadata, not the original one-time QR token/image. After leaving the issuance/replacement view, the customer cannot recover that QR image without another replacement. Backend/API change is outside this frontend-only scope.
- [x] No distinct UI was added for `GET /shops/:shopId/products/:productId` or shop-order detail because each returns data already present in the corresponding public catalogue or shop-order list. `/catalogue` is a duplicate route mount of the canonical `/shops` catalogue routes. Budget checking is exercised through checkout preflight, which uses the same server-side budget calculation; notification UI exposes the supported in-app list/read operations. No other missing user-facing endpoint was identified in the audited route groups.

### Shared User Profile Feature (2026-12-01)
- [x] Authenticated `GET /api/v1/auth/me` now returns the user's phone alongside existing safe profile fields.
- [x] Added authenticated `PATCH /api/v1/auth/me`; target ID comes only from the auth context. Strict Zod validation permits name and nullable phone only; email, role, status, and arbitrary user IDs are rejected.
- [x] Added `/profile` for CUSTOMER, SHOP_OWNER, SHOP_STAFF, and ADMIN, with editable name/phone and read-only email, role, and account status.
- [x] Added Profile navigation for all four roles. The page uses existing responsive dashboard layout, API client, TanStack Query, and shared UI components.
- [x] No Prisma schema changes; password changes, email changes, verification, and avatars remain out of scope.
- [x] Verified: backend `npm test` (89/89), `npm run type-check`, `npm run lint`, and `npm run build`; frontend `npm test` (25/25), `npm run type-check`, `npm run lint`, and `npm run build`. Frontend component tests cover profile display/edit/validation/API failure and Profile navigation for all four roles.

### Admin Registered-Shops Dashboard (2026-12-13)
- [x] Added admin-only `GET /api/v1/admin/shops` to list every registered shop with owner name/email and registration status.
- [x] Added the `/admin` dashboard view for registered shops, including pending, approved, rejected, and suspended status.
- [x] Preserved the existing pending-shop approve/reject workflow below the registered-shops list.
- [x] Added focused backend and frontend tests for registered-shop listing.
- [x] No Prisma schema or migration changes were required.
- [x] Verified: backend shop tests (10/10), backend type-check/lint/build, frontend admin component tests (4/4), frontend type-check/lint/build, and `git diff --check`.
- [x] Backend tests use mocked persistence; no database-mutating operations or live database verification were performed.

---

## Implementation Status (Verified — 2026-11-30)
- Repository/package manager: **npm 12.2.1 / Node.js 26.12.0**.
- Backend: Express 5.3.0, TypeScript 5.9.3, with Phases 1–9 complete and approved Phase 10 remediation verified.
- Frontend: Next.js 16 app and approved Phase 10 remediation implemented; frontend unit, type, lint, build, and desktop/mobile Playwright checks pass.
- PostgreSQL/Prisma schema: **Phase 2 data model complete; 5 migrations present and database reported up to date.** No migration was added for this remediation.
- Authentication/authorization: **Phase 3 complete.**
- Shop approval/catalogue: **Phase 4 complete.**
- Grocery lists/budget: **Phase 5 complete.**
- Order lifecycle: **Phase 6 complete.**
- QR issue/replace/verify: **Phase 7 complete; approved customer replacement policy implemented in Phase 10 remediation.**
- Cash payment confirmation: **Phase 8 complete; unchanged by remediation.**
- Notifications: **Phase 9 complete; unchanged by remediation.**
- Docs/diagrams: All 4 PNG diagrams confirmed present in `docs/diagrams/`.

---

## Steps to Connect the Real Database (Before Phase 2)

1. Create a PostgreSQL database (local or hosted).
2. Set `DATABASE_URL` in `backend/.env`:
   ```
   DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/DATABASE?schema=public
   ```
3. Run `npm run db:generate` to generate the Prisma client (Phase 2 schema must be defined first).
4. Run `npm run db:migrate` to apply the first migration.
5. Verify with `npm run db:studio` to inspect the database.

> **Do not run `db:migrate` until Phase 2 schema is reviewed and approved.**

---

## Open Questions
1. **[Resolved]** Grocery lists are restricted to one approved shop; mixed-shop lists are not supported.
2. **[Resolved]** QR payload is an opaque cryptographically secure token only.
3. **[Resolved]** The 1-hour QR validity starts at issuance after shop acceptance.
4. **[BLOCKING Phase 6–7]** Separate no-show/order-expiry duration and timer start point. **No policy implemented in Phase 6.**
5. **[Resolved]** In-app notifications are used for approved events; Resend email is used for acceptance, rejection, ready, and payment-confirmed events; SMS is deferred; transient email failures retry three times.
6. **[Resolved]** Google Sign-In is not in scope for the current MVP.
7. **[Resolved behavior / open timeout]** Post-preparation changes use explicit customer approval or decline. Decline cancels the order. Automatic timeout and approval/cancellation behavior remain undefined and `expiresAt` is not assigned.
8. **[Post-MVP unless reprioritized]** Pantry scope, expiration window, MVP priority.
9. **[Resolved]** The monthly budget MVP is included in Phase 5.
10. **[Deferred]** Permanent UI branding. The current neutral design is intentional; deployment remains outside the approved MVP remediation scope.

---

## Current Architecture Decisions (Confirmed)
- Next.js 16 + TypeScript frontend.
- Express.js 5 + TypeScript 5.9.x backend.
- PostgreSQL + Prisma 7.10.1.
- Modular monolith; no MVP microservices.
- Backend authoritative for business rules, totals, authorization, state transitions.
- One shop per order; multiple staff per shop; one shop per staff.
- QR after acceptance; 1-hour validity; single-use; replacement supported.
- QR verification separate from cash confirmation.
- Order completion only after authorized staff confirms payment.
- Framer Motion for ordinary React UI transitions; GSAP for selective timelines.
- No AI/ML prediction/recommendation features.
- npm as package manager; Node.js v26.12.0.

## Notes
- The supplied diagrams are raster PNGs without editable sources; the approved prose specifications are authoritative until their source artwork can be safely updated.
- `backend/dist/` is generated by build — not committed (covered by `.gitignore`).
- The `esbuild` install-scripts warning is a Vitest transitive dependency; it's safe to ignore unless strict supply-chain auditing is required.
- Backend dependency audit still reports 3 high findings on Prisma's Effect dependency; no breaking downgrade was applied. Frontend dependency audit reports zero findings.

## Frontend Visual Refresh (2026-11-30)
- [x] Added a responsive emerald/teal visual theme with violet/lime accents, layered gradients, and refreshed shared cards, buttons, inputs, and dashboard navigation.
- [x] Updated the landing and authentication page styling while preserving routes, form behavior, BDT currency, and the existing black auth input borders.
- [x] Recorded this as temporary visual direction, not permanent branding, in `ui-context.md`.
- [x] Verified mobile landing/sign-in rendering, no horizontal overflow at 390px, and reduced-motion behavior in the browser.
- [x] `frontend: npm test` — 11/11 passed; `npm run type-check`, `npm run lint`, and `npm run build` passed.
- [x] `frontend: npm run test:e2e` — 26/26 desktop/mobile critical-flow tests passed.
- [x] `git diff --check` passed.

### Phase 1 Frontend Refactor (2026-12-01)
- [x] Converted the login and registration App Router pages to Server Components.
- [x] Extracted login and registration submissions into focused client form components.
- [x] Converted the shared `Card` component to a Server Component-compatible wrapper.
- [x] Moved Framer Motion rendering into a small `CardMotion` client component while preserving the existing Card API and styling.
- [x] Added focused LoginForm, RegisterForm, and Card tests.

### Phase 2 DashboardShell Architecture Refactor (2026-12-01)
- [x] Extracted logout state and `/auth/logout` handling into `DashboardLogoutButton`.
- [x] Consolidated authentication rehydration through TanStack Query using the existing `["auth","me"]` query key.
- [x] Removed shell-local logout state and memoized allowed roles for stable redirect effect dependencies.
- [x] Preserved `DashboardShell` as the unavoidable client auth/role gate; server-rendered ReactNode children remain composed only after authorization.
- [x] Added tests for unauthenticated redirects, authorized child composition, successful and failed logout, session deduplication, and shop-context selection.
- [x] `frontend: npm test` — 36/36 passed.
- [x] `npm run type-check` passed.
- [x] `npm run lint` passed.
- [x] `npm run build` passed.
- [x] `git diff --check` passed.

### Phase 2 Remaining Issues
- DashboardShell remains a Client Component because it performs browser-side session rehydration, role redirects, and navigation state.
- Protected route pages can be server-rendered more fully only after the auth model is moved to server-readable cookie/session composition.
- Browser FCP/LCP/CLS/TBT and bundle-size deltas were not measured in this environment.

### Phase 3 Read-Only and Dashboard Route Refactoring (2026-12-01)
- [x] Converted `/customer`, `/customer/orders`, `/customer/notifications`, `/admin`, and `/shop` route pages to Server Components.
- [x] Extracted customer shop, order, notification, admin pending-shop, and shop-context interactive boundaries.
- [x] Preserved DashboardShell composition and existing TanStack Query/API behavior.
- [x] Added focused tests for shop discovery, order listing, notification reads, admin decisions, and shop-context rendering.
- [x] `frontend: npm test` — 45/45 passed.
- [x] `npm run type-check` passed.
- [x] `npm run lint` passed.
- [x] `npm run build` passed.
- [x] `git diff --check` passed.
- [x] Verified all five approved route pages contain no `"use client"` directive.

### Phase 3 Remaining Issues
- Authenticated initial data remains client-fetched through TanStack Query; server-side cookie forwarding was intentionally not introduced.
- Browser FCP/LCP/CLS/TBT and route bundle-size deltas were not measured in this environment.
- A browser console smoke test was not available in the verification tooling.

### Phase 4A Customer Grocery Lists and Shop Browsing (2026-12-01)
- [x] Converted `/customer/lists`, `/customer/lists/[listId]`, and `/customer/shops/[shopId]` route pages to Server Components.
- [x] Extracted grocery-list create/rename/delete behavior into `GroceryListManager`.
- [x] Extracted grocery-list item editing, removal, and checkout composition into `GroceryListDetails`.
- [x] Extracted shop catalogue filtering, quantity selection, cart management, and checkout composition into `CustomerCatalogue`.
- [x] Replaced dynamic `useParams` usage with App Router `params` props.
- [x] Added Suspense boundaries around dynamic params for Cache Components prerendering.
- [x] Added focused tests for grocery-list management, list-item operations, catalogue filtering, cart quantities, and empty states.
- [x] `frontend: npm test` — 51/51 passed.
- [x] `npm run type-check` passed.
- [x] `npm run lint` passed.
- [x] `npm run build` passed.
- [x] `git diff --check` passed.
- [x] Verified all three approved route pages contain no `"use client"` directive.

### Phase 4A Remaining Issues
- Existing authenticated data remains client-fetched through TanStack Query; no server-side cookie forwarding was introduced.
- Browser FCP/LCP/CLS/TBT and route bundle-size deltas were not measured.
- Browser console smoke testing was not available.

### Phase 4B Budget and Personal Profile (2026-12-01)
- [x] Converted `/customer/budget` and `/profile` route pages to Server Components.
- [x] Extracted month selection, budget retrieval, editing, validation, and mutation states into `BudgetEditor`.
- [x] Refined the monthly budget editor layout, responsive field sizing, and input styling without changing budget behavior.
- [x] Extracted profile retrieval, read-only account display, editing, validation, and mutation states into `ProfileEditor`.
- [x] Preserved DashboardShell composition and existing TanStack Query/API/cache behavior.
- [x] Added budget editor tests and preserved existing profile test coverage.
- [x] `frontend: npm test` — 54/54 passed.
- [x] `npm run type-check` passed.
- [x] `npm run lint` passed.
- [x] `npm run build` passed.
- [x] `git diff --check` passed.
- [x] Verified both approved route pages contain no `"use client"` directive.

### Phase 4B Remaining Issues
- Authenticated budget/profile data remains client-fetched through TanStack Query.
- No server-side cookie forwarding or new authentication architecture was introduced.
- Browser FCP/LCP/CLS/TBT and route bundle-size deltas were not measured.

### Streaming Skeleton Update (2026-12-01)
- [x] Added a reusable Next.js skeleton primitive.
- [x] Converted the shared loading fallback from text to animated skeletons.
- [x] Added Next.js `loading.tsx` streaming fallbacks for dynamic grocery-list and shop-catalogue routes.
- [x] Replaced dynamic Suspense text fallbacks with route-specific skeleton layouts.
- [x] Preserved loading accessibility via `role="status"`, `aria-label`, and `aria-busy`.

### Phase 5 Persistent Dashboard Layout (2026-12-01)
- [x] Added a `(dashboard)` route-group layout for protected role dashboards.
- [x] Preserved existing dashboard URLs because route-group directories do not affect URL paths.
- [x] Moved dashboard pages beneath the shared layout segment.
- [x] Kept `DashboardShell` persistent across dashboard route transitions.
- [x] Replaced dashboard navigation anchors with `next/link`.
- [x] Replaced customer dashboard/detail internal anchors with `next/link`.
- [x] Added active navigation state based on the current pathname.
- [x] Added persisted shop-selection state through `ShopContextProvider`.
- [x] Preserved `/auth/me` TanStack Query session rehydration and role guards.
- [x] Added logout cache invalidation for auth/session and shop-context queries.
- [x] Added dashboard-only loading skeleton composition.
- [x] Preserved direct URL access and browser back/forward behavior through App Router routes.
- [x] `frontend: npm test` — 54/54 passed.
- [x] `npm run type-check` passed.
- [x] `npm run lint` passed.
- [x] `npm run build` passed.
- [x] Desktop Playwright suite — 19/19 passed before final Link-only consistency cleanup.
- [x] `git diff --check` passed.

### Customer Dashboard UI Polish (2026-12-13)
- [x] Improved profile information hierarchy and responsive edit form without changing profile behavior.
- [x] Refined shop registration form layout and restored shared input styling without changing submission behavior.
- [x] Improved grocery-list creation, empty state, list summaries, and responsive list actions without changing list workflows.
- [x] Profile, shop registration, and grocery-list targeted tests — 11/11 passed.
- [x] Frontend lint, type-check, and production build passed.
- [x] `git diff --check` passed.

### Shop Catalogue UI Polish (2026-12-13)
- [x] Refined shop selection, category management, product creation, and product inventory layouts for owner and staff views.
- [x] Preserved owner-only category, price, and availability controls.
- [x] Styled the shared shop selector consistently with the catalogue controls.
- [x] Shop context tests — 2/2 passed.
- [x] Frontend lint, type-check, and production build passed.
- [x] `git diff --check` passed.

### Product Image Upload with Cloudinary and Multer (2026-12-22)
- [x] Added single-image JPEG/PNG/WebP uploads using Multer memory storage, 2 MB validation, content-signature checks, and lazily configured Cloudinary operations.
- [x] Added product image preview, validation, removal/replacement before submission, multipart create/edit requests, pending/duplicate-submit protection, notices, catalogue display, and no-image placeholders.
- [x] Added nullable `Product.imageUrl` and `Product.imagePublicId` fields and a non-destructive migration. The Prisma client was regenerated and the schema validated.
- [x] Preserved shop scoping and role checks. Owner creation and owner/staff product image replacement remain behind the existing authorization middleware.
- [x] Added cleanup of newly uploaded images on database persistence failure, deletion of replaced images after persistence, and product-deletion cleanup. Cleanup failures are logged server-side.
- [x] Cloudinary examples use placeholders only; the ignored local `backend/.env` is not committed and its credential values are not recorded here.
- [x] Backend verification: `npm test` (104/104), `npm run type-check`, `npm run lint`, `npm run build`, `npx prisma validate`, and Prettier checks for all changed backend TypeScript files passed.
- [x] Frontend verification: `npm test` (62/62), `npm run type-check`, `npm run lint`, and `npm run build` passed.
- [ ] Full backend `npm run format:check` still reports formatting issues in untouched `src/modules/auth/auth.controller.ts` and `src/modules/shops/shop.routes.ts`; changed backend files pass the targeted formatting check. Those unrelated files were left unchanged.
- [ ] Live Cloudinary/browser upload verification remains pending until valid Cloudinary credentials are configured. Automated tests mock Cloudinary and do not require external uploads.
- [x] Applied `20261222000000_product_images` to the configured hosted Neon database on 2026-12-27 after explicit project-owner authorization. The migration only adds two nullable product-image columns.
- [x] Follow-up UI fix: top-align the Add Product grid so the price and unit inputs do not stretch to the image-picker height.
- [x] Follow-up error handling: map Prisma missing-table/column errors to a safe 503 message explaining that migrations are pending, instead of exposing Prisma internals.
- [x] Confirmed all six migrations are applied with `prisma migrate status`; backend catalogue/schema-error tests (14/14) and customer catalogue tests (2/2) pass after the migration.
- [x] Follow-up verification: catalogue page tests (3/3), error-handler test (1/1), backend/frontend type-check, lint, and production builds passed.

### Cloudinary Runtime Configuration Follow-up (2026-12-27)
- [x] Backend now supports Cloudinary credentials as separate cloud name, API key, and API secret variables as well as `CLOUDINARY_URL`.
- [x] The ignored local `.env` now has a structurally valid Cloudinary URL; restarted the local backend to reload it and confirmed `/health` returns 200. No external Cloudinary upload was performed.

### Customer Product Browsing & Shopping Cart
- [x] Added customer catalogue search, category filtering, availability display, and empty states using the existing approved-shop catalogue APIs.
- [x] Added a customer-layout cart that survives navigation between shops, enforces one shop per cart, and requires confirmation before switching shops.
- [x] Added cart quantity controls, removal/clear actions, item count, product-price-based summary totals, and stale-unavailable-item blocking.
- [x] Integrated cart checkout with the existing server preflight and order APIs; changing the cart invalidates the displayed server quote, and successful order placement clears the cart.
- [x] Kept price, shop, and availability authority on the backend; product availability is represented by `isAvailable`.
- [x] Verification: frontend tests (69/69), type-check, lint, production build; backend order price/availability tests (13/13).
- Note: `grocery-list-manager.test.tsx` failed its empty-state visibility assertion in two isolated runs but passed in subsequent full-suite runs. That unrelated component and test were not changed.

### Product Stock Quantity Management (2026-12-28)
- [x] Added nonnegative integer `Product.stockQuantity` with a zero default and a forward-only migration that preserves existing product rows.
- [x] Required owners to provide a whole-number stock quantity when creating products and allowed owners to update it; backend validation rejects negative, fractional, malformed, and out-of-range values.
- [x] Displayed available stock on customer product cards; zero-stock products remain visible as out of stock and cannot be added to the cart. Cart quantity changes are limited to current stock and checkout is blocked if cached cart quantities exceed refreshed stock.
- [x] Reserved stock atomically with order creation and authoritative stock validation; an atomic conditional decrement prevents concurrent orders from overselling.
- [x] Adjusted reservations transactionally when an order is edited. Restored stock exactly once on shop rejection, eligible customer cancellation, and customer-approved item removal; declining a preparation-time change cancels and restores the remaining reserved items. Completion does not deduct stock again.
- [x] Added catalogue validation/service tests, customer stock display/cart tests, and order reservation, over-stock, concurrent-order, edit, cancellation, rejection, and change-request restoration tests.
- [x] Prisma schema validated and Prisma client regenerated. After the user's request to resolve the out-of-date schema, the additive migration was applied to the configured database and `prisma migrate status` confirmed it is up to date.
- [x] Verification: backend tests (113/113), frontend tests (71/71), backend/frontend type-check, lint, and production builds passed; Prisma schema validation and client generation passed.
- Limitation: database-backed concurrency verification remains pending an isolated local PostgreSQL test database; concurrency behavior was verified through service tests of the atomic conditional update.
