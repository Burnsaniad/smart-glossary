import { CustomerCatalogue } from "@/components/customer/customer-catalogue";
import { LoadingState } from "@/components/ui/status";
import { Suspense } from "react";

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
    <Suspense fallback={<LoadingState />}>
      <CustomerCatalogueContent params={params} />
    </Suspense>
  );
}
