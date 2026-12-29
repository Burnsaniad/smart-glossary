"use client";

import { useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useShopContext } from "@/hooks/use-shop-context";
import { DashboardShell } from "@/components/dashboard-shell";
import { ShopContextPicker } from "@/components/shop-context-picker";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LoadingState, ErrorState } from "@/components/ui/status";
import { apiRequest } from "@/lib/api";
import { notify } from "@/lib/toast";
import type { Product } from "@/lib/types";
import {
  ProductImageInput,
  validateProductImage,
} from "@/components/shop/product-image-input";

interface Category {
  id: string;
  name: string;
  description?: string | null;
}

type ManagedProduct = Product & {
  description?: string | null;
  category?: { id: string; name: string };
};

function validStockQuantity(value: FormDataEntryValue | null): value is string {
  return (
    typeof value === "string" &&
    /^(0|[1-9]\d*)$/.test(value) &&
    Number(value) <= 2_147_483_647
  );
}

export default function ShopCataloguePage() {
  const {
    user,
    shops,
    shopId,
    setShopId,
    isLoading: shopsLoading,
    isError: shopsError,
    error: shopsQueryError,
    retry,
  } = useShopContext();
  const [productSearch, setProductSearch] = useState("");
  const [productCategoryId, setProductCategoryId] = useState("");
  const [categoryNames, setCategoryNames] = useState<Record<string, string>>(
    {},
  );
  const [newProductImage, setNewProductImage] = useState<File | null>(null);
  const [newProductImageError, setNewProductImageError] = useState<string>();
  const [newStockQuantityError, setNewStockQuantityError] = useState<string>();
  const [stockQuantityErrors, setStockQuantityErrors] = useState<
    Record<string, string>
  >({});
  const [productImages, setProductImages] = useState<
    Record<string, File | null>
  >({});
  const [productImageErrors, setProductImageErrors] = useState<
    Record<string, string>
  >({});
  const productFormRef = useRef<HTMLFormElement>(null);
  const queryClient = useQueryClient();
  const queryKey = ["manageProducts", shopId];
  const products = useQuery({
    queryKey,
    enabled: Boolean(shopId),
    queryFn: () =>
      apiRequest<{ products: ManagedProduct[] }>(
        `/shops/${shopId}/manage/products`,
      ),
  });
  const categories = useQuery({
    queryKey: ["manageCategories", shopId],
    enabled: Boolean(shopId),
    queryFn: () =>
      apiRequest<{ categories: Category[] }>(
        `/shops/${shopId}/manage/categories`,
      ),
  });
  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey }),
      queryClient.invalidateQueries({ queryKey: ["manageCategories", shopId] }),
    ]);
  };
  const addCategory = useMutation({
    mutationFn: (input: { name: string; description?: string }) =>
      apiRequest(`/shops/${shopId}/categories`, {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: async () => {
      await refresh();
      notify.success("Category created.");
    },
    onError: (error) => notify.error(error, "Could not create the category."),
  });
  const editCategory = useMutation({
    mutationFn: ({ categoryId, name }: { categoryId: string; name: string }) =>
      apiRequest(`/shops/${shopId}/categories/${categoryId}`, {
        method: "PATCH",
        body: JSON.stringify({ name }),
      }),
    onSuccess: async () => {
      await refresh();
      notify.success("Category updated.");
    },
    onError: (error) => notify.error(error, "Could not update the category."),
  });
  const removeCategory = useMutation({
    mutationFn: (categoryId: string) =>
      apiRequest(`/shops/${shopId}/categories/${categoryId}`, {
        method: "DELETE",
      }),
    onSuccess: async () => {
      await refresh();
      notify.success("Category deleted.");
    },
    onError: (error) => notify.error(error, "Could not delete the category."),
  });
  const addProduct = useMutation({
    mutationFn: (body: FormData) =>
      apiRequest(`/shops/${shopId}/products`, { method: "POST", body }),
    onSuccess: async (_data, body) => {
      productFormRef.current?.reset();
      setNewProductImage(null);
      setNewProductImageError(undefined);
      setNewStockQuantityError(undefined);
      await refresh();
      notify.success(
        body.has("image")
          ? "Product and image uploaded successfully."
          : "Product created successfully.",
      );
    },
    onError: (error, body) =>
      notify.error(
        error,
        body.has("image")
          ? "Could not save the product or upload its image."
          : "Could not create the product.",
      ),
  });
  const editProduct = useMutation({
    mutationFn: ({ product, body }: { product: Product; body: FormData }) =>
      apiRequest(`/shops/${shopId}/products/${product.id}`, {
        method: "PATCH",
        body,
      }),
    onSuccess: async (_data, variables) => {
      setProductImages((current) => ({
        ...current,
        [variables.product.id]: null,
      }));
      setProductImageErrors((current) => {
        const next = { ...current };
        delete next[variables.product.id];
        return next;
      });
      await refresh();
      notify.success(
        variables.body.has("image")
          ? "Product and image updated successfully."
          : "Product updated successfully.",
      );
    },
    onError: (error, variables) =>
      notify.error(
        error,
        variables.body.has("image")
          ? "Could not update the product or upload its image."
          : "Could not update the product.",
      ),
  });
  const removeProduct = useMutation({
    mutationFn: (productId: string) =>
      apiRequest(`/shops/${shopId}/products/${productId}`, {
        method: "DELETE",
      }),
    onSuccess: async () => {
      await refresh();
      notify.success("Product deleted.");
    },
    onError: (error) => notify.error(error, "Could not delete the product."),
  });
  function submitProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (newProductImageError) return;
    const form = new FormData(event.currentTarget);
    if (!validStockQuantity(form.get("stockQuantity"))) {
      setNewStockQuantityError("Enter a whole number from 0 to 2,147,483,647.");
      return;
    }
    setNewStockQuantityError(undefined);
    const body = new FormData();
    for (const [key, value] of form.entries()) {
      if (typeof value === "string" && value.trim()) body.append(key, value);
    }
    body.set("isAvailable", form.get("isAvailable") === "on" ? "true" : "false");
    if (newProductImage) body.append("image", newProductImage);
    addProduct.mutate(body);
  }

  function selectProductImage(
    file: File | null,
    onChange: (selected: File | null) => void,
    onError: (message: string | undefined) => void,
  ) {
    const error = file ? validateProductImage(file) : undefined;
    onError(error);
    onChange(error ? null : file);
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

  const isShopOwner = user?.role === "SHOP_OWNER";
  const filteredProducts = products.data?.products.filter((product) => {
    const query = productSearch.trim().toLocaleLowerCase();
    const matchesSearch =
      !query ||
      `${product.name} ${product.description ?? ""} ${product.category?.name ?? ""}`
        .toLocaleLowerCase()
        .includes(query);
    return (
      matchesSearch &&
      (!productCategoryId || product.categoryId === productCategoryId)
    );
  });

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
                    ? (shopsQueryError?.message ??
                      "Could not load shop access.")
                    : undefined
                }
                onRetry={retry}
              />
            </div>
          </div>
        </Card>

        {(products.isError || categories.isError) && (
          <div className="space-y-3">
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
                          value={categoryNames[category.id] ?? category.name}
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
                              categoryNames[category.id] ?? category.name
                            ).trim()
                          }
                          onClick={() =>
                            editCategory.mutate({
                              categoryId: category.id,
                              name: (
                                categoryNames[category.id] ?? category.name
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
                          onClick={() => removeCategory.mutate(category.id)}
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
              ref={productFormRef}
              onSubmit={submitProduct}
              className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3"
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
                <span>Available quantity</span>
                <Input
                  name="stockQuantity"
                  type="number"
                  min="0"
                  max="2147483647"
                  step="1"
                  required
                  aria-describedby="new-stock-quantity-help"
                />
                <span
                  id="new-stock-quantity-help"
                  className="text-xs font-normal text-slate-500"
                >
                  Enter a whole number. Use 0 to mark the product out of stock.
                </span>
                {newStockQuantityError && (
                  <span className="text-xs text-rose-700" role="alert">
                    {newStockQuantityError}
                  </span>
                )}
              </label>
              <label className="grid gap-2 text-sm font-semibold text-slate-700">
                <span>Unit</span>
                <Input name="unit" placeholder="each, kg, litre..." required />
              </label>
              <ProductImageInput
                id="new-product-image"
                file={newProductImage}
                error={newProductImageError}
                disabled={addProduct.isPending}
                onFileChange={(file) =>
                  selectProductImage(
                    file,
                    setNewProductImage,
                    setNewProductImageError,
                  )
                }
              />
              <label className="flex min-h-14 items-center gap-3 rounded-xl border border-emerald-100 bg-white/75 px-4 py-3 text-sm font-medium text-slate-800">
                <input
                  className="size-4 accent-emerald-700"
                  name="isAvailable"
                  type="checkbox"
                  defaultChecked
                />
                <span>
                  <span className="block font-semibold">Available to customers</span>
                  <span className="mt-0.5 block text-xs text-slate-500">
                    You can change availability later.
                  </span>
                </span>
              </label>
              <div className="flex items-end">
                <Button
                  className="w-full"
                  type="submit"
                  disabled={
                    addProduct.isPending ||
                    Boolean(newProductImageError) ||
                    !categories.data?.categories.length
                  }
                >
                  {addProduct.isPending
                    ? "Uploading product..."
                    : "Create product"}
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
                {filteredProducts?.length ?? 0} of {products.data.products.length}{" "}
                {products.data.products.length === 1 ? "product" : "products"}
              </p>
            )}
          </div>
          <div className="mb-4 grid gap-3 sm:grid-cols-2">
            <label className="grid gap-2 text-sm font-semibold text-slate-700">
              <span>Search products</span>
              <Input
                type="search"
                aria-label="Search products"
                placeholder="Search by product or category"
                value={productSearch}
                onChange={(event) => setProductSearch(event.target.value)}
              />
            </label>
            <label className="grid gap-2 text-sm font-semibold text-slate-700">
              <span>Filter by category</span>
              <select
                className="min-h-11 w-full rounded-xl border border-emerald-200 bg-white px-3 py-2 text-slate-950 shadow-sm focus:border-emerald-500 focus:outline-none focus:ring-4 focus:ring-emerald-100"
                aria-label="Filter products by category"
                value={productCategoryId}
                onChange={(event) => setProductCategoryId(event.target.value)}
              >
                <option value="">All categories</option>
                {categories.data?.categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </label>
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
          {products.data &&
            products.data.products.length > 0 &&
            filteredProducts?.length === 0 && (
              <Card className="border-dashed bg-white/70 text-center shadow-none hover:shadow-none">
                <p className="font-semibold text-slate-900">
                  No products match these filters.
                </p>
                <p className="mt-1 text-sm text-slate-600">
                  Try another search or choose a different category.
                </p>
              </Card>
            )}
          <div className="grid gap-4 xl:grid-cols-2">
            {filteredProducts?.map((product) => (
              <Card key={product.id} className="p-5 sm:p-6">
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    const form = new FormData(event.currentTarget);
                    if (
                      isShopOwner &&
                      !validStockQuantity(form.get("stockQuantity"))
                    ) {
                      setStockQuantityErrors((current) => ({
                        ...current,
                        [product.id]:
                          "Enter a whole number from 0 to 2,147,483,647.",
                      }));
                      return;
                    }
                    setStockQuantityErrors((current) => {
                      const next = { ...current };
                      delete next[product.id];
                      return next;
                    });
                    const body = new FormData();
                    for (const [key, value] of form.entries()) {
                      if (typeof value === "string" && value.trim()) {
                        body.append(key, value);
                      }
                    }
                    body.set(
                      "description",
                      String(form.get("description") ?? ""),
                    );
                    if (isShopOwner) {
                      body.set(
                        "isAvailable",
                        form.get("isAvailable") === "on" ? "true" : "false",
                      );
                    }
                    const selectedImage = productImages[product.id];
                    if (selectedImage) body.append("image", selectedImage);
                    editProduct.mutate({ product, body });
                  }}
                  className="grid gap-4"
                >
                  <ProductImageInput
                    id={`product-image-${product.id}`}
                    file={productImages[product.id] ?? null}
                    currentImageUrl={product.imageUrl}
                    error={productImageErrors[product.id]}
                    disabled={editProduct.isPending}
                    onFileChange={(file) =>
                      selectProductImage(
                        file,
                        (selected) =>
                          setProductImages((current) => ({
                            ...current,
                            [product.id]: selected,
                          })),
                        (message) =>
                          setProductImageErrors((current) => ({
                            ...current,
                            [product.id]: message ?? "",
                          })),
                      )
                    }
                  />
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-bold tracking-tight text-slate-950">
                        {product.name}
                      </h3>
                      <p className="mt-1 text-sm font-semibold text-slate-700">
                        ৳{product.price} / {product.unit}
                        <span className="font-normal text-slate-500">
                          {" "}
                          · Stock: {product.stockQuantity}
                        </span>
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${
                        product.isAvailable
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {product.isAvailable ? "Available" : "Unavailable"}
                    </span>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="grid gap-2 text-sm font-semibold text-slate-700">
                      <span>Product name</span>
                      <Input name="name" defaultValue={product.name} required />
                    </label>
                    <label className="grid gap-2 text-sm font-semibold text-slate-700">
                      <span>Category</span>
                      <select
                        className="min-h-11 w-full rounded-xl border border-emerald-200 bg-white px-3 py-2 text-slate-950 shadow-sm focus:border-emerald-500 focus:outline-none focus:ring-4 focus:ring-emerald-100"
                        name="categoryId"
                        defaultValue={product.categoryId}
                        required
                      >
                        {categories.data?.categories.map((category) => (
                          <option key={category.id} value={category.id}>
                            {category.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="grid gap-2 text-sm font-semibold text-slate-700 sm:col-span-2">
                      <span>Description</span>
                      <Input
                        name="description"
                        defaultValue={product.description ?? ""}
                      />
                    </label>
                    <label className="grid gap-2 text-sm font-semibold text-slate-700">
                      <span>Unit</span>
                      <Input
                        name="unit"
                        defaultValue={product.unit}
                        placeholder="each, kg, litre..."
                        required
                      />
                    </label>
                    {isShopOwner && (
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
                    )}
                    {isShopOwner && (
                      <label className="grid gap-2 text-sm font-semibold text-slate-700">
                        <span>Available quantity</span>
                        <Input
                          name="stockQuantity"
                          type="number"
                          min="0"
                          max="2147483647"
                          step="1"
                          defaultValue={product.stockQuantity}
                          required
                          aria-describedby={`stock-quantity-help-${product.id}`}
                          onChange={() =>
                            setStockQuantityErrors((current) => {
                              const next = { ...current };
                              delete next[product.id];
                              return next;
                            })
                          }
                        />
                        <span
                          id={`stock-quantity-help-${product.id}`}
                          className="text-xs font-normal text-slate-500"
                        >
                          Enter a whole number; 0 means out of stock.
                        </span>
                        {stockQuantityErrors[product.id] && (
                          <span className="text-xs text-rose-700" role="alert">
                            {stockQuantityErrors[product.id]}
                          </span>
                        )}
                      </label>
                    )}
                  </div>
                  {isShopOwner && (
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
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-emerald-100 pt-4">
                    <div className="flex flex-wrap items-center gap-2">
                      {product.category?.name && (
                        <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800">
                          {product.category.name}
                        </span>
                      )}
                    </div>
                    <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
                      <Button
                        className="w-full sm:w-auto"
                        type="submit"
                        disabled={
                          editProduct.isPending ||
                          Boolean(productImageErrors[product.id])
                        }
                      >
                        {editProduct.isPending ? "Saving..." : "Save changes"}
                      </Button>
                      <Button
                        className="w-full sm:w-auto"
                        type="button"
                        variant="danger"
                        disabled={removeProduct.isPending}
                        onClick={() => {
                          if (
                            window.confirm(
                              `Delete "${product.name}"? This cannot be undone.`,
                            )
                          ) {
                            removeProduct.mutate(product.id);
                          }
                        }}
                      >
                        {removeProduct.isPending ? "Removing..." : "Delete"}
                      </Button>
                    </div>
                  </div>
                </form>
              </Card>
            ))}
          </div>
        </section>
      </div>
    </DashboardShell>
  );
}
