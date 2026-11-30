"use client";

import { useState, type FormEvent } from "react";
import { useAuth } from "@/hooks/use-auth";
import { DashboardShell } from "@/components/dashboard-shell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LoadingState, ErrorState } from "@/components/ui/status";
import { apiRequest } from "@/lib/api";
import type { Product } from "@/lib/types";

export default function ShopCataloguePage() {
  const { user } = useAuth();
  const [shopId, setShopId] = useState(() =>
    typeof window === "undefined" ? "" : (localStorage.getItem("smart-grocery-shop-id") ?? ""),
  );
  const [products, setProducts] = useState<Product[]>([]);
  const [error, setError] = useState("");
  async function load() {
    try { const data = await apiRequest<{ products: Product[] }>(`/shops/${shopId}/manage/products`); setProducts(data.products); localStorage.setItem("smart-grocery-shop-id", shopId); }
    catch (requestError) { setError(requestError instanceof Error ? requestError.message : "Could not load catalogue."); }
  }
  async function createProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError("");
    try {
      await apiRequest(`/shops/${shopId}/products`, {
        method: "POST",
        body: JSON.stringify({
          categoryId: String(form.get("categoryId")),
          name: String(form.get("name")),
          description: String(form.get("description") || "") || undefined,
          price: String(form.get("price")),
          isAvailable: form.get("isAvailable") === "on",
        }),
      });
      await load();
      event.currentTarget.reset();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not create product.");
    }
  }
  async function removeProduct(productId: string) {
    setError("");
    try {
      await apiRequest(`/shops/${shopId}/products/${productId}`, { method: "DELETE" });
      await load();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not remove product.");
    }
  }
  async function updateProduct(product: Product, event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError("");
    try {
      await apiRequest(`/shops/${shopId}/products/${product.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: String(form.get("name")),
          price: String(form.get("price")),
          isAvailable: form.get("isAvailable") === "on",
        }),
      });
      await load();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not update product.");
    }
  }
  const role = user?.role === "SHOP_STAFF" ? "SHOP_STAFF" : "SHOP_OWNER";
  return <DashboardShell role={role} title="Catalogue">
    <Card className="mb-5"><label className="text-sm font-medium">Shop ID<Input className="mt-1" value={shopId} onChange={(event) => setShopId(event.target.value)} /></label><Button className="mt-3" onClick={load}>Load products</Button></Card>
    {error && <ErrorState message={error} />}
    {shopId && <Card className="mb-5">
      <h2 className="font-semibold">Add product</h2>
      <form onSubmit={createProduct} className="mt-3 grid gap-3 md:grid-cols-2">
        <label className="text-sm font-medium">Category ID<Input className="mt-1" name="categoryId" required /></label>
        <label className="text-sm font-medium">Name<Input className="mt-1" name="name" required /></label>
        <label className="text-sm font-medium">Price<Input className="mt-1" name="price" type="number" min="0" step="0.01" required /></label>
        <label className="flex items-center gap-2 text-sm font-medium"><input name="isAvailable" type="checkbox" defaultChecked /> Available</label>
        <Button type="submit">Create product</Button>
      </form>
    </Card>}
    {products.length === 0 && shopId && <LoadingState label="Load the catalogue to see products." />}
    <div className="grid gap-4 md:grid-cols-2">{products.map((product) => <Card key={product.id}>
      {user?.role === "SHOP_OWNER" ? <form onSubmit={(event) => void updateProduct(product, event)} className="grid gap-2">
        <label className="text-sm font-medium">Name<Input name="name" defaultValue={product.name} /></label>
        <label className="text-sm font-medium">Price<Input name="price" type="number" min="0" step="0.01" defaultValue={product.price} /></label>
        <label className="flex items-center gap-2 text-sm font-medium"><input name="isAvailable" type="checkbox" defaultChecked={product.isAvailable} /> Available</label>
        <div className="flex gap-2"><Button type="submit">Save</Button><Button type="button" variant="danger" onClick={() => void removeProduct(product.id)}>Remove</Button></div>
      </form> : <><h2 className="font-semibold">{product.name}</h2><p className="mt-2 text-sm text-slate-600">£{product.price} · {product.isAvailable ? "Available" : "Unavailable"}</p></>}
    </Card>)}</div>
  </DashboardShell>;
}
