import { GroceryListDetails } from "@/components/customer/grocery-list-details";
import { Skeleton } from "@/components/ui/skeleton";
import { Suspense } from "react";

async function GroceryListContent({
  params,
}: {
  params: Promise<{ listId: string }>;
}) {
  const { listId } = await params;
  return <GroceryListDetails listId={listId} />;
}

export default function GroceryListPage({
  params,
}: {
  params: Promise<{ listId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-5" aria-busy="true">
          <Skeleton className="h-6 w-72" />
          <Skeleton className="h-44 w-full" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      }
    >
      <GroceryListContent params={params} />
    </Suspense>
  );
}
