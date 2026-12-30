import { ShopOrdersPage } from "@/components/shop-orders-page";

export const instant = false;

export default function ActiveOrdersRoute() {
  return <ShopOrdersPage mode="active" />;
}
