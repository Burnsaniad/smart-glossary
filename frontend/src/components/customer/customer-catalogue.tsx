"use client";

import Image from "next/image";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CustomerCheckout } from "@/components/customer-checkout";
import { DashboardShell } from "@/components/dashboard-shell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LoadingState, ErrorState } from "@/components/ui/status";
import { useCustomerCart } from "@/hooks/use-customer-cart";
import { apiRequest } from "@/lib/api";
import { notify } from "@/lib/toast";
import type { Product, Shop } from "@/lib/types";

const maxOrderQuantity = 100_000;

interface Category {
  id: string;
  name: string;
}

function priceInCents(price: string) {
  const [whole, fraction = ""] = price.split(".");
  return Number(whole) * 100 + Number(`${fraction}00`.slice(0, 2));
}

function formatCents(amount: number) {
  return `${Math.floor(amount / 100)}.${String(amount % 100).padStart(2, "0")}`;
}

export function CustomerCatalogue({ shopId }: { shopId: string }) {
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [search, setSearch] = useState("");
  const [selectedCategoryId, setSelectedCategoryId] = useState("");
  const { cart, addItem, setItemQuantity, removeItem, clearCart } =
    useCustomerCart();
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
  const cartItems = Object.entries(cart.items).map(([productId, quantity]) => ({
    productId,
    quantity,
  }));
  const cartShop = useQuery({
    queryKey: ["shop", cart.shopId],
    enabled: cartItems.length > 0 && Boolean(cart.shopId),
    queryFn: () => apiRequest<{ shop: Shop }>(`/shops/${cart.shopId}`),
  });
  const cartProducts = useQuery({
    queryKey: ["products", cart.shopId],
    enabled: cartItems.length > 0 && Boolean(cart.shopId),
    queryFn: () =>
      apiRequest<{
        products: (Product & { category?: { name: string } })[];
      }>(`/shops/${cart.shopId}/products`),
  });
  const availableCartProducts = useMemo(
    () =>
      new Map(
        (cartProducts.data?.products ?? [])
          .filter((product) => product.isAvailable)
          .map((product) => [product.id, product]),
      ),
    [cartProducts.data],
  );
  const invalidCartItems =
    cartProducts.data &&
    cartItems.filter((item) => {
      const product = availableCartProducts.get(item.productId);
      return !product || item.quantity > product.stockQuantity;
    });
  const cartItemCount = cartItems.reduce(
    (count, item) => count + item.quantity,
    0,
  );
  const cartTotalCents = cartItems.reduce((total, item) => {
    const product = availableCartProducts.get(item.productId);
    return product
      ? total + priceInCents(product.price) * item.quantity
      : total;
  }, 0);
  const visibleProducts = products.data?.products.filter((product) => {
    if (!product.isAvailable) return false;
    if (selectedCategoryId && product.categoryId !== selectedCategoryId) {
      return false;
    }
    const normalizedSearch = search.trim().toLocaleLowerCase();
    return (
      !normalizedSearch ||
      `${product.name} ${product.description ?? ""} ${product.category?.name ?? ""}`
        .toLocaleLowerCase()
        .includes(normalizedSearch)
    );
  });

  function addToCart(product: Product) {
    if (!product.isAvailable || product.stockQuantity < 1) return;
    const existingQuantity =
      cart.shopId === shopId ? (cart.items[product.id] ?? 0) : 0;
    const quantity = Math.min(
      quantities[product.id] ?? 1,
      Math.min(maxOrderQuantity, product.stockQuantity) - existingQuantity,
    );
    if (quantity < 1) return;
    if (
      cart.shopId &&
      cart.shopId !== shopId &&
      !window.confirm(
        `Your cart contains items from ${cartShop.data?.shop.name ?? "another shop"}. Clear it and switch to ${shop.data?.shop.name ?? "this shop"}?`,
      )
    ) {
      return;
    }
    addItem(shopId, product.id, quantity);
    notify.success(`${product.name} added to cart.`);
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
      <label className="mb-4 block max-w-sm text-sm font-medium text-slate-800">
        Search products
        <Input
          className="mt-2"
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search by name or category"
        />
      </label>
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
      {products.data &&
        !products.data.products.some((product) => product.isAvailable) && (
          <p className="text-sm text-slate-600">
            No available products in this catalogue.
          </p>
        )}
      {visibleProducts?.length === 0 &&
        products.data?.products.some((product) => product.isAvailable) && (
          <p className="text-sm text-slate-600">
            No products match your search and category.
          </p>
        )}
      <div className="grid gap-4 md:grid-cols-2">
        {visibleProducts?.map((product) => {
          const existingQuantity =
            cart.shopId === shopId ? (cart.items[product.id] ?? 0) : 0;
          const maxAdditionalQuantity = Math.max(
            0,
            Math.min(maxOrderQuantity, product.stockQuantity) -
              existingQuantity,
          );
          return (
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
              <p
                className={`mt-1 text-sm font-medium ${
                  product.stockQuantity > 0
                    ? "text-emerald-800"
                    : "text-rose-700"
                }`}
              >
                {product.stockQuantity > 0
                  ? `Available: ${product.stockQuantity}`
                  : "Out of Stock"}
              </p>
              <div className="mt-4 flex flex-wrap items-end gap-3">
                <label className="text-sm font-medium">
                  Quantity
                  <Input
                    className="mt-1 w-28"
                    aria-label={`Quantity to add for ${product.name}`}
                    type="number"
                    min="1"
                    max={maxAdditionalQuantity}
                    value={quantities[product.id] ?? 1}
                    disabled={
                      product.stockQuantity < 1 || maxAdditionalQuantity < 1
                    }
                    onChange={(event) =>
                      setQuantities((current) => ({
                        ...current,
                        [product.id]: Math.min(
                          maxAdditionalQuantity,
                          Math.max(1, Number(event.target.value) || 1),
                        ),
                      }))
                    }
                  />
                </label>
                <Button
                  disabled={
                    !product.isAvailable ||
                    product.stockQuantity < 1 ||
                    maxAdditionalQuantity < 1
                  }
                  onClick={() => addToCart(product)}
                >
                  Add to cart
                </Button>
              </div>
            </Card>
          );
        })}
      </div>
      <Card className="mt-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold">
            Cart{" "}
            <span className="text-sm font-normal text-slate-600">
              ({cartItemCount} {cartItemCount === 1 ? "item" : "items"})
            </span>
          </h2>
          {cartItems.length > 0 && (
            <Button
              variant="secondary"
              onClick={() => {
                clearCart();
                notify.info("Cart cleared.");
              }}
            >
              Clear cart
            </Button>
          )}
        </div>
        {cartItems.length === 0 ? (
          <p className="mt-2 text-sm text-slate-600">
            Add catalogue items to begin an order.
          </p>
        ) : (
          <>
            <p className="mt-2 text-sm text-slate-600">
              Shop: {cartShop.data?.shop?.name ?? "Loading shop..."}
            </p>
            {cartProducts.isError && (
              <ErrorState message={cartProducts.error.message} />
            )}
            {invalidCartItems && invalidCartItems.length > 0 && (
              <p className="mt-2 text-sm text-rose-700" role="alert">
                Some cart products are no longer available or quantities exceed
                current stock. Update or remove them to continue.
              </p>
            )}
            <ul className="mt-3 divide-y divide-slate-200">
              {cartItems.map((item) => {
                const product = availableCartProducts.get(item.productId);
                return (
                  <li
                    key={item.productId}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <div className="min-w-0">
                      <p className="font-medium">
                        {product?.name ?? "Unavailable product"}
                      </p>
                      {product && (
                        <p className="text-sm text-slate-600">
                          ৳{product.price} / {product.unit} · Line total ৳
                          {formatCents(
                            priceInCents(product.price) * item.quantity,
                          )}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="secondary"
                        aria-label={`Decrease ${product?.name ?? "unavailable product"} quantity`}
                        disabled={!product || item.quantity <= 1}
                        onClick={() =>
                          setItemQuantity(item.productId, item.quantity - 1)
                        }
                      >
                        -
                      </Button>
                      <span
                        aria-label={`${product?.name ?? "Product"} quantity`}
                      >
                        {item.quantity}
                      </span>
                      <Button
                        variant="secondary"
                        aria-label={`Increase ${product?.name ?? "unavailable product"} quantity`}
                        disabled={
                          !product ||
                          item.quantity >=
                            Math.min(maxOrderQuantity, product.stockQuantity)
                        }
                        onClick={() =>
                          setItemQuantity(item.productId, item.quantity + 1)
                        }
                      >
                        +
                      </Button>
                      <Button
                        variant="secondary"
                        onClick={() => {
                          removeItem(item.productId);
                          notify.success(
                            `${product?.name ?? "Product"} removed from cart.`,
                          );
                        }}
                      >
                        Remove
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
            <p className="mt-3 text-right font-semibold">
              Total:{" "}
              {invalidCartItems?.length
                ? "Unavailable"
                : `৳${formatCents(cartTotalCents)}`}
            </p>
          </>
        )}
      </Card>
      {cartItems.length > 0 && cart.shopId && (
        <CustomerCheckout
          shopId={cart.shopId}
          items={cartItems}
          disabled={
            cartProducts.isLoading ||
            !cartProducts.data ||
            cartProducts.isError ||
            !cartShop.data ||
            Boolean(invalidCartItems?.length)
          }
          onOrderPlaced={() => {
            clearCart();
          }}
        />
      )}
    </DashboardShell>
  );
}
