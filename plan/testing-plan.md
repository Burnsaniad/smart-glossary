# Testing Plan — Smart Grocery Planner & QR Pickup System

## 1. Automated Baseline Tests
- Backend: `cd ~/Projects/smart-glossary/backend && mise exec node@26 -- npm test` (125/125 passing).
- Frontend: `cd ~/Projects/smart-glossary/frontend && mise exec node@26 -- npm test` (91/92 passing; 1 failing in `customer-catalogue.test.tsx:253`).
- Type checks: `npm run type-check` in both `backend/` and `frontend/` (run `npx next typegen` first in `frontend/`).
- Lint: `npm run lint` in both `backend/` and `frontend/`.

## 2. Functional Test Cases (End-to-End Workflow)
1. **Auth (51):** Register customer, sign in, access protected routes, reject invalid credentials.
2. **Shop & Catalogue (52):** Select approved shop, view shop-specific products, verify out-of-stock products are visibly marked and disabled for cart addition.
3. **Grocery List & Totals (53–54):** Add items, update quantities, verify estimated total recalculates automatically.
4. **Budget & Confirmation (55–56):** Set monthly budget; add items exceeding remaining budget; confirm dialog appears before order submission.
5. **Order Lifecycle (57–60):** Place `PENDING` order; modify/cancel before acceptance; shop accepts, starts preparing, marks ready.
6. **QR Pickup (61–64):** Generate QR on accepted order (1h validity); customer views QR; shop scans QR to verify; fallback manual order ID performs same server-side validation.
7. **Cash Payment & Completion (65–66):** Confirm cash payment by authorized shop staff; order becomes `COMPLETED`; QR marked consumed/inactive; duplicate payment confirmation rejected.

## 3. Security & Edge Cases
- Cross-shop order placement rejected.
- Insufficient stock rejected atomically.
- Client-tampered prices/totals ignored (server recalculates).
- Expired or reused QR token rejected.
- Unauthorized customer/shop staff cannot read or mutate another user's/shop's order.
- Accepted order cannot be modified by customer directly.
