# Interactive Browser Smoke Test Report

**System:** Smart Grocery Planner & QR Pickup System (`http://localhost:3000`, backend `http://localhost:4000`)  
**Date:** 2026-12-30  

## Test Cases (1–20)

| # | Test Case | Status | Details / Findings |
|---|---|---|---|
| 1 | Open homepage & check console/network errors | **PASS** | Homepage loads cleanly with Sign in / Create account links. Minor UI typo: `"Plan groceries and collect pre-orders withless waiting."` (missing space between `with` and `less`). |
| 2 | Customer authentication (register/sign in) | **PASS** | Registered `smoketest_20261229@example.com` / `TestUser123!`. Redirected to `/customer` with toast `"Your account is ready."`. |
| 3 | Navigate to `/customer/shops` | **PASS** | Loaded 5 approved shops with search and category filters. |
| 4 | Select an approved shop & browse catalogue | **PASS** | Opened Agro Super Shop (`/customer/shops/cmx3lg5k200033auz0rtzm4b7`); products rendered (Meat ৳900, Plane Rice ৳65) with images, stock counts, and category filters. |
| 5 | Add multiple products to the cart | **PASS** | Added Meat (৳900) and Plane Rice (৳65); cart showed `2 items`, total `৳965.00`. |
| 6 | Change quantities & verify estimated total | **PASS** | Increased Plane Rice qty `1 -> 2`; cart updated to `3 items`, line total `৳130.00`, total `৳1030.00`. |
| 7 | Navigate to `/customer/budget` & set/check budget | **PASS** | Saved `2026-12` monthly budget `৳500.00`; summary updated to Remaining `৳500.00`, Usage `0%` with toast `"Monthly budget saved."`. |
| 8 | Test budget-over-limit confirmation dialog | **PASS** | Cart reset to 0 on full navigation; re-added Meat (`৳900`), clicked `Review server-priced total`. Server returned estimate `৳900.00`, remaining `৳-400.00`, alert and button `"Confirm over-budget order"`. |
| 9 | Place an order | **PASS** | Clicked `"Confirm over-budget order"`; toast `"Placing your order..."` appeared and cart cleared to 0 items. |
| 10 | Verify order in `/customer/orders` | **PASS** | Order `cmy94w374000uv1t65mhzy4ou` appeared at Agro Super Shop (`PENDING`, `1 items · Total ৳900`). |
| 11 | Customer modify/cancel pending order | **PASS (Partial)** | Modified Meat qty `1 -> 2`, saved; total updated `৳900 -> ৳1800`. `Cancel order` button present (not clicked to preserve order). |
| 12 | Sign out & sign in as Shop owner (`arafat1@gmail.com`) | **PASS** | Signed in as `arafat1@gmail.com` / `Aa12345^`; redirected to `/shop` with toast `"Welcome back."`. |
| 13 | Inspect `/shop/orders`, accept order, start preparation | **PASS (Partial)** | Accepted existing test order `cmy90jm57000nv1t6bllvia25` at **Shopno super shop** (`ACCEPTED` + `"Order accepted."`). Clicking `"Start preparation"` timed out before becoming interactive. |
| 14 | Verify QR code generation | **BLOCKED** | Not reached (`"Start preparation"` click timed out). |
| 15 | Customer QR display & expiry | **BLOCKED** | Not reached (also customer test order was placed at Agro Super Shop instead of Shopno super shop). |
| 16 | Open `/shop/pickup` as shop owner | **BLOCKED** | Not reached. |
| 17 | Manual order ID verification & QR scanner UI | **BLOCKED** | Not reached. |
| 18 | Confirm cash payment | **BLOCKED** | Not reached. |
| 19 | Verify order becomes `COMPLETED` | **BLOCKED** | Not reached. |
| 20 | Verify QR reuse & duplicate payment prevented | **BLOCKED** | Not reached. |

## Console Errors Observed
- **Chrome extension CSP error** (unrelated to app code): `unsafe-eval` blocked in `chrome-extension://564a4b27-6b15-4adc-959e-cbff6ddccb32/`.
- **Next.js Instant Navigation dev overlay errors** on `/customer/shops`, `/customer/shops/[shopId]`, and `/shop/orders`: `Could not validate that a segment in your UI has instant navigation.`

## Bugs Discovered & Recommended Fixes
1. **Homepage heading typo**: `"withless waiting."` → add space (`"with less waiting."`).
2. **Cart not persisted across full page navigation**: Navigating away and back cleared the cart. Persist cart in `localStorage` if cross-page persistence is desired.
3. **Pluralization bug**: `/customer/orders` shows `"1 items"` instead of `"1 item"`.
4. **Slow/blocked interactivity after accepting order**: `"Start preparation"` button click timed out immediately after accepting an order on `/shop/orders` — check for re-render/disabled state or toast overlay overlap.
5. **Next.js route segment validation warnings**: Investigate `Could not validate that a segment in your UI has instant navigation` on `/customer/shops`, `/customer/shops/[shopId]`, and `/shop/orders`.
