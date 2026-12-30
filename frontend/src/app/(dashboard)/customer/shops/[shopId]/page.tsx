import { CustomerCatalogue } from "@/components/customer/customer-catalogue";
import { Skeleton } from "@/components/ui/skeleton";
import { Suspense } from "react";

export const instant = false;

async function CustomerCatalogueContent({
  params,
}: {
  params: Promise<{ shopId: string }>;
}) {
  const { shopId } = await params;
  return <CustomerCatalogue shopId={shopId} />;
}

export default function CustomerCataloguePage({
  params,
}: {
  params: Promise<{ shopId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-5" aria-busy="true">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-11 w-full max-w-sm" />
          <div className="grid gap-4 md:grid-cols-2">
            <Skeleton className="h-40 w-full" />
            <Skeleton className="h-40 w-full" />
          </div>
        </div>
      }
    >
      <CustomerCatalogueContent params={params} />
    </Suspense>
  );
}
