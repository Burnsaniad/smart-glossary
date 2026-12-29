import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ShopCataloguePage from "./page";

const mocks = vi.hoisted(() => ({
  apiRequest: vi.fn(),
  notifySuccess: vi.fn(),
  notifyError: vi.fn(),
}));

vi.mock("@/lib/api", () => ({ apiRequest: mocks.apiRequest }));
vi.mock("@/lib/toast", () => ({
  notify: { success: mocks.notifySuccess, error: mocks.notifyError },
}));
vi.mock("@/hooks/use-shop-context", () => ({
  useShopContext: () => ({
    user: { role: "SHOP_OWNER" },
    shops: [{ id: "shop-1", name: "Test Shop", status: "APPROVED" }],
    selectedShop: { id: "shop-1", name: "Test Shop", status: "APPROVED" },
    shopId: "shop-1",
    setShopId: vi.fn(),
    isLoading: false,
    isError: false,
    error: null,
    retry: vi.fn(),
  }),
}));
vi.mock("@/components/dashboard-shell", () => ({
  DashboardShell: ({ children }: { children: ReactNode }) => (
    <main>{children}</main>
  ),
}));
vi.mock("next/image", () => ({
  default: ({ alt, src }: { alt: string; src: string }) => (
    <div role="img" aria-label={alt} data-src={src} />
  ),
}));

function renderCatalogue() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <ShopCataloguePage />
    </QueryClientProvider>,
  );
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.apiRequest.mockImplementation(async (path: string) => {
    if (path === "/shops/shop-1/manage/categories") {
      return { categories: [{ id: "category-1", name: "Fruit" }] };
    }
    if (path === "/shops/shop-1/manage/products") return { products: [] };
    return {};
  });
});

describe("shop catalogue product images", () => {
  it("keeps product fields from stretching alongside the image picker", async () => {
    renderCatalogue();
    await screen.findByRole("button", { name: "Create product" });

    const productForm = screen
      .getByRole("button", { name: "Create product" })
      .closest("form");
    expect(productForm).toHaveClass("items-start");
  });

  it("previews and submits the selected image, then reports upload completion", async () => {
    let finishCreate: ((result: unknown) => void) | undefined;
    mocks.apiRequest.mockImplementation((path: string, init?: RequestInit) => {
      if (init?.method === "POST") {
        return new Promise((resolve) => {
          finishCreate = resolve;
        });
      }
      if (path === "/shops/shop-1/manage/categories") {
        return Promise.resolve({
          categories: [{ id: "category-1", name: "Fruit" }],
        });
      }
      if (path === "/shops/shop-1/manage/products") {
        return Promise.resolve({ products: [] });
      }
      return Promise.resolve({});
    });
    renderCatalogue();
    const file = new File(["png"], "apples.png", { type: "image/png" });
    fireEvent.change(await screen.findByLabelText("Product image (optional)"), {
      target: { files: [file] },
    });
    expect(
      await screen.findByRole("img", { name: "Preview of apples.png" }),
    ).toHaveAttribute("data-src", expect.stringContaining("data:image/png;base64,"));
    const productForm = screen
      .getByRole("button", { name: "Create product" })
      .closest("form");
    if (!productForm) throw new Error("Product form was not rendered.");
    fireEvent.change(within(productForm).getByRole("combobox"), {
      target: { value: "category-1" },
    });
    fireEvent.change(
      within(productForm).getByRole("textbox", { name: "Name" }),
      {
        target: { value: "Apples" },
      },
    );
    fireEvent.change(
      within(productForm).getByRole("textbox", { name: "Description" }),
      {
        target: { value: "Fresh apples" },
      },
    );
    fireEvent.change(
      within(productForm).getByRole("spinbutton", { name: "Price (৳)" }),
      {
        target: { value: "3.50" },
      },
    );
    fireEvent.change(
      within(productForm).getByRole("spinbutton", {
        name: /Available quantity/,
      }),
      { target: { value: "8" } },
    );
    fireEvent.change(
      within(productForm).getByRole("textbox", { name: "Unit" }),
      {
        target: { value: "kg" },
      },
    );
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Create product" }),
      ).toBeEnabled(),
    );
    fireEvent.submit(productForm);

    await waitFor(() =>
      expect(mocks.apiRequest).toHaveBeenCalledWith(
        "/shops/shop-1/products",
        expect.objectContaining({ method: "POST", body: expect.any(FormData) }),
      ),
    );
    const submission = mocks.apiRequest.mock.calls.find(
      ([path, init]) =>
        path === "/shops/shop-1/products" && init?.method === "POST",
    );
    expect(submission?.[1]?.body).toBeInstanceOf(FormData);
    if (submission?.[1]?.body instanceof FormData) {
      expect(submission[1].body.get("image")).toBe(file);
      expect(submission[1].body.get("stockQuantity")).toBe("8");
      expect(submission[1].body.get("isAvailable")).toBe("true");
    }
    const uploadingButton = screen.getByRole("button", {
      name: "Uploading product...",
    });
    expect(uploadingButton).toBeDisabled();
    fireEvent.click(uploadingButton);
    expect(
      mocks.apiRequest.mock.calls.filter(
        ([path, init]) =>
          path === "/shops/shop-1/products" && init?.method === "POST",
      ),
    ).toHaveLength(1);

    finishCreate?.({});
    await waitFor(() =>
      expect(mocks.notifySuccess).toHaveBeenCalledWith(
        "Product and image uploaded successfully.",
      ),
    );
  });

  it("reports product upload failures", async () => {
    mocks.apiRequest.mockImplementation(
      async (path: string, init?: RequestInit) => {
        if (path === "/shops/shop-1/manage/categories") {
          return { categories: [{ id: "category-1", name: "Fruit" }] };
        }
        if (path === "/shops/shop-1/manage/products") return { products: [] };
        if (init?.method === "POST")
          throw new Error("Cloudinary is not configured");
        return {};
      },
    );

    renderCatalogue();
    const image = new File(["png"], "apples.png", { type: "image/png" });
    fireEvent.change(await screen.findByLabelText("Product image (optional)"), {
      target: { files: [image] },
    });
    const productForm = screen
      .getByRole("button", { name: "Create product" })
      .closest("form");
    if (!productForm) throw new Error("Product form was not rendered.");
    fireEvent.change(within(productForm).getByRole("combobox"), {
      target: { value: "category-1" },
    });
    fireEvent.change(
      within(productForm).getByRole("textbox", { name: "Name" }),
      {
        target: { value: "Apples" },
      },
    );
    fireEvent.change(
      within(productForm).getByRole("spinbutton", { name: "Price (৳)" }),
      {
        target: { value: "3.50" },
      },
    );
    fireEvent.change(
      within(productForm).getByRole("spinbutton", {
        name: /Available quantity/,
      }),
      { target: { value: "8" } },
    );
    fireEvent.change(
      within(productForm).getByRole("textbox", { name: "Unit" }),
      {
        target: { value: "kg" },
      },
    );
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Create product" }),
      ).toBeEnabled(),
    );
    fireEvent.submit(productForm);

    await waitFor(() =>
      expect(mocks.apiRequest).toHaveBeenCalledWith(
        "/shops/shop-1/products",
        expect.objectContaining({ method: "POST" }),
      ),
    );
    await waitFor(() =>
      expect(mocks.notifyError).toHaveBeenCalledWith(
        expect.any(Error),
        "Could not save the product or upload its image.",
      ),
    );
  });

  it("filters the product list and edits all supported product fields", async () => {
    mocks.apiRequest.mockImplementation(async (path: string, init?: RequestInit) => {
      if (path === "/shops/shop-1/manage/categories") {
        return {
          categories: [
            { id: "category-1", name: "Fruit" },
            { id: "category-2", name: "Vegetables" },
          ],
        };
      }
      if (path === "/shops/shop-1/manage/products") {
        return {
          products: [
            {
              id: "product-1",
              name: "Apple",
              description: "Red apple",
              price: "2.50",
              unit: "kg",
              isAvailable: true,
              stockQuantity: 5,
              categoryId: "category-1",
              shopId: "shop-1",
              category: { id: "category-1", name: "Fruit" },
            },
            {
              id: "product-2",
              name: "Carrot",
              price: "1.25",
              unit: "kg",
              isAvailable: true,
              stockQuantity: 9,
              categoryId: "category-2",
              shopId: "shop-1",
              category: { id: "category-2", name: "Vegetables" },
            },
          ],
        };
      }
      if (init?.method === "PATCH") return {};
      return {};
    });

    renderCatalogue();
    await screen.findByDisplayValue("Apple");
    expect(screen.getByDisplayValue("Red apple")).toBeInTheDocument();
    expect(screen.getAllByDisplayValue("kg")).toHaveLength(2);

    fireEvent.change(screen.getByRole("searchbox", { name: "Search products" }), {
      target: { value: "carrot" },
    });
    expect(screen.getByDisplayValue("Carrot")).toBeInTheDocument();
    expect(screen.queryByDisplayValue("Apple")).not.toBeInTheDocument();

    fireEvent.change(screen.getByRole("searchbox", { name: "Search products" }), {
      target: { value: "" },
    });
    fireEvent.change(screen.getByLabelText("Filter products by category"), {
      target: { value: "category-1" },
    });
    expect(screen.getByDisplayValue("Apple")).toBeInTheDocument();
    expect(screen.queryByDisplayValue("Carrot")).not.toBeInTheDocument();

    const productForm = screen.getByDisplayValue("Apple").closest("form");
    if (!productForm) throw new Error("Product form was not rendered.");
    fireEvent.change(within(productForm).getByLabelText("Description"), {
      target: { value: "Crisp apple" },
    });
    fireEvent.change(within(productForm).getByLabelText("Unit"), {
      target: { value: "piece" },
    });
    fireEvent.click(within(productForm).getByRole("button", { name: "Save changes" }));
    await waitFor(() => {
      const update = mocks.apiRequest.mock.calls.find(
        ([path, init]) =>
          path === "/shops/shop-1/products/product-1" && init?.method === "PATCH",
      );
      expect(update?.[1]?.body).toBeInstanceOf(FormData);
    });
    const update = mocks.apiRequest.mock.calls.find(
      ([path, init]) =>
        path === "/shops/shop-1/products/product-1" && init?.method === "PATCH",
    );
    if (update?.[1]?.body instanceof FormData) {
      expect(update[1].body.get("description")).toBe("Crisp apple");
      expect(update[1].body.get("unit")).toBe("piece");
      expect(update[1].body.get("categoryId")).toBe("category-1");
    }
  });

  it("only deletes a product after confirmation", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    mocks.apiRequest.mockImplementation(async (path: string) => {
      if (path === "/shops/shop-1/manage/categories") {
        return { categories: [{ id: "category-1", name: "Fruit" }] };
      }
      if (path === "/shops/shop-1/manage/products") {
        return {
          products: [
            {
              id: "product-1",
              name: "Apple",
              price: "2.50",
              unit: "kg",
              isAvailable: true,
              stockQuantity: 5,
              categoryId: "category-1",
              shopId: "shop-1",
              category: { id: "category-1", name: "Fruit" },
            },
          ],
        };
      }
      return {};
    });
    renderCatalogue();
    await screen.findByDisplayValue("Apple");

    const productForm = screen.getByDisplayValue("Apple").closest("form");
    if (!productForm) throw new Error("Product form was not rendered.");
    fireEvent.click(within(productForm).getByRole("button", { name: "Delete" }));
    expect(confirm).toHaveBeenCalledWith(
      'Delete "Apple"? This cannot be undone.',
    );
    expect(mocks.apiRequest).not.toHaveBeenCalledWith(
      "/shops/shop-1/products/product-1",
      expect.objectContaining({ method: "DELETE" }),
    );

    confirm.mockReturnValue(true);
    fireEvent.click(within(productForm).getByRole("button", { name: "Delete" }));
    await waitFor(() =>
      expect(mocks.apiRequest).toHaveBeenCalledWith(
        "/shops/shop-1/products/product-1",
        expect.objectContaining({ method: "DELETE" }),
      ),
    );
  });
});
