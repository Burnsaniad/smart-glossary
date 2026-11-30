import { Router } from 'express';
import { requireAuthentication, requireRoles } from '../auth/auth.middleware.js';
import { UserRole } from '../../generated/prisma/index.js';
import { customerQrPickup, customerReplace, replace, verify } from './qr-pickup.controller.js';

export const qrPickupRouter = Router();

qrPickupRouter.get(
  '/orders/:orderId/qr',
  requireAuthentication(),
  requireRoles(UserRole.CUSTOMER),
  customerQrPickup,
);
qrPickupRouter.post(
  '/orders/:orderId/qr/replace',
  requireAuthentication(),
  requireRoles(UserRole.CUSTOMER),
  customerReplace,
);

export const shopQrPickupRouter = Router();

shopQrPickupRouter.post(
  '/shops/:shopId/orders/:orderId/qr/replace',
  requireAuthentication(),
  requireRoles(UserRole.SHOP_OWNER, UserRole.SHOP_STAFF),
  replace,
);
shopQrPickupRouter.post(
  '/shops/:shopId/qr/verify',
  requireAuthentication(),
  requireRoles(UserRole.SHOP_OWNER, UserRole.SHOP_STAFF),
  verify,
);
