import {
  OrderChangeAction,
  OrderChangeStatus,
  NotificationType,
  OrderStatus,
  ShopStatus,
  UserRole,
} from '../../generated/prisma/index.js';
import type { Prisma } from '../../generated/prisma/index.js';
import { getPrisma } from '../../lib/db.js';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnprocessableEntityError,
} from '../../lib/errors.js';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import type {
  ChangeResponseInput,
  CreateChangeRequestInput,
  OrderPreflightInput,
  PlaceOrderInput,
  UpdateOrderItemsInput,
} from './order.schemas.js';
import { issueQrPickup } from '../qr-pickup/qr-pickup.service.js';
import { emitNotificationEvent } from '../notifications/notification.service.js';
import { checkMonthlyBudgetWithClient, currentMonth } from '../budgets/budget.service.js';

const orderInclude = {
  customer: { select: { id: true, email: true, name: true } },
  items: {
    include: { product: { select: { id: true, name: true, isAvailable: true } } },
  },
  shop: { select: { id: true, name: true, status: true } },
  changeRequests: {
    include: { items: true },
    orderBy: { createdAt: 'desc' as const },
  },
} as const;

function decimalToCents(value: string | number): number {
  const text = typeof value === 'string' ? value : value.toFixed(2);
  const [whole = '0', fraction = '0'] = text.split('.');
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0').slice(0, 2));
}

function centsToDecimal(value: number): string {
  const sign = value < 0 ? '-' : '';
  const absolute = Math.abs(value);
  return `${sign}${String(Math.floor(absolute / 100))}.${String(absolute % 100).padStart(2, '0')}`;
}

async function requireShopAccess(user: AuthenticatedUser, shopId: string) {
  const prisma = getPrisma();
  if (user.role === UserRole.SHOP_OWNER) {
    const shop = await prisma.shop.findUnique({
      where: { id: shopId },
      select: { id: true, ownerId: true, status: true },
    });
    if (shop?.ownerId !== user.id) {
      throw new ForbiddenError('You do not have owner access to this shop');
    }
    return shop;
  }
  if (user.role === UserRole.SHOP_STAFF) {
    const membership = await prisma.shopStaff.findUnique({
      where: { userId: user.id },
      select: { shopId: true },
    });
    if (membership?.shopId !== shopId) {
      throw new ForbiddenError('You do not have staff access to this shop');
    }
    const shop = await prisma.shop.findUnique({
      where: { id: shopId },
      select: { id: true, ownerId: true, status: true },
    });
    if (!shop) throw new NotFoundError('Shop not found');
    return shop;
  }
  throw new ForbiddenError('Shop role required');
}

function mergeQuantities(items: { productId: string; quantity: number }[]) {
  const merged = new Map<string, number>();
  for (const item of items) {
    merged.set(item.productId, (merged.get(item.productId) ?? 0) + item.quantity);
  }
  return [...merged].map(([productId, quantity]) => ({ productId, quantity }));
}

async function adjustReservedStock(
  tx: Prisma.TransactionClient,
  shopId: string,
  changes: { productId: string; quantity: number }[],
) {
  const quantities = new Map<string, number>();
  for (const change of changes) {
    quantities.set(change.productId, (quantities.get(change.productId) ?? 0) + change.quantity);
  }

  for (const [productId, quantity] of [...quantities].sort(([a], [b]) => a.localeCompare(b))) {
    if (quantity === 0) continue;
    const updated = await tx.product.updateMany({
      where: {
        id: productId,
        shopId,
        ...(quantity > 0 && { stockQuantity: { gte: quantity } }),
      },
      data:
        quantity > 0
          ? { stockQuantity: { decrement: quantity } }
          : { stockQuantity: { increment: -quantity } },
    });
    if (updated.count !== 1) {
      if (quantity > 0) {
        throw new UnprocessableEntityError('Insufficient stock for one or more products');
      }
      throw new ConflictError('Reserved product stock could not be restored');
    }
  }
}

async function resolveOrderContents(
  tx: Prisma.TransactionClient,
  customerId: string,
  input: OrderPreflightInput,
) {
  const shop = await tx.shop.findFirst({
    where: { id: input.shopId, status: ShopStatus.APPROVED },
  });
  if (!shop) throw new NotFoundError('Approved shop not found');

  let requestedItems = input.items ? [...input.items] : [];
  if (input.sourceGroceryListId) {
    const sourceList = await tx.groceryList.findFirst({
      where: { id: input.sourceGroceryListId, customerId, shopId: input.shopId },
      include: { items: { select: { productId: true, quantity: true } } },
    });
    if (!sourceList) throw new NotFoundError('Shop-specific grocery list not found');
    if (sourceList.items.length === 0) {
      throw new UnprocessableEntityError('Grocery list has no items');
    }
    requestedItems = mergeQuantities([...requestedItems, ...sourceList.items]);
  } else {
    requestedItems = mergeQuantities(requestedItems);
  }
  if (requestedItems.length === 0) {
    throw new UnprocessableEntityError('At least one order item is required');
  }

  const products = await tx.product.findMany({
    where: {
      id: { in: requestedItems.map((item) => item.productId) },
      shopId: input.shopId,
      isAvailable: true,
    },
  });
  if (products.length !== requestedItems.length) {
    throw new UnprocessableEntityError('Every product must belong to the shop and be available');
  }

  const productsById = new Map(products.map((product) => [product.id, product]));
  let totalCents = 0;
  const orderItems = requestedItems.map((item) => {
    const product = productsById.get(item.productId);
    if (!product) throw new UnprocessableEntityError('Product not found');
    if (item.quantity > product.stockQuantity) {
      throw new UnprocessableEntityError('Requested quantity exceeds available stock');
    }
    const unitPriceCents = decimalToCents(product.price.toString());
    const lineTotalCents = unitPriceCents * item.quantity;
    totalCents += lineTotalCents;
    return {
      productId: product.id,
      categoryIdSnapshot: product.categoryId,
      productNameSnapshot: product.name,
      unitPriceSnapshot: centsToDecimal(unitPriceCents),
      quantity: item.quantity,
      lineTotal: centsToDecimal(lineTotalCents),
    };
  });
  return { orderItems, total: centsToDecimal(totalCents) };
}

export async function preflightOrder(customerId: string, input: OrderPreflightInput) {
  const prisma = getPrisma();
  return prisma.$transaction(async (tx) => {
    const { total } = await resolveOrderContents(tx, customerId, input);
    const budget = await checkMonthlyBudgetWithClient(tx, customerId, {
      month: currentMonth(),
      estimatedTotal: total,
    });
    return { total, budget };
  });
}

export async function placeOrder(customerId: string, input: PlaceOrderInput) {
  const prisma = getPrisma();
  return prisma.$transaction(
    async (tx) => {
      const { orderItems, total } = await resolveOrderContents(tx, customerId, input);
      const budget = await checkMonthlyBudgetWithClient(tx, customerId, {
        month: currentMonth(),
        estimatedTotal: total,
      });
      if (budget.requiresConfirmation && input.confirmOverBudget !== true) {
        throw new ConflictError('Order exceeds the monthly budget and requires confirmation');
      }

      await adjustReservedStock(
        tx,
        input.shopId,
        orderItems.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
        })),
      );

      const order = await tx.customerOrder.create({
        data: {
          customerId,
          shopId: input.shopId,
          ...(input.sourceGroceryListId !== undefined && {
            sourceGroceryListId: input.sourceGroceryListId,
          }),
          ...(input.sourceListChoice !== undefined && {
            sourceListChoice: input.sourceListChoice,
          }),
          status: OrderStatus.PENDING,
          subtotal: total,
          total,
          items: { create: orderItems },
        },
        include: orderInclude,
      });

      if (input.sourceGroceryListId && input.sourceListChoice === 'CLEAR') {
        await tx.groceryListItem.deleteMany({
          where: { groceryListId: input.sourceGroceryListId },
        });
      }

      return order;
    },
    { timeout: 15_000 },
  );
}

export async function listCustomerOrders(customerId: string) {
  return getPrisma().customerOrder.findMany({
    where: { customerId },
    include: orderInclude,
    orderBy: { createdAt: 'desc' },
  });
}

export async function getCustomerOrder(customerId: string, orderId: string) {
  const order = await getPrisma().customerOrder.findFirst({
    where: { id: orderId, customerId },
    include: orderInclude,
  });
  if (!order) throw new NotFoundError('Order not found');
  return order;
}

export async function updateOrderItems(
  customerId: string,
  orderId: string,
  input: UpdateOrderItemsInput,
) {
  const prisma = getPrisma();

  return prisma.$transaction(async (tx) => {
    const order = await tx.customerOrder.findFirst({
      where: { id: orderId, customerId },
      include: { items: true },
    });
    if (!order) throw new NotFoundError('Order not found');
    if (order.status !== OrderStatus.PENDING && order.status !== OrderStatus.ACCEPTED) {
      throw new ConflictError('The order cannot be modified after preparation starts');
    }

    const products = await tx.product.findMany({
      where: {
        id: { in: input.items.map((item) => item.productId) },
        shopId: order.shopId,
        isAvailable: true,
      },
    });
    if (products.length !== input.items.length) {
      throw new UnprocessableEntityError(
        'Every product must belong to the order shop and be available',
      );
    }

    const productsById = new Map(products.map((product) => [product.id, product]));
    const previousQuantities = new Map(order.items.map((item) => [item.productId, item.quantity]));
    let totalCents = 0;
    const replacementItems = input.items.map((item) => {
      const product = productsById.get(item.productId);
      if (!product) throw new UnprocessableEntityError('Product not found');
      const unitPriceCents = decimalToCents(product.price.toString());
      const lineTotalCents = unitPriceCents * item.quantity;
      totalCents += lineTotalCents;
      return {
        productId: product.id,
        categoryIdSnapshot: product.categoryId,
        productNameSnapshot: product.name,
        unitPriceSnapshot: centsToDecimal(unitPriceCents),
        quantity: item.quantity,
        lineTotal: centsToDecimal(lineTotalCents),
      };
    });

    const total = centsToDecimal(totalCents);
    const updated = await tx.customerOrder.updateMany({
      where: {
        id: orderId,
        customerId,
        status: order.status,
        updatedAt: order.updatedAt,
      },
      data: {
        subtotal: total,
        total,
        updatedAt: new Date(Math.max(Date.now(), order.updatedAt.getTime() + 1)),
      },
    });
    if (updated.count !== 1) {
      throw new ConflictError('The order changed while you were updating its items');
    }

    await adjustReservedStock(tx, order.shopId, [
      ...replacementItems.map((item) => ({
        productId: item.productId,
        quantity: item.quantity - (previousQuantities.get(item.productId) ?? 0),
      })),
      ...order.items
        .filter(
          (item) =>
            !replacementItems.some((replacement) => replacement.productId === item.productId),
        )
        .map((item) => ({ productId: item.productId, quantity: -item.quantity })),
    ]);

    await tx.orderItem.deleteMany({ where: { orderId } });
    await tx.orderItem.createMany({ data: replacementItems.map((item) => ({ orderId, ...item })) });

    return tx.customerOrder.findUnique({
      where: { id: orderId },
      include: orderInclude,
    });
  });
}

export async function cancelOrder(customerId: string, orderId: string) {
  const prisma = getPrisma();

  return prisma.$transaction(async (tx) => {
    const order = await tx.customerOrder.findFirst({
      where: { id: orderId, customerId },
      include: { items: true },
    });
    if (!order) throw new NotFoundError('Order not found');
    if (order.status !== OrderStatus.PENDING && order.status !== OrderStatus.ACCEPTED) {
      throw new ConflictError('The order cannot be cancelled after preparation starts');
    }
    const cancelled = await tx.customerOrder.updateMany({
      where: {
        id: orderId,
        customerId,
        status: { in: [OrderStatus.PENDING, OrderStatus.ACCEPTED] },
        updatedAt: order.updatedAt,
      },
      data: { status: OrderStatus.CANCELLED, cancelledAt: new Date() },
    });
    if (cancelled.count !== 1) {
      throw new ConflictError('The order is no longer eligible for cancellation');
    }
    await adjustReservedStock(
      tx,
      order.shopId,
      order.items.map((item) => ({ productId: item.productId, quantity: -item.quantity })),
    );
    return tx.customerOrder.update({
      where: { id: orderId },
      data: {},
      include: orderInclude,
    });
  });
}

export async function listShopOrders(user: AuthenticatedUser, shopId: string) {
  await requireShopAccess(user, shopId);
  const prisma = getPrisma();
  const activeStatuses = [
    OrderStatus.PENDING,
    OrderStatus.ACCEPTED,
    OrderStatus.PREPARING,
    OrderStatus.READY_FOR_PICKUP,
  ];
  const historyStatuses = [OrderStatus.COMPLETED, OrderStatus.CANCELLED];
  const [activeOrders, historyOrders] = await Promise.all([
    prisma.customerOrder.findMany({
      where: { shopId, status: { in: activeStatuses } },
      include: orderInclude,
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    }),
    prisma.customerOrder.findMany({
      where: { shopId, status: { in: historyStatuses } },
      include: orderInclude,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    }),
  ]);
  return {
    orders: [...activeOrders, ...historyOrders],
    activeOrders,
    historyOrders,
  };
}

export async function getShopOrder(user: AuthenticatedUser, shopId: string, orderId: string) {
  await requireShopAccess(user, shopId);
  const order = await getPrisma().customerOrder.findFirst({
    where: { id: orderId, shopId },
    include: orderInclude,
  });
  if (!order) throw new NotFoundError('Order not found in this shop');
  return order;
}

async function transitionShopOrder(
  user: AuthenticatedUser,
  shopId: string,
  orderId: string,
  expectedStatus: OrderStatus,
  update: {
    status: OrderStatus;
    acceptedAt?: Date;
    preparationStartedAt?: Date;
    readyAt?: Date;
  },
) {
  await requireShopAccess(user, shopId);
  const prisma = getPrisma();
  const order = await prisma.customerOrder.findFirst({
    where: { id: orderId, shopId },
  });
  if (!order) throw new NotFoundError('Order not found in this shop');
  if (order.status !== expectedStatus) {
    throw new ConflictError(`Expected order status ${expectedStatus}, found ${order.status}`);
  }
  const updated = await prisma.customerOrder.updateMany({
    where: { id: orderId, shopId, status: expectedStatus, updatedAt: order.updatedAt },
    data: update,
  });
  if (updated.count !== 1) {
    throw new ConflictError('The order changed before the status could be updated');
  }
  return prisma.customerOrder.update({
    where: { id: orderId },
    data: {},
    include: orderInclude,
  });
}

export async function acceptOrder(user: AuthenticatedUser, shopId: string, orderId: string) {
  await requireShopAccess(user, shopId);
  const prisma = getPrisma();

  return prisma.$transaction(async (tx) => {
    const order = await tx.customerOrder.findFirst({
      where: { id: orderId, shopId },
    });
    if (!order) throw new NotFoundError('Order not found in this shop');
    if (order.status !== OrderStatus.PENDING) {
      throw new ConflictError(`Expected order status PENDING, found ${order.status}`);
    }

    const acceptedAt = new Date();
    const acceptedUpdate = await tx.customerOrder.updateMany({
      where: { id: orderId, shopId, status: OrderStatus.PENDING },
      data: { status: OrderStatus.ACCEPTED, acceptedAt },
    });
    if (acceptedUpdate.count !== 1) {
      throw new ConflictError('The order is no longer pending acceptance');
    }
    const acceptedOrder = await tx.customerOrder.update({
      where: { id: orderId },
      data: { status: OrderStatus.ACCEPTED, acceptedAt },
      include: orderInclude,
    });
    const qrPickup = await issueQrPickup(tx, orderId, acceptedAt);

    const result = {
      ...acceptedOrder,
      pickupQr: {
        id: qrPickup.id,
        token: qrPickup.token,
        qrCodeDataUrl: qrPickup.qrCodeDataUrl,
        issuedAt: qrPickup.issuedAt,
        expiresAt: qrPickup.expiresAt,
      },
    };
    void emitNotificationEvent({
      orderId,
      type: NotificationType.ORDER_ACCEPTED,
      title: 'Order accepted',
      message: 'Your order was accepted by the shop.',
      recipientUserIds: [acceptedOrder.customerId],
      emailRecipientIds: [acceptedOrder.customerId],
    });
    return result;
  });
}

export async function rejectOrder(user: AuthenticatedUser, shopId: string, orderId: string) {
  await requireShopAccess(user, shopId);
  const prisma = getPrisma();
  const order = await prisma.$transaction(async (tx) => {
    const currentOrder = await tx.customerOrder.findFirst({
      where: { id: orderId, shopId, status: OrderStatus.PENDING },
      include: { items: true },
    });
    if (!currentOrder) {
      const exists = await tx.customerOrder.findFirst({ where: { id: orderId, shopId } });
      if (!exists) throw new NotFoundError('Order not found in this shop');
      throw new ConflictError(`Expected order status PENDING, found ${exists.status}`);
    }
    const rejected = await tx.customerOrder.updateMany({
      where: {
        id: orderId,
        shopId,
        status: OrderStatus.PENDING,
        updatedAt: currentOrder.updatedAt,
      },
      data: { status: OrderStatus.REJECTED },
    });
    if (rejected.count !== 1) {
      throw new ConflictError('The order is no longer pending acceptance');
    }
    await adjustReservedStock(
      tx,
      shopId,
      currentOrder.items.map((item) => ({ productId: item.productId, quantity: -item.quantity })),
    );
    return tx.customerOrder.update({
      where: { id: orderId },
      data: {},
      include: orderInclude,
    });
  });
  void emitNotificationEvent({
    orderId,
    type: NotificationType.ORDER_REJECTED,
    title: 'Order rejected',
    message: 'Your order was rejected by the shop.',
    recipientUserIds: [order.customerId],
    emailRecipientIds: [order.customerId],
  });
  return order;
}

export async function startPreparation(user: AuthenticatedUser, shopId: string, orderId: string) {
  return transitionShopOrder(user, shopId, orderId, OrderStatus.ACCEPTED, {
    status: OrderStatus.PREPARING,
    preparationStartedAt: new Date(),
  });
}

export async function markReady(user: AuthenticatedUser, shopId: string, orderId: string) {
  await requireShopAccess(user, shopId);
  const prisma = getPrisma();
  const order = await prisma.customerOrder.findFirst({
    where: { id: orderId, shopId },
  });
  if (!order) throw new NotFoundError('Order not found in this shop');
  if (order.status !== OrderStatus.PREPARING) {
    throw new ConflictError(`Cannot mark order ready from status ${order.status}`);
  }
  const pendingChange = await prisma.orderChangeRequest.findFirst({
    where: { orderId, status: OrderChangeStatus.PENDING },
  });
  if (pendingChange) {
    throw new ConflictError('The order has a pending customer change request');
  }
  const updated = await prisma.customerOrder.updateMany({
    where: {
      id: orderId,
      shopId,
      status: OrderStatus.PREPARING,
      updatedAt: order.updatedAt,
    },
    data: { status: OrderStatus.READY_FOR_PICKUP, readyAt: new Date() },
  });
  if (updated.count !== 1) {
    throw new ConflictError('The order changed before it could be marked ready');
  }
  const readyOrder = await prisma.customerOrder.update({
    where: { id: orderId },
    data: {},
    include: orderInclude,
  });
  void emitNotificationEvent({
    orderId,
    type: NotificationType.ORDER_READY,
    title: 'Order ready for pickup',
    message: 'Your order is ready for pickup.',
    recipientUserIds: [readyOrder.customerId],
    emailRecipientIds: [readyOrder.customerId],
  });
  return readyOrder;
}

export async function createChangeRequest(
  user: AuthenticatedUser,
  shopId: string,
  orderId: string,
  input: CreateChangeRequestInput,
) {
  await requireShopAccess(user, shopId);
  const prisma = getPrisma();

  return prisma.$transaction(async (tx) => {
    const order = await tx.customerOrder.findFirst({
      where: { id: orderId, shopId, status: OrderStatus.PREPARING },
      include: { items: true },
    });
    if (!order) throw new ConflictError('Only preparing orders can receive change requests');

    const pending = await tx.orderChangeRequest.findFirst({
      where: { orderId, status: OrderChangeStatus.PENDING },
    });
    if (pending) throw new ConflictError('A change request is already awaiting customer response');

    const uniqueIds = new Set(input.orderItemIds);
    if (uniqueIds.size !== input.orderItemIds.length) {
      throw new UnprocessableEntityError('Duplicate order items are not allowed');
    }

    const affectedItems = order.items.filter((item) => uniqueIds.has(item.id));
    if (affectedItems.length !== uniqueIds.size) {
      throw new NotFoundError('One or more order items were not found');
    }

    return tx.orderChangeRequest.create({
      data: {
        orderId,
        requestedById: user.id,
        status: OrderChangeStatus.PENDING,
        ...(input.reason !== undefined && { reason: input.reason }),
        expiresAt: null,
        items: {
          create: affectedItems.map((item) => ({
            orderItemId: item.id,
            productId: item.productId,
            action: OrderChangeAction.REMOVE,
            currentQuantity: item.quantity,
            proposedQuantity: 0,
          })),
        },
      },
      include: { items: true },
    });
  });
}

async function requirePendingChange(customerId: string, changeId: string) {
  const prisma = getPrisma();
  const change = await prisma.orderChangeRequest.findUnique({
    where: { id: changeId },
    include: {
      order: true,
      items: true,
    },
  });
  if (!change) throw new NotFoundError('Change request not found');
  if (change.order.customerId !== customerId) {
    throw new ForbiddenError('This change request belongs to another customer');
  }
  if (change.status !== OrderChangeStatus.PENDING) {
    throw new ConflictError('This change request has already been resolved');
  }
  if (change.order.status !== OrderStatus.PREPARING) {
    throw new ConflictError('The order is no longer awaiting this change');
  }
  return change;
}

export async function approveChangeRequest(
  customerId: string,
  changeId: string,
  input: ChangeResponseInput,
) {
  const prisma = getPrisma();
  const change = await requirePendingChange(customerId, changeId);

  return prisma.$transaction(async (tx) => {
    const pending = await tx.orderChangeRequest.updateMany({
      where: { id: changeId, status: OrderChangeStatus.PENDING },
      data: {
        status: OrderChangeStatus.APPROVED,
        ...(input.responseNote !== undefined && { responseNote: input.responseNote }),
        respondedAt: new Date(),
      },
    });
    if (pending.count !== 1) {
      throw new ConflictError('This change request has already been resolved');
    }
    const removalIds = change.items
      .filter((item) => item.action === OrderChangeAction.REMOVE)
      .map((item) => item.orderItemId)
      .filter((id): id is string => id !== null);

    const removedItems = await tx.orderItem.findMany({
      where: { id: { in: removalIds }, orderId: change.orderId },
    });
    const removed = await tx.orderItem.deleteMany({
      where: { id: { in: removalIds }, orderId: change.orderId },
    });
    if (removed.count !== removalIds.length) {
      throw new ConflictError('One or more order items have already been changed');
    }
    await adjustReservedStock(
      tx,
      change.order.shopId,
      removedItems.map((item) => ({ productId: item.productId, quantity: -item.quantity })),
    );

    const remainingItems = await tx.orderItem.findMany({
      where: { orderId: change.orderId },
    });
    const totalCents = remainingItems.reduce(
      (total, item) => total + decimalToCents(item.unitPriceSnapshot.toString()) * item.quantity,
      0,
    );
    const total = centsToDecimal(totalCents);

    await tx.customerOrder.update({
      where: { id: change.orderId },
      data: { subtotal: total, total },
    });
    return tx.customerOrder.findUnique({
      where: { id: change.orderId },
      include: orderInclude,
    });
  });
}

export async function declineChangeRequest(
  customerId: string,
  changeId: string,
  input: ChangeResponseInput,
) {
  const prisma = getPrisma();
  const change = await requirePendingChange(customerId, changeId);

  return prisma.$transaction(async (tx) => {
    const pending = await tx.orderChangeRequest.updateMany({
      where: { id: changeId, status: OrderChangeStatus.PENDING },
      data: {
        status: OrderChangeStatus.REJECTED,
        ...(input.responseNote !== undefined && { responseNote: input.responseNote }),
        respondedAt: new Date(),
      },
    });
    if (pending.count !== 1) {
      throw new ConflictError('This change request has already been resolved');
    }
    const orderBeforeCancellation = await tx.customerOrder.findFirst({
      where: { id: change.orderId, status: OrderStatus.PREPARING },
      include: { items: true },
    });
    if (!orderBeforeCancellation) {
      throw new ConflictError('The order is no longer awaiting this change');
    }
    const cancelled = await tx.customerOrder.updateMany({
      where: { id: change.orderId, status: OrderStatus.PREPARING },
      data: { status: OrderStatus.CANCELLED, cancelledAt: new Date() },
    });
    if (cancelled.count !== 1) {
      throw new ConflictError('The order is no longer awaiting this change');
    }
    await adjustReservedStock(
      tx,
      change.order.shopId,
      orderBeforeCancellation.items.map((item) => ({
        productId: item.productId,
        quantity: -item.quantity,
      })),
    );
    const order = await tx.customerOrder.update({
      where: { id: change.orderId },
      data: {},
      include: orderInclude,
    });
    return { order, resolution: 'CANCELLED' as const };
  });
}
