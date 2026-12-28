export type UserRole = "CUSTOMER" | "SHOP_OWNER" | "SHOP_STAFF" | "ADMIN";

export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  role: UserRole;
  status: string;
}

export interface Shop {
  id: string;
  name: string;
  address: string;
  phone?: string | null;
  status: string;
  ownerId: string;
  createdAt?: string;
  approvedAt?: string | null;
  owner?: { id: string; name: string; email: string };
}

export interface Product {
  id: string;
  name: string;
  description?: string;
  price: string;
  unit: string;
  isAvailable: boolean;
  categoryId: string;
  shopId: string;
  imageUrl?: string | null;
}

export interface OrderItem {
  id: string;
  productId: string;
  productNameSnapshot: string;
  unitPriceSnapshot: string;
  quantity: number;
  lineTotal: string;
}

export interface OrderChangeRequest {
  id: string;
  status: string;
  reason?: string | null;
  responseNote?: string | null;
  createdAt: string;
  respondedAt?: string | null;
  items: {
    id: string;
    action: string;
    currentQuantity: number;
    proposedQuantity: number;
    orderItemId?: string | null;
  }[];
}

export interface CustomerOrder {
  id: string;
  customerId: string;
  shopId: string;
  status: string;
  createdAt?: string;
  cancelledAt?: string | null;
  completedAt?: string | null;
  subtotal: string;
  total: string;
  acceptedAt?: string;
  preparationStartedAt?: string;
  readyAt?: string;
  items: OrderItem[];
  customer?: { id: string; email: string; name: string };
  shop?: { id: string; name: string };
  pickupQr?: {
    id: string;
    token: string;
    qrCodeDataUrl: string;
    issuedAt: string;
    expiresAt: string;
  };
  changeRequests?: OrderChangeRequest[];
}

export interface Notification {
  id: string;
  type: string;
  status: string;
  title: string;
  message: string;
  createdAt: string;
}
