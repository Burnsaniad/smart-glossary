# Requirements Checklist (51–66)

Classification key:
- `FULLY IMPLEMENTED` — Backend, frontend, DB, and tests verified.
- `PARTIALLY IMPLEMENTED` — Exists in codebase; some details or verification remain.
- `IMPLEMENTED BUT BROKEN` — Exists but has a verified failing test or bug.
- `NOT IMPLEMENTED` — Missing.

| # | Requirement | Status | Evidence (Files / Endpoints / Models) | Notes / Verification |
|---|-------------|--------|---------------------------------------|----------------------|
| 51 | Authentication (sign in / sign up) | FULLY IMPLEMENTED | `backend/src/modules/auth/`, `frontend/src/app/login/page.tsx`, `register/page.tsx`, `User` model | `auth.test.ts` (16/16 passed) |
| 52 | Shop Selection & Catalogue | FULLY IMPLEMENTED | `backend/src/modules/shops/`, `catalogue/`, `frontend/src/app/(dashboard)/customer/shops/[shopId]/page.tsx`, `customer-catalogue.tsx` | Fixed `CardMotion` fade-in race in `customer-catalogue.test.tsx:253`; all 30/30 frontend test files pass |
| 53 | Grocery List / Cart | FULLY IMPLEMENTED | `backend/src/modules/grocery-lists/`, `GroceryList`/`GroceryListItem` models, `frontend/src/hooks/use-customer-cart.tsx`, `customer/lists/` | `grocery-list.test.ts` (4/4 passed) |
| 54 | Estimated Total | PARTIALLY IMPLEMENTED | `customer-checkout.tsx`, `order.routes.ts` (`POST /preflight`), `OrderItem` snapshots | Backend exists; needs explicit UI/service walkthrough |
| 55 | Monthly Budget | FULLY IMPLEMENTED | `backend/src/modules/budgets/` (`PUT /`, `GET /current`, `POST /check`), `MonthlyBudget` model, `customer/budget/page.tsx` | `budget.test.ts` (7/7 passed) |
| 56 | Budget Confirmation Dialog | PARTIALLY IMPLEMENTED | `customer-checkout.tsx`, `POST /api/v1/budgets/check`, `POST /api/v1/orders/preflight` | Confirm exact dialog wording/flow in UI |
| 57 | Order Placement (`PENDING`) | FULLY IMPLEMENTED | `POST /api/v1/orders`, `CustomerOrder`, `OrderItem`, `order.service.ts` | `order.test.ts` (19/19 passed) |
| 58 | Customer Order Modify/Cancel | FULLY IMPLEMENTED | `PATCH /api/v1/orders/:orderId/items`, `DELETE /api/v1/orders/:orderId`, `customer/orders/[orderId]/page.tsx` | Covered by `order.test.ts` |
| 59 | Shop Accept/Reject | FULLY IMPLEMENTED | `PATCH /api/v1/shops/:shopId/orders/:orderId/accept` & `/reject`, `shop-orders-page.tsx` | Covered by `order.test.ts` |
| 60 | Order Preparation | FULLY IMPLEMENTED | `PATCH /api/v1/shops/:shopId/orders/:orderId/prepare` & `/ready`, `OrderStatus` enum | Covered by `order.test.ts` |
| 61 | QR Code Generation (1h validity) | FULLY IMPLEMENTED | `QRPickup` model, `backend/src/modules/qr-pickup/qr-pickup.service.ts` (`QR_PICKUP_VALIDITY_MS = 60 * 60 * 1000`, `randomBytes(32)`, SHA-256 `tokenHash`) | `qr-pickup.test.ts` (11/11 passed); exact 1-hour TTL verified in code |
| 62 | Customer QR Access | PARTIALLY IMPLEMENTED | `GET /api/v1/orders/:orderId/qr`, `POST /api/v1/orders/:orderId/qr/replace`, `customer/orders/[orderId]/page.tsx` | Verify UI rendering of QR & expiry timer in browser |
| 63 | QR Scanning & Verification | FULLY IMPLEMENTED | `POST /api/v1/shops/:shopId/qr/verify` (`verifyQrPickup` atomic `updateMany` in transaction, returns `paymentConfirmed: false`), `shop/pickup/page.tsx`, `html5-qrcode` | Backend security & atomicity verified in code + tests |
| 64 | Manual Order ID Verification | FULLY IMPLEMENTED | `POST /api/v1/shops/:shopId/qr/verify` (`input.orderId` branch uses identical shop/status/expiry/atomic checks) | Verified in `qr-pickup.service.ts` |
| 65 | Cash Payment | FULLY IMPLEMENTED | `Payment` model (`method: CASH`), `backend/src/modules/payments/` | `payment.test.ts` (7/7 passed) |
| 66 | Payment Confirmation & Completion | FULLY IMPLEMENTED | `POST /api/v1/shops/:shopId/orders/:orderId/payment/confirm`, `PaymentStatus.CONFIRMED`, `OrderStatus.COMPLETED` | `payment.test.ts` (7/7 passed) |
