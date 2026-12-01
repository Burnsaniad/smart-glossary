import { GroceryListDetails } from "@/components/customer/grocery-list-details";
import { LoadingState } from "@/components/ui/status";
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
    <Suspense fallback={<LoadingState />}>
      <GroceryListContent params={params} />
    </Suspense>
  );
}
