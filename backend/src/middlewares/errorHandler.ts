/**
 * Centralised error-handling middleware.
 *
 * Must be registered as the LAST middleware in app.ts (after all routes).
 * Converts AppError instances into consistent JSON responses.
 * Hides internal details (stack traces, Prisma internals) in production.
 */

import { type Request, type Response, type NextFunction } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../lib/errors.js';
import { errorResponse } from '../lib/response.js';
import { env } from '../config/env.js';

function hasPrismaCode(error: unknown, codes: string[]): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof error.code === 'string' &&
    codes.includes(error.code)
  );
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  /* ── Zod validation errors ─────────────────────────────────────── */
  if (err instanceof ZodError) {
    const issues = err.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    }));
    res.status(422).json(errorResponse('Validation failed', { code: 'VALIDATION_ERROR', issues }));
    return;
  }

  if (hasPrismaCode(err, ['P2021', 'P2022'])) {
    process.stderr.write('[error] Database schema is missing a required table or column.\n');
    res
      .status(503)
      .json(
        errorResponse(
          'The database schema is out of date. Apply pending migrations, then refresh the page.',
          { code: 'DATABASE_SCHEMA_OUT_OF_DATE' },
        ),
      );
    return;
  }

  /* ── Known operational errors ──────────────────────────────────── */
  if (err instanceof AppError) {
    res.status(err.statusCode).json(errorResponse(err.message));
    return;
  }

  /* ── Unknown / programming errors ─────────────────────────────── */
  const isDev = env.NODE_ENV === 'development';
  const message = isDev && err instanceof Error ? err.message : 'Internal server error';

  // Log the full error server-side only
  if (err instanceof Error) {
    process.stderr.write(`[error] Unhandled error: ${err.stack ?? err.message}\n`);
  } else {
    process.stderr.write(`[error] Unknown error thrown: ${String(err)}\n`);
  }

  res.status(500).json(errorResponse(message));
}
