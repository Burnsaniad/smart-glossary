# Smart Grocery Planner & QR Pickup System — Project Hierarchy

> **Implementation reference, inspected 2026-11-30.** This document describes the checked-in application structure and behavior. “Implemented” means represented in the current frontend/backend code; it does not imply live database or production verification. Known gaps and documentation/diagram differences are called out explicitly below.

## 1. System at a glance

The project is a modular monolith with a Next.js web application, an Express REST API, and PostgreSQL accessed through Prisma. The API owns business validation, authorization, price calculations, order transitions, QR verification, and payment confirmation.

```text
Smart_Glossary/
├── frontend/
│   ├── src/app/                 # App Router pages
│   ├── src/components/           # Shared UI, role shell, checkout
│   ├── src/hooks/                # Authentication and shop context
│   ├── src/lib/                  # API client, navigation, shared types
│   └── tests/                    # Playwright critical-flow tests
├── backend/
│   ├── prisma/                   # Prisma schema and migrations
│   └── src/
│       ├── config/               # Environment validation
│       ├── lib/                  # Prisma access, errors, response envelope
│       ├── middlewares/           # Central error and 404 handlers
│       ├── modules/              # Feature routes/controllers/services
│       ├── app.ts                # Express middleware and route mounts
│       └── server.ts             # HTTP server lifecycle
└── docs/
    ├── diagrams/                 # Four supplied PNG diagrams
    └── PROJECT-HIERARCHY.md      # This document
```

### Application route hierarchy

```mermaid
flowchart TD
  Browser[Browser]
  Browser --> Public[Public pages]
  Public --> Home["/"]
  Public --> Login["/login"]
  Public --> Register["/register"]
  Browser --> Customer["Customer pages"]
  Customer --> Shops["/customer"]
  Customer --> ShopCatalogue["/customer/shops/:shopId"]
  Customer --> Lists["/customer/lists"]
  Lists --> ListDetail["/customer/lists/:listId"]
  Customer --> Budget["/customer/budget"]
  Customer --> Orders["/customer/orders"]
  Orders --> OrderDetail["/customer/orders/:orderId"]
  Customer --> Notifications["/customer/notifications"]
  Browser --> Shop["Shop Owner and Staff pages"]
  Shop --> ShopDashboard["/shop"]
  Shop --> Catalogue["/shop/catalogue"]
  Shop --> ShopOrders["/shop/orders"]
  Shop --> Pickup["/shop/pickup"]
  Shop --> StaffManagement["/shop/staff (owner only)"]
  Browser --> Admin["Admin pages"]
  Admin --> Approvals["/admin"]
```

## 2. Frontend routes by role

Dashboard pages use `DashboardShell`, which calls `/auth/me`, redirects unauthenticated users to `/login`, and redirects authenticated users with a mismatched role to their role dashboard. This is a **client-side UX guard**, not the security boundary; protected API handlers enforce access independently. The landing, login, and registration pages are public.

### Public

| Route       | Access | Purpose and implemented features                                                                                              |
| ----------- | ------ | ----------------------------------------------------------------------------------------------------------------------------- |
| `/`         | Public | Product landing page with links to sign-in and customer registration. It does not automatically redirect an existing session. |
| `/login`    | Public | Email/password sign-in; successful login routes to `/customer`, `/shop`, or `/admin` according to the returned role.          |
| `/register` | Public | Creates a **customer** account and starts its session. There is no shop application form in the frontend.                     |

### Customer

All customer pages below require an authenticated `CUSTOMER` session in the dashboard shell.

| Route                        | Purpose and implemented features                                                                                                                                                 |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/customer`                  | Lists administrator-approved shops and links to their catalogues.                                                                                                                |
| `/customer/shops/[shopId]`   | Browses a shop’s available catalogue, tracks cart quantities, and starts server-priced checkout.                                                                                 |
| `/customer/lists`            | Lists the customer’s shop-specific grocery lists and creates a list for an approved shop.                                                                                        |
| `/customer/lists/[listId]`   | Adds available catalogue products, changes quantities, removes items, displays an estimate, and checks out with explicit **Keep** or **Clear** choice.                           |
| `/customer/budget`           | Views/sets the current monthly budget.                                                                                                                                           |
| `/customer/orders`           | Lists the customer’s orders and links to order details.                                                                                                                          |
| `/customer/orders/[orderId]` | Shows status/items; supports pre-preparation changes/cancellation, shop change-request approval/decline while preparing, QR status, and replacement QR generation when eligible. |
| `/customer/notifications`    | Lists the customer’s in-app notifications and marks them read.                                                                                                                   |

The original QR secret is not returned by the QR-status endpoint. After a reload, the page displays the last QR’s metadata/status; the customer can generate a replacement when eligible, which displays a new QR and revokes the previous one.

### Shop Owner

Owners and staff share `/shop`, `/shop/catalogue`, `/shop/orders`, and `/shop/pickup`. The pages discover authorized shops through `/shops/mine` and provide a shop picker. Shop context selection is held in page-level client state and defaults to the first returned shop.

| Route             | Purpose and owner capabilities                                                                                                              |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `/shop`           | Shop dashboard and links to catalogue, orders, and pickup workflows.                                                                        |
| `/shop/catalogue` | Manage catalogue. Owners can create/edit/delete categories and create/edit/delete products, including prices and availability.              |
| `/shop/orders`    | View shop orders; accept/reject, start preparation, request removal of unavailable items, and mark ready when no change request is pending. |
| `/shop/pickup`    | Start/stop browser-camera QR scanning or enter an Order ID; after successful verification, separately confirm cash payment.                 |
| `/shop/staff`     | Owner-only UI for assigning an existing account by email and removing staff membership.                                                     |

There is no frontend route for shop registration or editing shop profile, although corresponding backend APIs exist.

### Shop Staff

Staff use the shared routes `/shop`, `/shop/catalogue`, `/shop/orders`, and `/shop/pickup`. The backend returns only the staff member’s assigned shop through `/shops/mine`. The `/shop/staff` page is not available to staff: its shell requires `SHOP_OWNER`.

The staff-facing catalogue page is read-only. The backend nevertheless permits assigned staff to edit non-price/non-availability product fields and delete products; see [Role and permission matrix](#4-role-and-permission-matrix).

### Admin

| Route    | Access                | Purpose and implemented features                                                                   |
| -------- | --------------------- | -------------------------------------------------------------------------------------------------- |
| `/admin` | Authenticated `ADMIN` | Lists pending shop applications and provides approve/reject actions. No other admin UI is present. |

## 3. Backend architecture and API

### Request flow and responsibility layers

```mermaid
flowchart LR
  UI[Next.js page or component] -->|JSON, credentials included| Client[frontend/src/lib/api.ts]
  Client -->|/api/v1| Express[Express app]
  Express --> Middleware[Helmet, CORS, parsers, cookies, logging]
  Middleware --> Routes[Feature route and auth guards]
  Routes --> Controller[Controller: HTTP mapping and schema parsing]
  Controller --> Service[Service: authorization, domain rules, transactions]
  Service --> Prisma[Prisma client]
  Prisma --> DB[(PostgreSQL)]
  Service -->|after persistence| Notify[Notification service]
  Notify --> Provider[Resend adapter, when configured]
```

Controllers parse request data and map results into the common success envelope. Services contain the domain rules and call Prisma directly. **There is no separate repository layer.** Validation schemas are implemented with Zod; errors pass through centralized middleware.

### Backend source hierarchy

| Location                                   | Responsibility                                                                                                                                                                |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `backend/src/app.ts`                       | Configures Helmet, credentialed CORS, JSON/url-encoded parsing (1 MB), signed-cookie parsing, Morgan outside test mode, `/health`, API route mounts, 404, and error handlers. |
| `backend/src/server.ts`                    | Starts the HTTP server and handles process/server shutdown lifecycle.                                                                                                         |
| `backend/src/config/env.ts`                | Validates runtime configuration. Production requires `DATABASE_URL` and explicitly set `CORS_ORIGINS`.                                                                        |
| `backend/src/lib/db.ts`                    | Lazy Prisma client / PostgreSQL adapter access.                                                                                                                               |
| `backend/src/lib/errors.ts`, `response.ts` | Application error classes and success/error JSON envelopes.                                                                                                                   |
| `backend/src/middlewares/`                 | Central 404 and error handling; production errors do not expose stack traces/database internals in responses.                                                                 |
| `backend/src/modules/auth/`                | Authentication routes, schemas, controller, service, middleware, and types.                                                                                                   |
| `backend/src/modules/shops/`               | Shop listing, application, profile update, approval/rejection, and staff membership. Admin shop routes are implemented here, not in an `admin` module.                        |
| `backend/src/modules/catalogue/`           | Public and shop-managed catalogue/category routes, schemas, controller, and service. Categories and products share one module.                                                |
| `backend/src/modules/grocery-lists/`       | Customer list and list-item management and live-price estimates.                                                                                                              |
| `backend/src/modules/budgets/`             | Monthly budget, spending calculation, and checkout budget checks.                                                                                                             |
| `backend/src/modules/orders/`              | Preflight, order placement/query/update/cancel, shop lifecycle, unavailable-item change requests, and customer responses.                                                     |
| `backend/src/modules/qr-pickup/`           | Opaque QR token issuance, customer/shop replacement, status, verification, and sensitive-route limiting.                                                                      |
| `backend/src/modules/payments/`            | Cash payment confirmation and order completion transaction.                                                                                                                   |
| `backend/src/modules/notifications/`       | In-app/email persistence, event dispatch, Resend adapter, and delivery status/retry behavior.                                                                                 |

The repository does **not** contain separate `users`, `admin`, `categories`, `products`, or `shop-staff` backend modules. User self-service is limited to authentication/session endpoints; admin shop actions live under `shops`.

### API endpoint groups

All API routes are mounted under `/api/v1`; the server health endpoint is `/health`. `Cookie` authentication is used by the browser; protected routes also accept bearer tokens where `requireAuthentication()` is applied. The API returns `{ success: true, data: ... }` on success and a structured error response on failure.

| Effective endpoint(s)                                                                                                                      | Access                                                            | Responsibility                                                                                                                          |
| ------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /auth/register`, `POST /auth/login`                                                                                                  | Public; rate limited                                              | Customer registration and login.                                                                                                        |
| `POST /auth/logout`, `GET /auth/me`                                                                                                        | Authenticated                                                     | Clear access cookie and return current authenticated user.                                                                              |
| `GET /shops`                                                                                                                               | Public                                                            | List approved shops.                                                                                                                    |
| `GET /shops/:shopId`                                                                                                                       | Public                                                            | Get an approved shop.                                                                                                                   |
| `POST /shops`                                                                                                                              | Authenticated `CUSTOMER` or `SHOP_OWNER`                          | Create a pending shop application; service changes a customer’s role to `SHOP_OWNER`.                                                   |
| `GET /shops/mine`                                                                                                                          | `SHOP_OWNER` or `SHOP_STAFF`                                      | Discover own shops or the staff member’s assigned shop.                                                                                 |
| `PATCH /shops/:shopId`                                                                                                                     | Owning `SHOP_OWNER`                                               | Update shop name, address, or phone.                                                                                                    |
| `GET /shops/:shopId/staff`, `POST /shops/:shopId/staff`, `DELETE /shops/:shopId/staff/:staffUserId`                                        | Owning `SHOP_OWNER`                                               | List, assign, and remove staff membership.                                                                                              |
| `GET /admin/shops/pending`, `PATCH /admin/shops/:shopId/approve`, `PATCH /admin/shops/:shopId/reject`                                      | `ADMIN`                                                           | Review and decide shop applications. Approval/rejection handlers are not limited to pending status by their service-level state checks. |
| `GET /shops/:shopId/categories`, `GET /shops/:shopId/products`, `GET /shops/:shopId/products/:productId`                                   | Public; approved shop only                                        | Browse categories and available products.                                                                                               |
| `GET /shops/:shopId/manage/categories`, `GET /shops/:shopId/manage/products`                                                               | Shop owner or assigned staff                                      | Read shop’s managed catalogue.                                                                                                          |
| `POST /shops/:shopId/categories`, `PATCH /shops/:shopId/categories/:categoryId`, `DELETE /shops/:shopId/categories/:categoryId`            | Owning `SHOP_OWNER`                                               | Create, edit, and delete categories.                                                                                                    |
| `POST /shops/:shopId/products`                                                                                                             | Owning `SHOP_OWNER`                                               | Create a product.                                                                                                                       |
| `PATCH /shops/:shopId/products/:productId`                                                                                                 | Owning `SHOP_OWNER` or assigned staff                             | Update product fields; only owner may change price/availability.                                                                        |
| `DELETE /shops/:shopId/products/:productId`                                                                                                | Owning `SHOP_OWNER` or assigned staff                             | Delete a product if no protected references prevent deletion.                                                                           |
| `/catalogue/:shopId/...`                                                                                                                   | Same as corresponding public/manage catalogue routes              | Alias mount of the catalogue router; the same router is also mounted under `/shops`.                                                    |
| `POST /grocery-lists`, `GET /grocery-lists`, `GET /grocery-lists/:listId`, `PATCH /grocery-lists/:listId`, `DELETE /grocery-lists/:listId` | `CUSTOMER`; list ownership enforced                               | Create/list/read/rename/delete shop-specific grocery lists.                                                                             |
| `POST /grocery-lists/:listId/items`, `PATCH /grocery-lists/:listId/items/:itemId`, `DELETE /grocery-lists/:listId/items/:itemId`           | `CUSTOMER`; list ownership enforced                               | Add/update/remove catalogue-backed list items.                                                                                          |
| `PUT /budgets`, `GET /budgets/current`, `GET /budgets/:month`, `POST /budgets/check`                                                       | `CUSTOMER`                                                        | Set/read monthly budget and calculate budget impact.                                                                                    |
| `POST /orders/preflight`                                                                                                                   | `CUSTOMER`                                                        | Recalculate current server-side order total and budget impact before checkout.                                                          |
| `POST /orders`, `GET /orders`, `GET /orders/:orderId`                                                                                      | `CUSTOMER`; owner scope enforced                                  | Place and list/read the customer’s orders.                                                                                              |
| `PATCH /orders/:orderId/items`, `DELETE /orders/:orderId`                                                                                  | `CUSTOMER`; owner scope enforced                                  | Modify or cancel eligible orders before preparation starts.                                                                             |
| `PATCH /orders/changes/:changeId/approve`, `PATCH /orders/changes/:changeId/decline`                                                       | `CUSTOMER`; order owner enforced                                  | Respond to a pending shop change request. Declining cancels the order.                                                                  |
| `GET /shops/:shopId/orders`, `GET /shops/:shopId/orders/:orderId`                                                                          | Shop owner/staff; shop scope enforced in service                  | Read orders for the selected shop.                                                                                                      |
| `PATCH /shops/:shopId/orders/:orderId/accept`, `/reject`, `/prepare`, `/ready`                                                             | Shop owner/staff; shop scope enforced                             | Perform permitted order transitions. Accept issues the QR in the same transaction.                                                      |
| `POST /shops/:shopId/orders/:orderId/change-requests`                                                                                      | Shop owner/staff; shop scope enforced                             | Propose removal of unavailable items while preparing.                                                                                   |
| `GET /orders/:orderId/qr`, `POST /orders/:orderId/qr/replace`                                                                              | `CUSTOMER`; order ownership enforced; sensitive requests limited  | Read QR metadata and replace an eligible customer’s QR. Status reads do not disclose the token.                                         |
| `POST /shops/:shopId/orders/:orderId/qr/replace`, `POST /shops/:shopId/qr/verify`                                                          | Shop owner/staff; shop scope enforced; sensitive requests limited | Replace eligible shop QR or verify by token/Order ID.                                                                                   |
| `POST /shops/:shopId/orders/:orderId/payment/confirm`                                                                                      | Shop owner/staff; shop scope enforced                             | Confirm cash only after valid QR consumption and complete the order atomically.                                                         |
| `GET /notifications`, `PATCH /notifications/:notificationId/read`                                                                          | Any authenticated user; own notifications only                    | Read in-app notifications and mark them read.                                                                                           |

The browser’s public catalogue calls use `/shops/:shopId/products`; both `/shops` and `/catalogue` mounts exist in the backend.

## 4. Role and permission matrix

| Capability                       | CUSTOMER                                                                                  | SHOP_OWNER                                                            | SHOP_STAFF                                                                                                            | ADMIN                                           |
| -------------------------------- | ----------------------------------------------------------------------------------------- | --------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| Register/login                   | Register as customer; sign in/out                                                         | Sign in; a customer becomes owner after shop application              | Sign in after owner assignment                                                                                        | Sign in; admin provisioning is outside this API |
| Browse approved shops/catalogues | Yes                                                                                       | Public catalogue endpoints                                            | Public catalogue endpoints                                                                                            | Public catalogue endpoints                      |
| Grocery lists/budget             | Own lists and budget only                                                                 | No                                                                    | No                                                                                                                    | No                                              |
| Place and manage customer orders | Own orders; edit/cancel before preparation                                                | Only if the account is acting with customer role (not the owner role) | No                                                                                                                    | No                                              |
| Shop context                     | No                                                                                        | Own shops                                                             | Exactly one assigned shop                                                                                             | No                                              |
| Shop profile                     | No frontend editor; API allows own shop update                                            | Own shop only                                                         | No                                                                                                                    | No                                              |
| Categories                       | No                                                                                        | Create/edit/delete own-shop categories                                | Read managed categories; no category writes                                                                           | No                                              |
| Products                         | Browse available products                                                                 | Create/edit/delete own-shop products; controls price and availability | Read in UI; API permits non-price/non-availability edits and deletion, but not creation or price/availability changes | No                                              |
| Process orders                   | No                                                                                        | Own shop’s orders                                                     | Assigned shop’s orders                                                                                                | No                                              |
| Replace/verify pickup QR         | Customer may replace own eligible ready order before any QR was consumed; no verification | Replace eligible shop QR; verify shop pickup                          | Same, for assigned shop                                                                                               | No                                              |
| Confirm cash payment             | No                                                                                        | Own shop; only after QR consumption                                   | Assigned shop; only after QR consumption                                                                              | No                                              |
| Staff membership management      | No                                                                                        | Assign/remove staff for own shop                                      | No                                                                                                                    | No                                              |
| Administer shops                 | May submit a shop application via API                                                     | No decision authority                                                 | No                                                                                                                    | List pending; approve/reject through API        |
| Notifications                    | Own in-app notifications; email event delivery is server-side                             | Can query own in-app notification endpoint                            | Same                                                                                                                  | Same                                            |

```mermaid
flowchart LR
  Customer[CUSTOMER] --> OwnLists[Own grocery lists and budget]
  Customer --> OwnOrders[Own order placement and pre-preparation changes]
  Customer --> OwnQr[Own eligible QR replacement]
  Owner[SHOP_OWNER] --> OwnShop[Owned shop resources]
  Owner --> StaffAdmin[Assign/remove shop staff]
  Owner --> CatalogControl[Category writes and product price/availability]
  Owner --> ShopOrders[Shop order, pickup, and cash workflows]
  Staff[SHOP_STAFF] --> AssignedShop[Single assigned shop scope]
  AssignedShop --> ShopOrders
  AssignedShop --> LimitedCatalog[Product metadata edits/deletion via API]
  Admin[ADMIN] --> ShopReview[Shop approval/rejection]
  ShopOrders -->|shop membership checked| Backend[Backend authorization]
  OwnOrders -->|customer ownership checked| Backend
  CatalogControl -->|owner role checked| Backend
  ShopReview -->|admin role checked| Backend
```

### Authorization invariants enforced by the backend

- Registration assigns `CUSTOMER`; clients cannot choose their role. Shop application is authenticated, excludes `ADMIN`, creates a `PENDING` shop, and promotes an eligible account to `SHOP_OWNER`.
- Staff assignment is owner-only, uses an existing active account, disallows admin/owner accounts and existing staff memberships, and updates the assigned account to `SHOP_STAFF`. `ShopStaff.userId` is unique; `shopId` is not, so one shop can have multiple staff and one staff user can belong to only one shop. Removing staff resets the user role to `CUSTOMER`.
- Customer list, order, and QR operations are checked against the authenticated customer’s own resource IDs.
- Shop operations check the owner ID or staff membership for the target shop in route middleware and/or the service. Product/category records are also checked against the shop ID.
- Admin routes are restricted to `ADMIN`; there are no general user-administration endpoints.
- The frontend’s role navigation and guards do not replace these API checks.

## 5. Feature breakdown by role

### Customer features

- Register and authenticate; browse approved shops and available products.
- Build cart quantities and submit a server-priced preflight before order placement.
- Create multiple grocery lists, each belonging to one shop. Lists reference catalogue products; there is no free-text item path or mixed-shop splitting.
- View current monthly budget, set it, and see estimated impact. Spending is computed from confirmed payments on completed orders. If a checkout exceeds the configured remaining budget, the server requires explicit confirmation; totals are recalculated at order placement.
- Track own order lifecycle; edit items or cancel while `PENDING`/`ACCEPTED`.
- During `PREPARING`, approve the shop’s unavailable-item removal request or decline it (which cancels the order). There is no automatic response timeout.
- View QR metadata, display a newly issued/replacement QR while it is held in page state, and replace an eligible QR for own `READY_FOR_PICKUP` order if no QR has ever been consumed.
- Read/mark own in-app notifications.

### Shop Owner features

- Submit/update own shop through API; a submitted shop begins in `PENDING`. Only `APPROVED` shops are listed to customers and accepted as order sources.
- Manage own categories, products, prices, and availability. Owner can add/remove staff and discover own shops.
- Process orders; request removal of unavailable items during preparation; move an order to ready only when no change request is pending.
- Replace an eligible QR, verify pickup, and separately confirm cash payment for orders in the owner’s shop.

### Shop Staff features

- Discover the shop to which the staff account is assigned.
- Process that shop’s orders, use QR camera/manual Order ID pickup verification, replace eligible QR, and confirm cash payment after QR verification.
- Catalogue UI is read-only for staff. At API level, staff can patch non-price/non-availability product fields and delete products. Price and availability changes are explicitly owner-only; category writes and product creation are owner-only.
- Cannot select another shop’s resources or manage staff.

### Admin features

- Review pending shop applications and approve or reject them through `/admin`.
- The current implementation does not expose customer/user administration, shop suspension, analytics, or broader platform settings.

## 6. Data model hierarchy

The Prisma schema in `backend/prisma/schema.prisma` contains these models:

```text
User
├── Shop (owner; separately approved by an optional User)
│   ├── ShopStaff ── one user membership per staff account
│   ├── Category
│   │   └── Product
│   ├── GroceryList
│   └── CustomerOrder
│       ├── OrderItem (purchase-time name/price snapshots)
│       ├── QRPickup (multiple historical rows; hashed token)
│       ├── Payment (at most one per order)
│       ├── OrderChangeRequest
│       │   └── OrderChangeItem
│       └── Notification
├── GroceryList ── GroceryListItem ── Product
├── MonthlyBudget
└── Notification
```

Important actual model constraints include unique user email, unique staff `userId`, unique category/product names within a shop, one list entry per product/list, one order item per product/order, unique QR token hash, one payment per order, and unique notification event key when present. `CustomerOrder.shopId` is required; every order belongs to one shop. Monetary product/order/payment amounts use Prisma `Decimal`. Five migrations are recorded in the progress tracker as the current migration set.

Relevant enums include `UserRole`, `UserStatus`, `ShopStatus`, `OrderStatus`, `SourceListChoice`, cash-only `PaymentMethod`, `PaymentStatus`, notification channel/status/type, and change-request status/action. `SMS` and `EXPIRED` enum values exist, but no SMS delivery or automatic expiry workflow is implemented.

## 7. Business workflows

### Registration and shop approval

1. Public registration validates input and creates an active `CUSTOMER` with a bcrypt password hash.
2. Authenticated `CUSTOMER` or `SHOP_OWNER` submits `POST /shops`; the API creates a `PENDING` shop. A customer is promoted to `SHOP_OWNER`.
3. Admin lists pending applications and approves/rejects. Customer shop discovery only returns approved shops.
4. An owner may assign an existing eligible account as staff. The account receives `SHOP_STAFF` and one shop membership.

**UI limitation:** no shop application/profile management page currently invokes these shop endpoints.

### Grocery-list and checkout workflow

1. Customer creates a list for one approved shop.
2. List items must reference available products belonging to that same shop; list estimate uses current catalogue prices.
3. Customer checks out either cart items or list items. List checkout requires explicit `KEEP` or `CLEAR`.
4. `/orders/preflight` calculates current product prices and budget impact server-side. `POST /orders` repeats validation and calculation, snapshots product names/prices, creates a `PENDING` order transactionally, and clears list items only when `CLEAR` was chosen.
5. Budget spending counts confirmed payment records for completed orders; over-budget checkout requires `confirmOverBudget`.

### Order, modification, and unavailable-item workflow

1. Shop accepts or rejects a `PENDING` order. Acceptance creates the QR in the acceptance transaction; rejection does not.
2. Accepted order moves to `PREPARING`.
3. Customer can edit/cancel while status is `PENDING` or `ACCEPTED`.
4. During preparation, shop may request removal of unavailable order items. A pending request blocks marking ready.
5. Customer approval removes the requested items and recalculates the total from the order’s snapshotted unit prices. Decline sets the order to `CANCELLED`.
6. With no pending change request, shop marks the order `READY_FOR_PICKUP`.

```mermaid
stateDiagram-v2
  [*] --> PENDING: Customer places order
  PENDING --> ACCEPTED: Shop accepts / QR issued
  PENDING --> REJECTED: Shop rejects
  PENDING --> CANCELLED: Customer cancels
  ACCEPTED --> PREPARING: Shop starts preparation
  ACCEPTED --> CANCELLED: Customer cancels
  PREPARING --> PREPARING: Change request pending
  PREPARING --> PREPARING: Customer approves removal / total recalculated
  PREPARING --> CANCELLED: Customer declines change request
  PREPARING --> READY_FOR_PICKUP: Shop marks ready
  READY_FOR_PICKUP --> READY_FOR_PICKUP: QR is verified and consumed
  READY_FOR_PICKUP --> COMPLETED: Staff confirms cash after QR consumption
```

`EXPIRED` is an enum value, but no automatic no-show expiry transition or endpoint was found. The expiry policy is unresolved.

### QR pickup and cash payment

1. On acceptance, backend generates a cryptographically secure opaque token, stores its SHA-256 hash, and sets one-hour validity from issuance.
2. The customer QR-status endpoint returns metadata, not the bearer token. Replacement is allowed for the customer’s own ready order and by authorized shop owner/staff for that shop, only before any QR token for the order has been consumed. Replacing revokes the prior active token.
3. Authorized owner/staff verifies either the raw QR token or manual Order ID. The order must belong to their shop and be `READY_FOR_PICKUP`; QR must be active, unexpired, unrevoked, and unused.
4. A conditional database update consumes the QR once. Verification returns `paymentConfirmed: false` and does not change order status.
5. Staff separately confirms cash. Payment amount comes from the order total; the transaction requires `READY_FOR_PICKUP`, evidence of a consumed QR, no existing payment, and updates payment plus order to `COMPLETED`.

### Notifications

- Notification rows use a unique event key to avoid duplicate rows for the same order/type/channel/recipient.
- In-app rows are persisted for active recipients. Email rows are persisted before dispatch through the Resend adapter; absent credentials disable delivery and record failure. Transient failures are retried up to three attempts with exponential backoff; failures are stored without exposing provider secrets.
- Current event calls emit customer notifications for order acceptance, rejection, ready-for-pickup, payment-confirmed, and order-completed. Email is requested for acceptance, rejection, ready, and payment-confirmed.
- The `NEW_ORDER` and `ORDER_CHANGED` notification types are defined but no event emission for them was found. No event currently notifies the shop about a newly placed order. SMS is not implemented.

## 8. Security and access control

- **Authentication:** passwords are bcrypt-hashed (cost 12). Login/registration set a signed `sgp_access` JWT cookie that is HttpOnly, SameSite Strict, Secure in production, and configured with a 15-minute cookie max age. JWT expiry defaults to 15 minutes. Authentication middleware re-reads the user and active status from PostgreSQL for protected requests; bearer tokens are also accepted.
- **Logout/session behavior:** logout clears the browser cookie. No server-side JWT revocation list is present; issued bearer tokens remain usable until expiry unless the user is no longer active.
- **Authorization:** API routes combine `requireAuthentication`, role checks, owner checks, and shop membership checks. Services additionally scope customer-owned lists/orders and shop-owned order/catalogue records.
- **Validation and error handling:** Zod validates API inputs. Central error handling returns safe errors and avoids exposing stack/database details in production.
- **Transport/configuration:** Helmet is enabled; CORS allows configured origins with credentials. Production config rejects missing `DATABASE_URL` and explicit `CORS_ORIGINS`. Request body parsing is capped at 1 MB.
- **Rate limiting:** authentication register/login routes and sensitive QR routes have per-IP limits; defaults are 20 requests per 15 minutes, configurable through `AUTH_RATE_LIMIT_MAX` and `SENSITIVE_RATE_LIMIT_MAX`.
- **Sensitive QR data:** only opaque tokens are encoded. Database stores a hash, not the raw token. Tokens are not logged by the QR service.
- **Price and state integrity:** backend recalculates order totals from current products at placement/modification; payment uses stored order total; client-supplied roles, statuses, prices, and payment amounts are not authoritative.
- **CSRF:** cookie uses SameSite Strict and credentialed CORS is origin-configured. No separate CSRF-token middleware was found in the inspected implementation.

## 9. Implemented, incomplete, and unverified status

### Implemented in code

- Customer registration/login, shop application/approval endpoints, catalogue, lists, monthly budget, order lifecycle, QR verification/replacement, cash payment/completion, staff management endpoints, customer notifications, and role-based frontend workflows listed above.
- Frontend browser camera QR scanning and manual Order ID fallback.
- API validation, resource ownership checks, shop-scoped operations, route limiting, and transaction logic for critical order/QR/payment operations.

### Incomplete or absent

- Shop registration and shop profile editing are API-only; no frontend UI.
- No general user administration, shop suspension UI/API, or broader admin console.
- No automatic order no-show expiry. `OrderStatus.EXPIRED` and `CustomerOrder.expiresAt` exist but no policy/worker was found.
- No change-request timeout. Requests are created with `expiresAt: null`; only explicit customer approval/decline is implemented.
- Customer cannot retrieve the original QR bearer token after leaving/reloading the page; eligible customer can generate a replacement.
- No SMS provider or SMS dispatch.
- Shop new-order notification and `ORDER_CHANGED` event dispatch are absent despite related enum/design documentation.
- Staff catalogue UI is read-only while backend allows staff to patch some product metadata and delete products.

### Verification limitations recorded by the project

- Backend unit tests use mocked Prisma; no isolated local PostgreSQL database was available for database-backed integration or concurrency verification. The configured hosted database was not used for write-based tests.
- Frontend Playwright critical-flow tests intercept/mock API responses; live frontend-to-backend authentication/business workflows remain unverified.
- Phase 11 tracker records backend 85/85 tests, frontend 11/11 unit tests, 24/24 desktop/mobile Playwright tests, and passing type-check/lint/build checks as the latest run. These are repository-reported results, not tests run while creating this document.
- The latest tracker records three high-severity backend dependency audit findings through Prisma `@prisma/config` → `effect`; a suggested major Prisma downgrade was not applied.
- Production origins, HTTPS cookie behavior, physical-device camera behavior, and diagram reconciliation remain unverified/deferred. Deployment is not authorized.

## 10. Documentation and diagram discrepancies

The following are differences between existing prose/diagrams and the inspected implementation, not inferred future behavior:

1. `architecture-context.md` lists `/users`, `/categories`, `/products`, `/qr`, and `/admin` as resource areas and lists suggested standalone backend modules. Actual routes differ: there is no `/users` API or user/admin module; category/product routes are in `catalogue`; QR endpoints are nested under order/shop routes; admin shop routes are implemented by `shops`.
2. `project-overview.md` describes administrator “platform-management capabilities”; the current admin UI/API only exposes pending shop listing and approve/reject operations.
3. `project-overview.md` says a new-order notification is sent to the shop. Current order placement does not emit a notification; `NEW_ORDER` is an enum only.
4. Unavailable-item prose can read as if removal is immediate. Current implementation creates a pending request and waits for customer approval; declining cancels the order and approval removes items/recalculates the total.
5. `progress-tracker.md` says QR revisit/replacement is implemented. Metadata and replacement are implemented, but the original raw token cannot be retrieved after refresh because only its hash is stored and the status endpoint returns no token.
6. The supplied ER/class diagrams do not reflect every current schema element, including monthly budgets and notification event-key behavior. Diagram PNGs are raster-only; approved prose is authoritative until editable source is available.

## 11. Source reference index

- Frontend routes: `frontend/src/app/`
- Frontend shell, redirects, shop selection, checkout: `frontend/src/components/`, `frontend/src/hooks/`, `frontend/src/lib/`
- Backend route registration: `backend/src/app.ts`
- Backend feature modules: `backend/src/modules/`
- Authentication and role/shop guards: `backend/src/modules/auth/`
- Data model and migrations: `backend/prisma/schema.prisma`, `backend/prisma/migrations/`
- Canonical product and architecture context: `project-overview.md`, `architecture-context.md`
- Project completion and verification record: `progress-tracker.md`
- Supplied diagrams: `docs/diagrams/`
