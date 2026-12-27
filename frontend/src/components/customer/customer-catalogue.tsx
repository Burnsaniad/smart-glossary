"use client";

import Image from "next/image";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CustomerCheckout } from "@/components/customer-checkout";
import { DashboardShell } from "@/components/dashboard-shell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LoadingState, ErrorState } from "@/components/ui/status";
import { apiRequest } from "@/lib/api";
import type { Product, Shop } from "@/lib/types";

interface Category {
  id: string;
  name: string;
}

export function CustomerCatalogue({ shopId }: { shopId: string }) {
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [cart, setCart] = useState<Record<string, number>>({});
  const [selectedCategoryId, setSelectedCategoryId] = useState("");
  const shop = useQuery({
    queryKey: ["shop", shopId],
    queryFn: () => apiRequest<{ shop: Shop }>(`/shops/${shopId}`),
  });
  const categories = useQuery({
    queryKey: ["categories", shopId],
    queryFn: () =>
      apiRequest<{ categories: Category[] }>(`/shops/${shopId}/categories`),
  });
  const products = useQuery({
    queryKey: ["products", shopId],
    queryFn: () =>
      apiRequest<{
        products: (Product & { category?: { name: string } })[];
      }>(`/shops/${shopId}/products`),
  });
  const cartItems = Object.entries(cart).map(([productId, quantity]) => ({
    productId,
    quantity,
  }));
  const visibleProducts = products.data?.products.filter(
    (product) =>
      !selectedCategoryId || product.categoryId === selectedCategoryId,
  );

  function addToCart(product: Product) {
    const quantity = quantities[product.id] ?? 1;
    setCart((current) => ({
      ...current,
      [product.id]: (current[product.id] ?? 0) + quantity,
    }));
  }

  return (
    <DashboardShell
      role="CUSTOMER"
      title={shop.data?.shop.name ?? "Shop catalogue"}
    >
      {shop.isLoading && <LoadingState label="Loading shop..." />}
      {shop.isError && <ErrorState message={shop.error.message} />}
      {shop.data && (
        <Card className="mb-5">
          <h1 className="text-xl font-bold text-slate-950">
            {shop.data.shop.name}
          </h1>
          <h2 className="font-semibold">Shop details</h2>
          <p className="mt-1 text-sm text-slate-600">
            {shop.data.shop.address}
          </p>
          {shop.data.shop.phone && (
            <p className="mt-1 text-sm text-slate-600">
              {shop.data.shop.phone}
            </p>
          )}
        </Card>
      )}
      {categories.isLoading && <LoadingState label="Loading categories..." />}
      {categories.isError && <ErrorState message={categories.error.message} />}
      {categories.data && categories.data.categories.length > 0 && (
        <label className="mb-5 block max-w-sm text-sm font-medium text-slate-800">
          Filter by category
          <select
            className="mt-2 min-h-11 w-full rounded-xl border border-emerald-200 bg-white px-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
            aria-label="Filter by category"
            value={selectedCategoryId}
            onChange={(event) => setSelectedCategoryId(event.target.value)}
          >
            <option value="">All categories</option>
            {categories.data.categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {products.isLoading && <LoadingState />}
      {products.isError && <ErrorState message={products.error.message} />}
      {products.data?.products.length === 0 && (
        <p className="text-sm text-slate-600">
          No available products in this catalogue.
        </p>
      )}
      {visibleProducts?.length === 0 &&
        products.data?.products.length !== 0 && (
          <p className="text-sm text-slate-600">
            No available products in this category.
          </p>
        )}
      <div className="grid gap-4 md:grid-cols-2">
        {visibleProducts?.map((product) => (
          <Card key={product.id}>
            {product.imageUrl ? (
              <Image
                src={product.imageUrl}
                alt={product.name}
                width={640}
                height={360}
                unoptimized
                className="mb-4 h-44 w-full rounded-xl object-cover"
              />
            ) : (
              <div
                className="mb-4 flex h-44 items-center justify-center rounded-xl bg-emerald-50 text-sm font-medium text-slate-500"
                aria-label={`No image for ${product.name}`}
              >
                No product image
              </div>
            )}
            {product.category?.name && (
              <p className="text-xs font-medium uppercase text-slate-500">
                {product.category.name}
              </p>
            )}
            <h2 className="mt-1 font-semibold">{product.name}</h2>
            {product.description && (
              <p className="mt-1 text-sm text-slate-600">
                {product.description}
              </p>
            )}
            <p className="mt-3 font-bold">
              ৳{product.price} / {product.unit}
            </p>
            <div className="mt-4 flex flex-wrap items-end gap-3">
              <label className="text-sm font-medium">
                Quantity
                <Input
                  className="mt-1 w-28"
                  type="number"
                  min="1"
                  max="100000"
                  value={quantities[product.id] ?? 1}
                  onChange={(event) =>
                    setQuantities((current) => ({
                      ...current,
                      [product.id]: Math.max(
                        1,
                        Number(event.target.value) || 1,
                      ),
                    }))
                  }
                />
              </label>
              <Button
                disabled={!product.isAvailable}
                onClick={() => addToCart(product)}
              >
                Add to cart
              </Button>
            </div>
          </Card>
        ))}
      </div>
      <Card className="mt-6">
        <h2 className="font-semibold">Cart</h2>
        {cartItems.length === 0 ? (
          <p className="mt-2 text-sm text-slate-600">
            Add catalogue items to begin an order.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-200">
            {cartItems.map((item) => {
              const product = products.data?.products.find(
                (candidate) => candidate.id === item.productId,
              );
              return (
                <li
                  key={item.productId}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <span>
                    {product?.name ?? "Product"} · Quantity {item.quantity}
                  </span>
                  <Button
                    variant="secondary"
                    onClick={() =>
                      setCart((current) => {
                        const next = { ...current };
                        delete next[item.productId];
                        return next;
                      })
                    }
                  >
                    Remove
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      {cartItems.length > 0 && (
        <CustomerCheckout shopId={shopId} items={cartItems} />
      )}
    </DashboardShell>
  );
}
