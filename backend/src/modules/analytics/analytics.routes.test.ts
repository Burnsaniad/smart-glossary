import express from 'express';
import jwt from 'jsonwebtoken';
import supertest from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { env } from '../../config/env.js';
import { UserRole, UserStatus } from '../../generated/prisma/index.js';
import { errorHandler } from '../../middlewares/errorHandler.js';
import { analyticsRouter } from './analytics.routes.js';

const mocks = vi.hoisted(() => ({
  userFindUnique: vi.fn(),
  shopFindUnique: vi.fn(),
  customerOrderCount: vi.fn(),
  customerOrderAggregate: vi.fn(),
  customerOrderGroupBy: vi.fn(),
  customerOrderFindMany: vi.fn(),
  orderItemGroupBy: vi.fn(),
  orderItemFindMany: vi.fn(),
  categoryFindMany: vi.fn(),
  userFindMany: vi.fn(),
}));

vi.mock('../../lib/db.js', () => ({
  getPrisma: () => ({
    user: {
      findUnique: mocks.userFindUnique,
      findMany: mocks.userFindMany,
    },
    shop: { findUnique: mocks.shopFindUnique },
    customerOrder: {
      count: mocks.customerOrderCount,
      aggregate: mocks.customerOrderAggregate,
      groupBy: mocks.customerOrderGroupBy,
      findMany: mocks.customerOrderFindMany,
    },
    orderItem: {
      groupBy: mocks.orderItemGroupBy,
      findMany: mocks.orderItemFindMany,
    },
    category: { findMany: mocks.categoryFindMany },
  }),
}));

function createTestApp() {
  const app = express();
  app.use('/api/v1/analytics', analyticsRouter);
  app.use(errorHandler);
  return app;
}

function bearerToken(userId: string, role: UserRole): string {
  const payload: Record<string, unknown> = {
    sub: userId,
    role,
    status: UserStatus.ACTIVE,
  };
  return jwt.sign(payload, env.JWT_SECRET, { expiresIn: '15m' });
}

describe('analytics authorization', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('blocks shop staff from owner-only analytics', async () => {
    mocks.userFindUnique.mockResolvedValue({
      id: 'staff-1',
      name: 'Staff',
      email: 'staff@example.com',
      phone: null,
      role: UserRole.SHOP_STAFF,
      status: UserStatus.ACTIVE,
    });

    const response = await supertest(createTestApp())
      .get('/api/v1/analytics/shops/shop-1')
      .set('Authorization', `Bearer ${bearerToken('staff-1', UserRole.SHOP_STAFF)}`);

    expect(response.status).toBe(403);
    expect(mocks.shopFindUnique).not.toHaveBeenCalled();
    expect(mocks.customerOrderCount).not.toHaveBeenCalled();
  });

  it('blocks owners from retrieving another owner’s shop analytics', async () => {
    mocks.userFindUnique.mockResolvedValue({
      id: 'owner-1',
      name: 'Owner',
      email: 'owner@example.com',
      phone: null,
      role: UserRole.SHOP_OWNER,
      status: UserStatus.ACTIVE,
    });
    mocks.shopFindUnique.mockResolvedValue({ ownerId: 'owner-2' });

    const response = await supertest(createTestApp())
      .get('/api/v1/analytics/shops/shop-2')
      .set('Authorization', `Bearer ${bearerToken('owner-1', UserRole.SHOP_OWNER)}`);

    expect(response.status).toBe(403);
    expect(mocks.customerOrderCount).not.toHaveBeenCalled();
  });

  it('blocks customer identities from shop analytics', async () => {
    mocks.userFindUnique.mockResolvedValue({
      id: 'customer-1',
      name: 'Customer',
      email: 'customer@example.com',
      phone: null,
      role: UserRole.CUSTOMER,
      status: UserStatus.ACTIVE,
    });

    const response = await supertest(createTestApp())
      .get('/api/v1/analytics/shops/shop-1')
      .set('Authorization', `Bearer ${bearerToken('customer-1', UserRole.CUSTOMER)}`);

    expect(response.status).toBe(403);
    expect(mocks.shopFindUnique).not.toHaveBeenCalled();
  });

  it('blocks shop staff from customer analytics', async () => {
    mocks.userFindUnique.mockResolvedValue({
      id: 'staff-1',
      name: 'Staff',
      email: 'staff@example.com',
      phone: null,
      role: UserRole.SHOP_STAFF,
      status: UserStatus.ACTIVE,
    });

    const response = await supertest(createTestApp())
      .get('/api/v1/analytics/customer')
      .set('Authorization', `Bearer ${bearerToken('staff-1', UserRole.SHOP_STAFF)}`);

    expect(response.status).toBe(403);
    expect(mocks.customerOrderCount).not.toHaveBeenCalled();
  });
});
