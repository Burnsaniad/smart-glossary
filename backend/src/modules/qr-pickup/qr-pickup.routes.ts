import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { env } from '../../config/env.js';
import { requireAuthentication, requireRoles } from '../auth/auth.middleware.js';
import { UserRole } from '../../generated/prisma/index.js';
import { customerQrPickup, customerReplace, replace, verify } from './qr-pickup.controller.js';

export const qrPickupLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.SENSITIVE_RATE_LIMIT_MAX,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
});

export const qrPickupRouter = Router();
qrPickupRouter.use('/orders', qrPickupLimiter);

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
shopQrPickupRouter.use('/shops', qrPickupLimiter);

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
