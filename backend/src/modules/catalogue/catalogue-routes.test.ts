import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../auth/auth.middleware.js', () => ({
  requireAuthentication:
    () => (req: express.Request, res: express.Response, next: express.NextFunction) => {
      res.locals.authUser = { id: 'user-1', role: req.header('x-role') ?? 'CUSTOMER' };
      next();
    },
  requireRoles:
    (...roles: string[]) =>
    (_req: express.Request, res: express.Response, next: express.NextFunction) => {
      const role = res.locals.authUser?.role;
      if (typeof role !== 'string' || !roles.includes(role)) {
        res.status(403).json({ success: false, error: { message: 'Forbidden' } });
        return;
      }
      next();
    },
  requireShopAccess:
    () => (_req: express.Request, _res: express.Response, next: express.NextFunction) => {
      next();
    },
}));

import { catalogueRouter } from './catalogue.routes.js';

describe('catalogue image authorization', () => {
  it('rejects unauthorized product image uploads before processing the file', async () => {
    const app = express();
    app.use('/shops', catalogueRouter);
    const response = await request(app)
      .post('/shops/shop-1/products')
      .attach('image', Buffer.from('not an image'), {
        filename: 'invalid.gif',
        contentType: 'image/gif',
      });

    expect(response.status).toBe(403);
    expect(response.body.error.message).toBe('Forbidden');
  });
});
