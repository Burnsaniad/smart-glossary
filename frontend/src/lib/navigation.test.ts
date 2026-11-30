import { describe, expect, it } from "vitest";
import { dashboardForRole } from "./navigation";

describe("dashboardForRole", () => {
  it("redirects customers to customer dashboard", () => {
    expect(dashboardForRole("CUSTOMER")).toBe("/customer");
  });
  it("redirects shop owners and staff to shop dashboard", () => {
    expect(dashboardForRole("SHOP_OWNER")).toBe("/shop");
    expect(dashboardForRole("SHOP_STAFF")).toBe("/shop");
  });
  it("redirects admins to admin dashboard", () => {
    expect(dashboardForRole("ADMIN")).toBe("/admin");
  });
});
