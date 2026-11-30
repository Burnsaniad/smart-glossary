import { expect, test, type Page, type Route } from "@playwright/test";

type MockResponse = Record<string, unknown> | ((route: Route) => Promise<void>);
type MockRole = "CUSTOMER" | "SHOP_OWNER" | "SHOP_STAFF" | "ADMIN";

const shop = {
  id: "shop-1",
  name: "Fresh Market",
  address: "12 Main Road",
  status: "APPROVED",
  ownerId: "owner-1",
};
const product = {
  id: "product-1",
  name: "Apples",
  description: "Fresh apples",
  price: "2.50",
  unit: "each",
  isAvailable: true,
  categoryId: "category-1",
  shopId: "shop-1",
  category: { id: "category-1", name: "Fruit" },
};
const order = {
  id: "order-1",
  customerId: "customer-1",
  shopId: "shop-1",
  status: "PENDING",
  subtotal: "5.00",
  total: "5.00",
  items: [
    {
      id: "item-1",
      productId: "product-1",
      productNameSnapshot: "Apples",
      unitPriceSnapshot: "2.50",
      quantity: 2,
      lineTotal: "5.00",
    },
  ],
  shop: { id: shop.id, name: shop.name },
  changeRequests: [],
};

async function installApiMocks(
  page: Page,
  role: MockRole | (() => MockRole),
  handlers: Record<string, MockResponse>,
) {
  await page.route("**/api/v1/**", async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname.replace("/api/v1", "");
    const key = `${route.request().method()} ${path}`;
    if (path === "/auth/me" && route.request().method() === "GET") {
      const currentRole = typeof role === "function" ? role() : role;
      await route.fulfill({
        json: {
          success: true,
          data: {
            user: {
              id: `${currentRole.toLowerCase()}-1`,
              name: "Test User",
              email: "test@example.com",
              role: currentRole,
              status: "ACTIVE",
            },
          },
        },
      });
      return;
    }
    if (handlers[key]) {
      const handler = handlers[key];
      if (typeof handler === "function") await handler(route);
      else await route.fulfill({ json: { success: true, data: handler } });
      return;
    }
    await route.fulfill({
      status: 404,
      json: {
        success: false,
        error: { code: "NOT_FOUND", message: `No test API handler for ${key}` },
      },
    });
  });
}

test("landing page exposes authentication entry points", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /Plan groceries/i }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Sign in" })).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Create account" }),
  ).toBeVisible();
});

test("login page renders accessible credentials form", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await expect(page.getByLabel("Email")).toBeVisible();
  await expect(page.getByLabel("Password")).toBeVisible();
  await expect(page.getByLabel("Email")).toHaveCSS(
    "border-color",
    "rgb(0, 0, 0)",
  );
  await expect(page.getByLabel("Email")).toHaveCSS("border-width", "2px");
  await expect(page.getByLabel("Password")).toHaveCSS(
    "border-color",
    "rgb(0, 0, 0)",
  );
  await expect(page.getByLabel("Password")).toHaveCSS("border-width", "2px");
  await expect(page.getByLabel("Email")).toHaveCSS("display", "block");
  await expect(
    page.getByLabel("Email").evaluate((input) => {
      const label = input.parentElement;
      return label
        ? Math.abs(
            input.getBoundingClientRect().width -
              label.getBoundingClientRect().width,
          ) < 1
        : false;
    }),
  ).resolves.toBe(true);
  await expect(page.getByLabel("Password")).toHaveCSS("display", "block");
  await expect(
    page.getByLabel("Password").evaluate((input) => {
      const label = input.parentElement;
      return label
        ? Math.abs(
            input.getBoundingClientRect().width -
              label.getBoundingClientRect().width,
          ) < 1
        : false;
    }),
  ).resolves.toBe(true);
  await expect(page.locator("main > section")).toHaveCSS("padding", "0px");
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
});

test("registration page renders accessible customer account form", async ({
  page,
}) => {
  await page.goto("/register");
  await expect(
    page.getByRole("heading", { name: "Create customer account" }),
  ).toBeVisible();
  await expect(page.getByLabel("Name")).toBeVisible();
  await expect(page.getByLabel("Email")).toBeVisible();
  await expect(page.getByLabel(/Phone/)).toBeVisible();
  await expect(page.getByLabel("Name")).toHaveCSS(
    "border-color",
    "rgb(0, 0, 0)",
  );
  await expect(page.getByLabel("Name")).toHaveCSS("border-width", "2px");
  await expect(page.getByLabel("Email")).toHaveCSS(
    "border-color",
    "rgb(0, 0, 0)",
  );
  await expect(page.getByLabel("Email")).toHaveCSS("border-width", "2px");
  await expect(page.getByLabel("Password")).toHaveCSS(
    "border-color",
    "rgb(0, 0, 0)",
  );
  await expect(page.getByLabel("Password")).toHaveCSS("border-width", "2px");
  await expect(page.getByLabel("Name")).toHaveCSS("display", "block");
  await expect(
    page.getByLabel("Name").evaluate((input) => {
      const label = input.parentElement;
      return label
        ? Math.abs(
            input.getBoundingClientRect().width -
              label.getBoundingClientRect().width,
          ) < 1
        : false;
    }),
  ).resolves.toBe(true);
  await expect(page.getByLabel("Email")).toHaveCSS("display", "block");
  await expect(
    page.getByLabel("Email").evaluate((input) => {
      const label = input.parentElement;
      return label
        ? Math.abs(
            input.getBoundingClientRect().width -
              label.getBoundingClientRect().width,
          ) < 1
        : false;
    }),
  ).resolves.toBe(true);
  await expect(page.getByLabel("Password")).toHaveCSS("display", "block");
  await expect(
    page.getByLabel("Password").evaluate((input) => {
      const label = input.parentElement;
      return label
        ? Math.abs(
            input.getBoundingClientRect().width -
              label.getBoundingClientRect().width,
          ) < 1
        : false;
    }),
  ).resolves.toBe(true);
  await expect(page.locator("main > section")).toHaveCSS("padding", "0px");
  await expect(page.getByLabel("Password")).toHaveAttribute(
    "aria-describedby",
    "password-hint",
  );
  await expect(
    page.getByRole("button", { name: "Create account" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Sign in" })).toHaveAttribute(
    "href",
    "/login",
  );
});

test("authenticated customers are redirected to their own role dashboard", async ({
  page,
}) => {
  await installApiMocks(page, "CUSTOMER", {});
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/customer$/);
  await expect(
    page.getByRole("heading", { name: "Approved shops" }),
  ).toBeVisible();
});

test("customer can register a shop and reach the owner dashboard after role refresh", async ({
  page,
}) => {
  let role: MockRole = "CUSTOMER";
  await installApiMocks(page, () => role, {
    "GET /shops": { shops: [] },
    "POST /shops": async (route) => {
      role = "SHOP_OWNER";
      await route.fulfill({
        json: {
          success: true,
          data: {
            shop: {
              id: "new-shop",
              name: "Green Basket",
              address: "14 Market Road",
              status: "PENDING",
              ownerId: "shop_owner-1",
            },
          },
        },
      });
    },
    "GET /shops/mine": { shops: [{ ...shop, status: "PENDING" }] },
  });
  await page.goto("/customer");
  await page.getByRole("link", { name: "Register Your Shop" }).click();
  await page.getByLabel("Shop name").fill("Green Basket");
  await page.getByLabel("Address").fill("14 Market Road");
  await page.getByRole("button", { name: "Submit for approval" }).click();

  await expect(page.getByRole("status")).toContainText(
    "submitted for admin approval",
  );
  await expect(page).toHaveURL(/\/shop$/);
  await expect(
    page.getByRole("heading", { name: "Shop dashboard" }),
  ).toBeVisible();
});

test("customer catalogue shows the approved shop's public details", async ({
  page,
}) => {
  await installApiMocks(page, "CUSTOMER", {
    "GET /shops/shop-1": { shop },
    "GET /shops/shop-1/categories": {
      categories: [
        { id: "category-1", name: "Fruit" },
        { id: "category-2", name: "Bakery" },
      ],
    },
    "GET /shops/shop-1/products": { products: [product] },
  });
  await page.goto("/customer/shops/shop-1");

  await expect(page.getByRole("heading", { name: "Fresh Market" })).toBeVisible();
  await expect(page.getByText("12 Main Road")).toBeVisible();
  await expect(page.getByText("৳2.50 / each")).toBeVisible();
  await page.getByLabel("Filter by category").selectOption("category-2");
  await expect(page.getByText("No available products in this category.")).toBeVisible();
  await page.getByLabel("Filter by category").selectOption("");
  await expect(page.getByText("Apples", { exact: true })).toBeVisible();
});

test("shop owner updates their profile through the owner-only shop context", async ({
  page,
}) => {
  let updatedBody: Record<string, unknown> | undefined;
  await installApiMocks(page, "SHOP_OWNER", {
    "GET /shops/mine": { shops: [shop] },
    "PATCH /shops/shop-1": async (route) => {
      updatedBody = route.request().postDataJSON() as Record<string, unknown>;
      await route.fulfill({
        json: {
          success: true,
          data: {
            shop: {
              ...shop,
              ...updatedBody,
            },
          },
        },
      });
    },
  });
  await page.goto("/shop/profile");
  await page.getByLabel("Shop name").fill("Fresh Green Market");
  await page.getByLabel("Address").fill("19 New Market Road");
  await page.getByLabel(/Phone/).fill("+880 1700-000001");
  await page.getByRole("button", { name: "Save shop profile" }).click();

  await expect(page.getByRole("status")).toHaveText("Shop profile updated.");
  expect(updatedBody).toEqual({
    name: "Fresh Green Market",
    address: "19 New Market Road",
    phone: "+880 1700-000001",
  });
});

test("customer can view and update a selected monthly budget", async ({ page }) => {
  const month = "2026-11";
  let savedBudget: Record<string, unknown> | undefined;
  await installApiMocks(page, "CUSTOMER", {
    "GET /budgets/current": { month: "2026-12", budget: { amount: "3000.00" } },
    [`GET /budgets/${month}`]: { month, budget: { amount: "4000.00" } },
    "PUT /budgets": async (route) => {
      savedBudget = route.request().postDataJSON() as Record<string, unknown>;
      await route.fulfill({
        json: {
          success: true,
          data: { budget: { amount: String(savedBudget.amount) } },
        },
      });
    },
  });
  await page.goto("/customer/budget");
  await expect(page.getByLabel("Budget month")).toHaveValue("2026-12");
  await expect(page.getByLabel("Monthly amount (৳)")).toHaveValue("3000.00");
  await page.getByLabel("Budget month").fill(month);
  await expect(page.getByLabel("Monthly amount (৳)")).toHaveValue("4000.00");
  await page.getByLabel("Monthly amount (৳)").fill("4250.50");
  await page.getByRole("button", { name: "Save budget" }).click();

  await expect(page.getByRole("status")).toHaveText(`Budget saved for ${month}.`);
  expect(savedBudget).toEqual({ month, amount: "4250.50" });
});

test("shop owner or staff can replace the pickup QR for a ready shop order", async ({
  page,
}) => {
  let replacementRequested = false;
  await installApiMocks(page, "SHOP_STAFF", {
    "GET /shops/mine": { shops: [shop] },
    "GET /shops/shop-1/orders": {
      orders: [{ ...order, status: "READY_FOR_PICKUP" }],
    },
    "POST /shops/shop-1/orders/order-1/qr/replace": async (route) => {
      replacementRequested = true;
      await route.fulfill({
        json: {
          success: true,
          data: {
            qrPickup: {
              id: "qr-replacement",
              issuedAt: "2026-12-01T00:00:00.000Z",
              expiresAt: "2026-12-01T01:00:00.000Z",
              replacedPrevious: true,
            },
            token: "opaque-token",
            qrCodeDataUrl:
              "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lE8AAAAASUVORK5CYII=",
          },
        },
      });
    },
  });
  await page.goto("/shop/orders");
  await page.getByRole("button", { name: "Replace pickup QR" }).click();

  await expect(page.getByRole("img", { name: "Replacement customer pickup QR code" })).toBeVisible();
  await expect(page.getByText("Previous QR revoked. Give this replacement to the customer.")).toBeVisible();
  expect(replacementRequested).toBe(true);
});

test("customer can rename and delete an owned grocery list", async ({ page }) => {
  let isRemoved = false;
  let listName = "Weekend groceries";
  const list = {
    id: "list-1",
    get name() {
      return listName;
    },
    shopId: "shop-1",
    shop,
    items: [],
    estimatedTotal: "0.00",
  };
  await installApiMocks(page, "CUSTOMER", {
    "GET /shops": { shops: [shop] },
    "GET /grocery-lists": async (route) => {
      await route.fulfill({
        json: {
          success: true,
          data: { lists: isRemoved ? [] : [list] },
        },
      });
    },
    "PATCH /grocery-lists/list-1": async (route) => {
      listName = String((route.request().postDataJSON() as { name: string }).name);
      await route.fulfill({
        json: {
          success: true,
          data: { list: { ...list, name: listName } },
        },
      });
    },
    "DELETE /grocery-lists/list-1": async (route) => {
      isRemoved = true;
      await route.fulfill({
        json: { success: true, data: { removed: true } },
      });
    },
  });
  await page.goto("/customer/lists");
  await page.getByRole("button", { name: "Rename" }).click();
  await page.getByLabel("List name").last().fill("Weekly groceries");
  await page.getByRole("button", { name: "Save name" }).click();
  await expect(page.getByRole("heading", { name: "Weekly groceries" })).toBeVisible();

  page.on("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Delete list" }).click();
  await expect(page.getByText("No grocery lists yet.")).toBeVisible();
});

test("customer cart uses catalogue quantities, server pricing and explicit over-budget confirmation", async ({
  page,
}) => {
  let placedBody: Record<string, unknown> | undefined;
  await installApiMocks(page, "CUSTOMER", {
    "GET /shops/shop-1": { shop },
    "GET /shops/shop-1/categories": { categories: [{ id: "category-1", name: "Fruit" }] },
    "GET /shops/shop-1/products": { products: [product] },
    "POST /orders/preflight": {
      total: "5.00",
      budget: {
        budgetConfigured: true,
        budgetAmount: "4.00",
        spentAmount: "0.00",
        remainingAfterEstimate: "-1.00",
        isOverBudget: true,
        requiresConfirmation: true,
      },
    },
    "POST /orders": async (route) => {
      placedBody = route.request().postDataJSON() as Record<string, unknown>;
      await route.fulfill({
        json: {
          success: true,
          data: { order: { id: "order-1", total: "5.00" } },
        },
      });
    },
  });
  await page.goto("/customer/shops/shop-1");
  await page.getByLabel("Quantity").fill("2");
  await page.getByRole("button", { name: "Add to cart" }).click();
  await page
    .getByRole("button", { name: "Review server-priced total" })
    .click();
  await expect(
    page.getByText("This order is over your monthly budget."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Confirm over-budget order" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Order placed for ৳5.00",
  );
  expect(placedBody).toMatchObject({
    shopId: "shop-1",
    items: [{ productId: "product-1", quantity: 2 }],
    confirmOverBudget: true,
  });
});

test("list checkout carries the customer's clear-list choice", async ({
  page,
}) => {
  let placedBody: Record<string, unknown> | undefined;
  await installApiMocks(page, "CUSTOMER", {
    "GET /grocery-lists/list-1": {
      list: {
        id: "list-1",
        name: "Weekly",
        shopId: "shop-1",
        shop,
        estimatedTotal: "5.00",
        items: [
          {
            id: "list-item-1",
            productId: "product-1",
            quantity: 2,
            product: { name: "Apples", price: "2.50" },
          },
        ],
      },
    },
    "GET /shops/shop-1/products": { products: [product] },
    "POST /orders/preflight": {
      total: "5.00",
      budget: {
        budgetConfigured: false,
        budgetAmount: null,
        spentAmount: "0.00",
        remainingAfterEstimate: "0.00",
        isOverBudget: false,
        requiresConfirmation: false,
      },
    },
    "POST /orders": async (route) => {
      placedBody = route.request().postDataJSON() as Record<string, unknown>;
      await route.fulfill({
        json: {
          success: true,
          data: { order: { id: "order-2", total: "5.00" } },
        },
      });
    },
  });
  await page.goto("/customer/lists/list-1");
  await page.getByLabel("Clear list after successful order").check();
  await page
    .getByRole("button", { name: "Review server-priced total" })
    .click();
  await page.getByRole("button", { name: "Place order" }).click();
  await expect(page.getByRole("status")).toContainText("Order placed");
  expect(placedBody).toMatchObject({
    sourceGroceryListId: "list-1",
    sourceListChoice: "CLEAR",
  });
});

test("customer resolves an unavailable-item request from their own order", async ({
  page,
}) => {
  let resolutionPath = "";
  let resolutionStatus = "PENDING";
  const preparingOrder = {
    ...order,
    status: "PREPARING",
    changeRequests: [
      {
        id: "change-1",
        status: resolutionStatus,
        reason: "Out of stock",
        createdAt: new Date().toISOString(),
        items: [
          {
            id: "change-item-1",
            action: "REMOVE",
            currentQuantity: 2,
            proposedQuantity: 0,
          },
        ],
      },
    ],
  };
  await installApiMocks(page, "CUSTOMER", {
    "GET /orders/order-1": async (route) => {
      await route.fulfill({
        json: {
          success: true,
          data: {
            order: {
              ...preparingOrder,
              changeRequests: [
                {
                  ...preparingOrder.changeRequests[0],
                  status: resolutionStatus,
                },
              ],
            },
          },
        },
      });
    },
    "GET /orders/order-1/qr": { qrPickup: null, canReplace: false },
    "PATCH /orders/changes/change-1/approve": async (route) => {
      resolutionPath = new URL(route.request().url()).pathname;
      resolutionStatus = "APPROVED";
      await route.fulfill({
        json: {
          success: true,
          data: {
            order: {
              ...preparingOrder,
              changeRequests: [
                {
                  ...preparingOrder.changeRequests[0],
                  status: resolutionStatus,
                },
              ],
            },
          },
        },
      });
    },
  });
  await page.goto("/customer/orders/order-1");
  await page.getByRole("button", { name: "Approve changes" }).click();
  await expect(page.getByText("Shop change request · approved")).toBeVisible();
  expect(resolutionPath).toContain("/orders/changes/change-1/approve");
});

test("customer can modify and cancel an order before preparation", async ({
  page,
}) => {
  let modifiedItems: unknown;
  let cancelled = false;
  await installApiMocks(page, "CUSTOMER", {
    "GET /orders/order-1": { order },
    "GET /shops/shop-1/products": { products: [product] },
    "PATCH /orders/order-1/items": async (route) => {
      modifiedItems = (route.request().postDataJSON() as { items: unknown })
        .items;
      await route.fulfill({
        json: { success: true, data: { order: { ...order, total: "7.50" } } },
      });
    },
    "DELETE /orders/order-1": async (route) => {
      cancelled = true;
      await route.fulfill({
        json: {
          success: true,
          data: { order: { ...order, status: "CANCELLED" } },
        },
      });
    },
  });
  await page.goto("/customer/orders/order-1");
  await page.getByLabel("Quantity").fill("3");
  await page.getByRole("button", { name: "Save order changes" }).click();
  await expect(page.getByText("Order status")).toBeVisible();
  await page.getByRole("button", { name: "Cancel order" }).click();
  expect(modifiedItems).toEqual([{ productId: "product-1", quantity: 3 }]);
  expect(cancelled).toBe(true);
});

test("customer can explicitly replace a ready order QR after revisiting", async ({
  page,
}) => {
  await installApiMocks(page, "CUSTOMER", {
    "GET /orders/order-1": { order: { ...order, status: "READY_FOR_PICKUP" } },
    "GET /orders/order-1/qr": {
      qrPickup: {
        id: "qr-old",
        issuedAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 3600000).toISOString(),
        consumedAt: null,
        revokedAt: null,
        isActive: true,
      },
      canReplace: true,
    },
    "POST /orders/order-1/qr/replace": {
      qrPickup: {
        issuedAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 3600000).toISOString(),
        replacedPrevious: true,
      },
      token: "opaque-fresh-token",
      qrCodeDataUrl: "data:image/png;base64,ZmFrZQ==",
    },
  });
  await page.goto("/customer/orders/order-1");
  await page.getByRole("button", { name: "Generate replacement QR" }).click();
  await expect(page.getByAltText("Your secure pickup QR code")).toBeVisible();
  await expect(page.getByText(/Valid until/)).toBeVisible();
});

test("shop owner manages categories and adds a product from the category catalogue", async ({
  page,
}) => {
  let categories: { id: string; name: string }[] = [];
  let createdProduct: Record<string, unknown> | undefined;
  await installApiMocks(page, "SHOP_OWNER", {
    "GET /shops/mine": { shops: [shop] },
    "GET /shops/shop-1/manage/categories": async (route) => {
      await route.fulfill({ json: { success: true, data: { categories } } });
    },
    "GET /shops/shop-1/manage/products": { products: [] },
    "POST /shops/shop-1/categories": async (route) => {
      const body = route.request().postDataJSON() as { name: string };
      categories = [{ id: "category-1", name: body.name }];
      await route.fulfill({
        json: { success: true, data: { category: categories[0] } },
      });
    },
    "POST /shops/shop-1/products": async (route) => {
      createdProduct = route.request().postDataJSON() as Record<
        string,
        unknown
      >;
      await route.fulfill({
        json: {
          success: true,
          data: { product: { ...product, name: createdProduct.name } },
        },
      });
    },
  });
  await page.goto("/shop/catalogue");
  await page.getByLabel("Name").first().fill("Fruit");
  await page.getByRole("button", { name: "Add category" }).click();
  await page
    .getByRole("textbox", { name: "Name", exact: true })
    .nth(1)
    .fill("Apples");
  await page.getByLabel("Price").fill("2.50");
  await page.getByLabel("Unit").fill("each");
  await expect(
    page.getByRole("button", { name: "Create product" }),
  ).toBeEnabled();
  await page.getByRole("combobox").selectOption("category-1");
  await page.getByRole("button", { name: "Create product" }).click();
  await expect.poll(() => createdProduct).toBeDefined();
  expect(createdProduct).toMatchObject({
    categoryId: "category-1",
    name: "Apples",
    unit: "each",
  });
});

test("shop owner lists, assigns and removes staff through the authenticated shop context", async ({
  page,
}) => {
  let removed = false;
  await installApiMocks(page, "SHOP_OWNER", {
    "GET /shops/mine": { shops: [shop] },
    "GET /shops/shop-1/staff": {
      staff: [
        {
          id: "membership-1",
          joinedAt: new Date().toISOString(),
          user: {
            id: "staff-1",
            name: "Sam Staff",
            email: "sam@example.com",
            status: "ACTIVE",
          },
        },
      ],
    },
    "POST /shops/shop-1/staff": {
      membership: { id: "membership-2", userId: "staff-2" },
    },
    "DELETE /shops/shop-1/staff/staff-1": async (route) => {
      removed = true;
      await route.fulfill({ json: { success: true, data: { removed: true } } });
    },
  });
  await page.goto("/shop/staff");
  await expect(page.getByText("sam@example.com")).toBeVisible();
  await page.getByLabel("Existing account email").fill("new@example.com");
  await page.getByRole("button", { name: "Assign staff" }).click();
  await page.getByRole("button", { name: "Remove staff access" }).click();
  expect(removed).toBe(true);
});

test("shop staff can request unavailable-item removal and wait for customer response", async ({
  page,
}) => {
  let requestedItems: string[] = [];
  let changeRequestCreated = false;
  await installApiMocks(page, "SHOP_STAFF", {
    "GET /shops/mine": { shops: [shop] },
    "GET /shops/shop-1/orders": async (route) => {
      const changeRequests = changeRequestCreated
        ? [
            {
              id: "change-1",
              status: "PENDING",
              reason: "Out of stock",
              createdAt: new Date().toISOString(),
              items: [],
            },
          ]
        : [];
      await route.fulfill({
        json: {
          success: true,
          data: { orders: [{ ...order, status: "PREPARING", changeRequests }] },
        },
      });
    },
    "POST /shops/shop-1/orders/order-1/change-requests": async (route) => {
      requestedItems = (
        route.request().postDataJSON() as { orderItemIds: string[] }
      ).orderItemIds;
      changeRequestCreated = true;
      await route.fulfill({
        json: {
          success: true,
          data: { change: { id: "change-1", status: "PENDING" } },
        },
      });
    },
  });
  await page.goto("/shop/orders");
  await page.getByRole("checkbox", { name: "Unavailable" }).check();
  await page
    .getByLabel("Reason for unavailable items (optional)")
    .fill("Out of stock");
  await page
    .getByRole("button", { name: "Request removal of unavailable items" })
    .click();
  await expect(
    page.getByText(
      "Wait for the customer to approve or decline the requested item removals.",
    ),
  ).toBeVisible();
  expect(requestedItems).toEqual(["item-1"]);
});

test("shop staff verifies manual order ID before confirming cash payment", async ({
  page,
}) => {
  let paymentRequested = false;
  await installApiMocks(page, "SHOP_STAFF", {
    "GET /shops/mine": { shops: [shop] },
    "POST /shops/shop-1/qr/verify": {
      verified: true,
      orderId: "order-1",
      paymentConfirmed: false,
    },
    "POST /shops/shop-1/orders/order-1/payment/confirm": async (route) => {
      paymentRequested = true;
      await route.fulfill({
        json: { success: true, data: { payment: { status: "CONFIRMED" } } },
      });
    },
  });
  await page.goto("/shop/pickup");
  await page.getByLabel("Order ID").fill("order-1");
  await page.getByRole("button", { name: "Verify Order" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Cash payment must still be confirmed separately",
  );
  expect(paymentRequested).toBe(false);
  await page.getByRole("button", { name: "Confirm cash payment" }).click();
  await expect(page.getByRole("status")).toContainText("Order completed");
  expect(paymentRequested).toBe(true);
});
