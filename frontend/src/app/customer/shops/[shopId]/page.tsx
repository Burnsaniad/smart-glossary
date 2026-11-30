"use client";

import { useParams } from "next/navigation";
import { Suspense } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DashboardShell } from "@/components/dashboard-shell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { LoadingState, ErrorState } from "@/components/ui/status";
import { apiRequest } from "@/lib/api";
import type { Product } from "@/lib/types";

function CustomerCatalogueContent() {
  const params = useParams<{ shopId: string }>();
  const shopId = params.shopId;
  const queryClient = useQueryClient();
  const products = useQuery({
    queryKey: ["products", shopId],
    queryFn: () => apiRequest<{ products: Product[] }>(`/shops/${shopId}/products`),
  });
  const order = useMutation({
    mutationFn: (productIds: string[]) => apiRequest<{ order: unknown }>("/orders", {
      method: "POST",
      body: JSON.stringify({
        shopId,
        items: productIds.map((productId) => ({ productId, quantity: 1 })),
      }),
    }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["orders"] }),
  });

  return (
    <DashboardShell role="CUSTOMER" title="Shop catalogue">
      {products.isLoading && <LoadingState />}
      {products.isError && <ErrorState message="Could not load catalogue." />}
      {order.isError && <ErrorState message="Could not place order." />}
      {order.isSuccess && <p className="mb-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800" role="status">Order placed.</p>}
      <div className="grid gap-4 md:grid-cols-2">
        {products.data?.products.map((product) => (
          <Card key={product.id}>
            <h2 className="font-semibold">{product.name}</h2>
            {product.description && <p className="mt-1 text-sm text-slate-600">{product.description}</p>}
            <p className="mt-3 font-bold">£{product.price}</p>
            <Button className="mt-4" disabled={!product.isAvailable || order.isPending} onClick={() => order.mutate([product.id])}>
              Order one
            </Button>
          </Card>
        ))}
      </div>
    </DashboardShell>
  );
}

export default function CustomerCataloguePage() {
  return (
    <Suspense fallback={<LoadingState />}>
      <CustomerCatalogueContent />
    </Suspense>
  );
}
