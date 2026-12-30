import { Router } from 'express';
import { requireAuthentication, requireRoles } from '../auth/auth.middleware.js';
import { UserRole } from '../../generated/prisma/index.js';
import { confirm } from './payment.controller.js';

export const paymentRouter = Router();

paymentRouter.post(
  '/shops/:shopId/orders/:orderId/payment/confirm',
  requireAuthentication(),
  requireRoles(UserRole.SHOP_OWNER, UserRole.SHOP_STAFF),
  confirm,
);
