import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { errorHandler } from './errorHandler.js';

describe('errorHandler', () => {
  it('returns a clear migration message instead of exposing Prisma details', async () => {
    const app = express();
    app.get('/missing-column', (_req, _res, next) => {
      next(
        Object.assign(
          new Error('Invalid findMany() invocation; products.imageUrl does not exist'),
          { code: 'P2022' },
        ),
      );
    });
    app.use(errorHandler);

    const response = await request(app).get('/missing-column');

    expect(response.status).toBe(503);
    expect(response.body.error).toEqual({
      message:
        'The database schema is out of date. Apply pending migrations, then refresh the page.',
      code: 'DATABASE_SCHEMA_OUT_OF_DATE',
    });
    expect(response.text).not.toContain('products.imageUrl');
  });
});
