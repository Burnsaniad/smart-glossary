import { Router } from 'express';
import { UserRole } from '../../generated/prisma/index.js';
import { requireAuthentication, requireRoles, requireShopOwner } from '../auth/auth.middleware.js';
import { customerAnalytics, shopAnalytics } from './analytics.controller.js';

export const analyticsRouter = Router();

analyticsRouter.use(requireAuthentication());
analyticsRouter.get('/customer', requireRoles(UserRole.CUSTOMER), customerAnalytics);
analyticsRouter.get(
  '/shops/:shopId',
  requireRoles(UserRole.SHOP_OWNER),
  requireShopOwner(),
  shopAnalytics,
);
