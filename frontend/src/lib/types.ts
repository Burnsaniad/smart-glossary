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
  description?: string | null;
  businessCategory?: string | null;
  logoUrl?: string | null;
  coverImageUrl?: string | null;
  phone?: string | null;
  email?: string | null;
  alternativePhone?: string | null;
  website?: string | null;
  country?: string | null;
  division?: string | null;
  district?: string | null;
  area?: string | null;
  postalCode?: string | null;
  latitude?: string | number | null;
  longitude?: string | number | null;
  openingTime?: string | null;
  closingTime?: string | null;
  operatingDays?: string[];
  pickupAvailable?: boolean;
  businessRegistrationNumber?: string | null;
  rejectionReason?: string | null;
  reviewedAt?: string | null;
  businessLicenseUrl?: string | null;
  identityDocumentUrl?: string | null;
  additionalNotes?: string | null;
  termsAcceptedAt?: string | null;
  reviewedBy?: { id: string; name: string; email: string } | null;
  owner?: { id: string; name: string; email: string; phone?: string | null };
  status: string;
  ownerId: string;
  createdAt?: string;
  approvedAt?: string | null;
}

export interface Product {
  id: string;
  name: string;
  description?: string;
  price: string;
  unit: string;
  isAvailable: boolean;
  stockQuantity: number;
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

export type AnalyticsPeriod =
  | "THIS_MONTH"
  | "LAST_MONTH"
  | "LAST_3_MONTHS"
  | "ALL_TIME";

export interface ShopAnalytics {
  period: AnalyticsPeriod;
  summary: {
    totalOrders: number;
    completedOrders: number;
    totalProductsSold: number;
    totalSalesRevenue: string;
  };
  categories: {
    id: string;
    name: string;
    unitsSold: number;
    amount: string;
    percentage: number;
  }[];
  topCustomers: {
    id: string;
    name: string;
    completedOrders: number;
    quantityPurchased: number;
    totalSpent: string;
  }[];
}

export interface CustomerAnalytics {
  period: AnalyticsPeriod;
  summary: {
    totalOrders: number;
    totalProductsPurchased: number;
    totalAmountSpent: string;
    mostPurchasedCategory: { id: string; name: string } | null;
  };
  monthlyActivity: {
    month: string;
    totalSpent: string;
    completedOrders: number;
  }[];
  categories: {
    id: string;
    name: string;
    unitsSold: number;
    quantityPurchased: number;
    amount: string;
    totalSpent: string;
    percentage: number;
  }[];
  recentOrders: Pick<
    CustomerOrder,
    "id" | "status" | "total" | "createdAt" | "completedAt"
  >[];
}

export interface Notification {
  id: string;
  type: string;
  status: string;
  title: string;
  message: string;
  createdAt: string;
}
