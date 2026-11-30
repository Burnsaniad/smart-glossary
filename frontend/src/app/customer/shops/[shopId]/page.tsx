"use client";

import { useParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CustomerCheckout } from "@/components/customer-checkout";
import { DashboardShell } from "@/components/dashboard-shell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LoadingState, ErrorState } from "@/components/ui/status";
import { apiRequest } from "@/lib/api";
import type { Product } from "@/lib/types";

function CustomerCatalogueContent() {
  const { shopId } = useParams<{ shopId: string }>();
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [cart, setCart] = useState<Record<string, number>>({});
  const products = useQuery({
    queryKey: ["products", shopId],
    queryFn: () => apiRequest<{ products: (Product & { category?: { name: string } })[] }>(`/shops/${shopId}/products`),
  });
  const cartItems = Object.entries(cart).map(([productId, quantity]) => ({ productId, quantity }));

  function addToCart(product: Product) {
    const quantity = quantities[product.id] ?? 1;
    setCart((current) => ({ ...current, [product.id]: (current[product.id] ?? 0) + quantity }));
  }

  return (
    <DashboardShell role="CUSTOMER" title="Shop catalogue">
      {products.isLoading && <LoadingState />}
      {products.isError && <ErrorState message={products.error.message} />}
      {products.data?.products.length === 0 && <p className="text-sm text-slate-600">No available products in this catalogue.</p>}
      <div className="grid gap-4 md:grid-cols-2">
        {products.data?.products.map((product) => (
          <Card key={product.id}>
            {product.category?.name && <p className="text-xs font-medium uppercase text-slate-500">{product.category.name}</p>}
            <h2 className="mt-1 font-semibold">{product.name}</h2>
            {product.description && <p className="mt-1 text-sm text-slate-600">{product.description}</p>}
            <p className="mt-3 font-bold">£{product.price}</p>
            <div className="mt-4 flex flex-wrap items-end gap-3">
              <label className="text-sm font-medium">
                Quantity
                <Input className="mt-1 w-28" type="number" min="1" max="100000" value={quantities[product.id] ?? 1} onChange={(event) => setQuantities((current) => ({ ...current, [product.id]: Math.max(1, Number(event.target.value) || 1) }))} />
              </label>
              <Button disabled={!product.isAvailable} onClick={() => addToCart(product)}>Add to cart</Button>
            </div>
          </Card>
        ))}
      </div>
      <Card className="mt-6">
        <h2 className="font-semibold">Cart</h2>
        {cartItems.length === 0 ? <p className="mt-2 text-sm text-slate-600">Add catalogue items to begin an order.</p> : (
          <ul className="mt-3 divide-y divide-slate-200">
            {cartItems.map((item) => {
              const product = products.data?.products.find((candidate) => candidate.id === item.productId);
              return (
                <li key={item.productId} className="flex items-center justify-between gap-3 py-3">
                  <span>{product?.name ?? "Product"} · Quantity {item.quantity}</span>
                  <Button variant="secondary" onClick={() => setCart((current) => {
                    const next = { ...current };
                    delete next[item.productId];
                    return next;
                  })}>Remove</Button>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      {cartItems.length > 0 && <CustomerCheckout shopId={shopId} items={cartItems} />}
    </DashboardShell>
  );
}

export default function CustomerCataloguePage() {
  return <Suspense fallback={<LoadingState />}><CustomerCatalogueContent /></Suspense>;
}
