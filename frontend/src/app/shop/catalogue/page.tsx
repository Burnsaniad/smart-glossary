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

  const mutationError = addCategory.error ?? editCategory.error ?? removeCategory.error ?? addProduct.error ?? editProduct.error ?? removeProduct.error;

  return (
    <DashboardShell role={["SHOP_OWNER", "SHOP_STAFF"]} title="Catalogue">
      <Card className="mb-5">
        <ShopContextPicker shops={shops} shopId={shopId} onChange={setShopId} isLoading={shopsLoading} error={shopsError ? shopsQueryError?.message ?? "Could not load shop access." : undefined} onRetry={retry} />
      </Card>
      {mutationError && <ErrorState message={mutationError.message} />}
      {products.isError && <ErrorState message={products.error.message} />}
      {categories.isError && <ErrorState message={categories.error.message} />}
      {user?.role === "SHOP_OWNER" && shopId && (
        <Card className="mb-5">
          <h2 className="font-semibold">Categories</h2>
          <form onSubmit={submitCategory} className="mt-3 grid gap-3 md:grid-cols-[1fr_1fr_auto]">
            <label className="text-sm font-medium">Name<Input className="mt-1" name="name" required /></label>
            <label className="text-sm font-medium">Description<Input className="mt-1" name="description" /></label>
            <Button className="self-end" type="submit" disabled={addCategory.isPending}>Add category</Button>
          </form>
          {categories.data?.categories.length === 0 && <p className="mt-3 text-sm text-slate-600">No categories yet.</p>}
          <ul className="mt-3 divide-y divide-slate-200">
            {categories.data?.categories.map((category) => (
              <li key={category.id} className="flex flex-wrap items-center justify-between gap-3 py-2">
                <label className="text-sm font-medium">
                  Category name
                  <Input className="mt-1" value={categoryNames[category.id] ?? category.name} onChange={(event) => setCategoryNames((current) => ({ ...current, [category.id]: event.target.value }))} />
                </label>
                <div className="flex gap-2">
                  <Button variant="secondary" disabled={editCategory.isPending || !(categoryNames[category.id] ?? category.name).trim()} onClick={() => editCategory.mutate({ categoryId: category.id, name: (categoryNames[category.id] ?? category.name).trim() })}>Save name</Button>
                  <Button variant="danger" disabled={removeCategory.isPending} onClick={() => removeCategory.mutate(category.id)}>Delete</Button>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {user?.role === "SHOP_OWNER" && shopId && (
        <Card className="mb-5">
          <h2 className="font-semibold">Add product</h2>
          <form onSubmit={submitProduct} className="mt-3 grid gap-3 md:grid-cols-2">
            <label className="text-sm font-medium">
              Category
              <select className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3" name="categoryId" required>
                <option value="">Choose category</option>
                {categories.data?.categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
              </select>
            </label>
            <label className="text-sm font-medium">Name<Input className="mt-1" name="name" required /></label>
            <label className="text-sm font-medium">Description<Input className="mt-1" name="description" /></label>
            <label className="text-sm font-medium">Price<Input className="mt-1" name="price" type="number" min="0" step="0.01" required /></label>
            <label className="text-sm font-medium">Unit<Input className="mt-1" name="unit" placeholder="each, kg, litre..." required /></label>
            <Button type="submit" disabled={addProduct.isPending || !categories.data?.categories.length}>Create product</Button>
          </form>
        </Card>
      )}
      {products.isLoading && <LoadingState />}
      {products.data?.products.length === 0 && <p className="text-sm text-slate-600">No catalogue products yet.</p>}
      <div className="grid gap-4 md:grid-cols-2">
        {products.data?.products.map((product) => (
          <Card key={product.id}>
            {user?.role === "SHOP_OWNER" ? (
              <form onSubmit={(event) => {
                event.preventDefault();
                const form = new FormData(event.currentTarget);
                editProduct.mutate({ product, name: String(form.get("name")), price: String(form.get("price")), isAvailable: form.get("isAvailable") === "on" });
              }} className="grid gap-2">
                <label className="text-sm font-medium">Name<Input className="mt-1" name="name" defaultValue={product.name} required /></label>
                <label className="text-sm font-medium">Price<Input className="mt-1" name="price" type="number" min="0" step="0.01" defaultValue={product.price} required /></label>
                <label className="flex min-h-11 items-center gap-2 text-sm font-medium"><input name="isAvailable" type="checkbox" defaultChecked={product.isAvailable} /> Available</label>
                <div className="flex gap-2"><Button type="submit" disabled={editProduct.isPending}>Save</Button><Button type="button" variant="danger" disabled={removeProduct.isPending} onClick={() => removeProduct.mutate(product.id)}>Remove</Button></div>
              </form>
            ) : <><h2 className="font-semibold">{product.name}</h2><p className="mt-2 text-sm text-slate-600">৳{product.price} / {product.unit} · {product.isAvailable ? "Available" : "Unavailable"}</p></>}
          </Card>
        ))}
      </div>
    </DashboardShell>
  );
}
