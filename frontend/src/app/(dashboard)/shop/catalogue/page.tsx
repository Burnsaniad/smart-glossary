"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useShopContext } from "@/hooks/use-shop-context";
import { DashboardShell } from "@/components/dashboard-shell";
import { ShopContextPicker } from "@/components/shop-context-picker";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LoadingState, ErrorState } from "@/components/ui/status";
import { apiRequest } from "@/lib/api";
import type { Product } from "@/lib/types";

interface Category {
  id: string;
  name: string;
  description?: string | null;
}

export default function ShopCataloguePage() {
  const { user, shops, shopId, setShopId, isLoading: shopsLoading, isError: shopsError, error: shopsQueryError, retry } = useShopContext();
  const [categoryNames, setCategoryNames] = useState<Record<string, string>>({});
  const queryClient = useQueryClient();
  const queryKey = ["manageProducts", shopId];
  const products = useQuery({
    queryKey,
    enabled: Boolean(shopId),
    queryFn: () => apiRequest<{ products: Product[] }>(`/shops/${shopId}/manage/products`),
  });
  const categories = useQuery({
    queryKey: ["manageCategories", shopId],
    enabled: Boolean(shopId),
    queryFn: () => apiRequest<{ categories: Category[] }>(`/shops/${shopId}/manage/categories`),
  });
  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey }),
      queryClient.invalidateQueries({ queryKey: ["manageCategories", shopId] }),
    ]);
  };
  const addCategory = useMutation({
    mutationFn: (input: { name: string; description?: string }) =>
      apiRequest(`/shops/${shopId}/categories`, { method: "POST", body: JSON.stringify(input) }),
    onSuccess: refresh,
  });
  const editCategory = useMutation({
    mutationFn: ({ categoryId, name }: { categoryId: string; name: string }) =>
      apiRequest(`/shops/${shopId}/categories/${categoryId}`, { method: "PATCH", body: JSON.stringify({ name }) }),
    onSuccess: refresh,
  });
  const removeCategory = useMutation({
    mutationFn: (categoryId: string) => apiRequest(`/shops/${shopId}/categories/${categoryId}`, { method: "DELETE" }),
    onSuccess: refresh,
  });
  const addProduct = useMutation({
    mutationFn: (input: { categoryId: string; name: string; description?: string; price: string; unit: string }) =>
      apiRequest(`/shops/${shopId}/products`, { method: "POST", body: JSON.stringify(input) }),
    onSuccess: refresh,
  });
  const editProduct = useMutation({
    mutationFn: ({ product, name, price, isAvailable }: { product: Product; name: string; price?: string; isAvailable?: boolean }) =>
      apiRequest(`/shops/${shopId}/products/${product.id}`, {
        method: "PATCH",
        body: JSON.stringify({ name, ...(price !== undefined ? { price } : {}), ...(isAvailable !== undefined ? { isAvailable } : {}) }),
      }),
    onSuccess: refresh,
  });
  const removeProduct = useMutation({
    mutationFn: (productId: string) => apiRequest(`/shops/${shopId}/products/${productId}`, { method: "DELETE" }),
    onSuccess: refresh,
  });
  function submitProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    addProduct.mutate({
      categoryId: String(form.get("categoryId")),
      name: String(form.get("name")),
      description: String(form.get("description") || "") || undefined,
      price: String(form.get("price")),
      unit: String(form.get("unit")),
    });
    event.currentTarget.reset();
  }

  function submitCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    addCategory.mutate({
      name: String(form.get("name")),
      description: String(form.get("description") || "") || undefined,
    });
    event.currentTarget.reset();
  }

  const mutationError =
    addCategory.error ??
    editCategory.error ??
    removeCategory.error ??
    addProduct.error ??
    editProduct.error ??
    removeProduct.error;
  const isShopOwner = user?.role === "SHOP_OWNER";

  return (
    <DashboardShell role={["SHOP_OWNER", "SHOP_STAFF"]} title="Catalogue">
      <div className="space-y-5">
        <Card className="p-5 sm:p-7">
          <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-700">
                Shop workspace
              </p>
              <h2 className="mt-2 text-xl font-bold tracking-tight text-slate-950 sm:text-2xl">
                Manage your catalogue
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                Review the products available at your shop. Owners can manage
                categories, prices, and availability.
              </p>
            </div>
            <div className="w-full md:max-w-sm">
              <ShopContextPicker
                shops={shops}
                shopId={shopId}
                onChange={setShopId}
                isLoading={shopsLoading}
                error={
                  shopsError
                    ? shopsQueryError?.message ??
                      "Could not load shop access."
                    : undefined
                }
                onRetry={retry}
              />
            </div>
          </div>
        </Card>

        {(mutationError || products.isError || categories.isError) && (
          <div className="space-y-3">
            {mutationError && (
              <ErrorState message={mutationError.message} />
            )}
            {products.isError && (
              <ErrorState message={products.error.message} />
            )}
            {categories.isError && (
              <ErrorState message={categories.error.message} />
            )}
          </div>
        )}

        {isShopOwner && shopId && (
          <Card className="p-5 sm:p-7">
            <div className="mb-5">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-700">
                Organize products
              </p>
              <h2 className="mt-2 text-lg font-bold tracking-tight text-slate-950 sm:text-xl">
                Categories
              </h2>
              <p className="mt-1 text-sm leading-6 text-slate-600">
                Group catalogue products into categories for easier browsing.
              </p>
            </div>
            <form
              onSubmit={submitCategory}
              className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] md:items-end"
            >
              <label className="grid gap-2 text-sm font-semibold text-slate-700">
                <span>Name</span>
                <Input name="name" required />
              </label>
              <label className="grid gap-2 text-sm font-semibold text-slate-700">
                <span>Description</span>
                <Input name="description" />
              </label>
              <Button
                className="w-full md:w-auto"
                type="submit"
                disabled={addCategory.isPending}
              >
                {addCategory.isPending ? "Adding..." : "Add category"}
              </Button>
            </form>
            {categories.data?.categories.length === 0 && (
              <p className="mt-4 rounded-xl border border-dashed border-emerald-200 bg-white/70 p-4 text-sm text-slate-600">
                No categories yet. Add one above to get started.
              </p>
            )}
            {categories.data?.categories.length ? (
              <ul className="mt-5 grid gap-3 lg:grid-cols-2">
                {categories.data.categories.map((category) => (
                  <li
                    key={category.id}
                    className="rounded-2xl border border-slate-200/80 bg-white/75 p-4"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                      <label className="grid min-w-0 flex-1 gap-2 text-sm font-semibold text-slate-700">
                        <span>Category name</span>
                        <Input
                          value={
                            categoryNames[category.id] ?? category.name
                          }
                          onChange={(event) =>
                            setCategoryNames((current) => ({
                              ...current,
                              [category.id]: event.target.value,
                            }))
                          }
                        />
                      </label>
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          variant="secondary"
                          disabled={
                            editCategory.isPending ||
                            !(
                              categoryNames[category.id] ??
                              category.name
                            ).trim()
                          }
                          onClick={() =>
                            editCategory.mutate({
                              categoryId: category.id,
                              name: (
                                categoryNames[category.id] ??
                                category.name
                              ).trim(),
                            })
                          }
                        >
                          Save name
                        </Button>
                        <Button
                          type="button"
                          variant="danger"
                          disabled={removeCategory.isPending}
                          onClick={() =>
                            removeCategory.mutate(category.id)
                          }
                        >
                          Delete
                        </Button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            ) : null}
          </Card>
        )}

        {isShopOwner && shopId && (
          <Card className="p-5 sm:p-7">
            <div className="mb-5">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-700">
                Expand your catalogue
              </p>
              <h2 className="mt-2 text-lg font-bold tracking-tight text-slate-950 sm:text-xl">
                Add a product
              </h2>
              <p className="mt-1 text-sm leading-6 text-slate-600">
                Add a product to a category with its unit and shop-set price.
              </p>
            </div>
            <form
              onSubmit={submitProduct}
              className="grid gap-4 md:grid-cols-2 xl:grid-cols-3"
            >
              <label className="grid gap-2 text-sm font-semibold text-slate-700">
                <span>Category</span>
                <select
                  className="min-h-11 w-full rounded-xl border border-emerald-200 bg-white px-3 py-2 text-slate-950 shadow-sm focus:border-emerald-500 focus:outline-none focus:ring-4 focus:ring-emerald-100"
                  name="categoryId"
                  required
                >
                  <option value="">Choose category</option>
                  {categories.data?.categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="grid gap-2 text-sm font-semibold text-slate-700">
                <span>Name</span>
                <Input name="name" required />
              </label>
              <label className="grid gap-2 text-sm font-semibold text-slate-700">
                <span>Description</span>
                <Input name="description" />
              </label>
              <label className="grid gap-2 text-sm font-semibold text-slate-700">
                <span>Price (৳)</span>
                <Input
                  name="price"
                  type="number"
                  min="0"
                  step="0.01"
                  required
                />
              </label>
              <label className="grid gap-2 text-sm font-semibold text-slate-700">
                <span>Unit</span>
                <Input
                  name="unit"
                  placeholder="each, kg, litre..."
                  required
                />
              </label>
              <div className="flex items-end">
                <Button
                  className="w-full"
                  type="submit"
                  disabled={
                    addProduct.isPending ||
                    !categories.data?.categories.length
                  }
                >
                  {addProduct.isPending ? "Creating..." : "Create product"}
                </Button>
              </div>
            </form>
            {!categories.data?.categories.length &&
              !categories.isLoading &&
              !categories.isError && (
                <p className="mt-4 text-sm text-slate-500">
                  Add a category before creating products.
                </p>
              )}
          </Card>
        )}

        <section aria-labelledby="catalogue-products-heading">
          <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-700">
                Shop inventory
              </p>
              <h2
                id="catalogue-products-heading"
                className="mt-2 text-xl font-bold tracking-tight text-slate-950"
              >
                Products
              </h2>
            </div>
            {products.data && (
              <p className="text-sm text-slate-600">
                {products.data.products.length}{" "}
                {products.data.products.length === 1 ? "product" : "products"}
              </p>
            )}
          </div>
          {products.isLoading && <LoadingState label="Loading products..." />}
          {products.data?.products.length === 0 && (
            <Card className="border-dashed bg-white/70 text-center shadow-none hover:shadow-none">
              <p className="font-semibold text-slate-900">
                No catalogue products yet.
              </p>
              {isShopOwner && (
                <p className="mt-1 text-sm leading-6 text-slate-600">
                  Add a product above after creating a category.
                </p>
              )}
            </Card>
          )}
          <div className="grid gap-4 xl:grid-cols-2">
            {products.data?.products.map((product) => (
              <Card
                key={product.id}
                className="p-5 sm:p-6"
              >
                {isShopOwner ? (
                  <form
                    onSubmit={(event) => {
                      event.preventDefault();
                      const form = new FormData(event.currentTarget);
                      editProduct.mutate({
                        product,
                        name: String(form.get("name")),
                        price: String(form.get("price")),
                        isAvailable:
                          form.get("isAvailable") === "on",
                      });
                    }}
                    className="grid gap-4"
                  >
                    <div>
                      <p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-700">
                        Manage product
                      </p>
                      <h3 className="mt-1 text-lg font-bold tracking-tight text-slate-950">
                        {product.name}
                      </h3>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <label className="grid gap-2 text-sm font-semibold text-slate-700">
                        <span>Name</span>
                        <Input
                          name="name"
                          defaultValue={product.name}
                          required
                        />
                      </label>
                      <label className="grid gap-2 text-sm font-semibold text-slate-700">
                        <span>Price (৳)</span>
                        <Input
                          name="price"
                          type="number"
                          min="0"
                          step="0.01"
                          defaultValue={product.price}
                          required
                        />
                      </label>
                    </div>
                    <label className="flex min-h-14 items-center gap-3 rounded-xl border border-emerald-100 bg-white/75 px-4 py-3 text-sm font-medium text-slate-800">
                      <input
                        className="size-4 accent-emerald-700"
                        name="isAvailable"
                        type="checkbox"
                        defaultChecked={product.isAvailable}
                      />
                      <span>
                        <span className="block font-semibold">
                          Available to customers
                        </span>
                        <span className="mt-0.5 block text-xs text-slate-500">
                          Control customer availability for this product.
                        </span>
                      </span>
                    </label>
                    <div className="flex flex-col gap-2 border-t border-emerald-100 pt-4 sm:flex-row sm:justify-end">
                      <Button
                        className="w-full sm:w-auto"
                        type="submit"
                        disabled={editProduct.isPending}
                      >
                        {editProduct.isPending ? "Saving..." : "Save changes"}
                      </Button>
                      <Button
                        className="w-full sm:w-auto"
                        type="button"
                        variant="danger"
                        disabled={removeProduct.isPending}
                        onClick={() => removeProduct.mutate(product.id)}
                      >
                        {removeProduct.isPending
                          ? "Removing..."
                          : "Remove product"}
                      </Button>
                    </div>
                  </form>
                ) : (
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <h3 className="break-words text-lg font-bold tracking-tight text-slate-950">
                        {product.name}
                      </h3>
                      {product.description && (
                        <p className="mt-1 text-sm leading-6 text-slate-600">
                          {product.description}
                        </p>
                      )}
                      <p className="mt-4 text-xl font-bold text-slate-950">
                        ৳{product.price}
                        <span className="ml-1 text-sm font-medium text-slate-500">
                          / {product.unit}
                        </span>
                      </p>
                    </div>
                    <span
                      className={`inline-flex w-fit shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
                        product.isAvailable
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {product.isAvailable ? "Available" : "Unavailable"}
                    </span>
                  </div>
                )}
              </Card>
            ))}
          </div>
        </section>
      </div>
    </DashboardShell>
  );
}
