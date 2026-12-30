/**
 * Environment configuration with Zod validation.
 *
 * All required env vars are defined here. The server will fail fast
 * with a readable error if a required variable is missing or malformed,
 * rather than crashing with an obscure runtime error later.
 *
 * DATABASE_URL is optional outside production so the server can still
 * start and serve non-DB routes (e.g. health check) without a live DB.
 */

import { z } from 'zod';
import dotenv from 'dotenv';

dotenv.config();

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),

    /* DB is optional in development/test, but is required in production below. */
    DATABASE_URL: z.url().optional().or(z.literal('')),

    /* Auth */
    JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 characters'),
    JWT_EXPIRES_IN: z.string().default('15m'),

    /* CORS */
    CORS_ORIGINS: z.string().default('http://localhost:3000'),

    /* Cookies */
    COOKIE_SECRET: z.string().min(16, 'COOKIE_SECRET must be at least 16 characters'),

    /* Rate limiting */
    AUTH_RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(20),
    SENSITIVE_RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(20),

    /* Logging */
    MORGAN_FORMAT: z.enum(['combined', 'dev', 'tiny', 'short', 'common']).default('dev'),

    /* Email */
    RESEND_API_KEY: z.string().optional(),
    RESEND_FROM_EMAIL: z.string().default('Smart Grocery Planner <onboarding@resend.dev>'),

    /* Cloudinary is optional until a product image upload is requested. */
    CLOUDINARY_URL: z.string().default(''),
    CLOUDINARY_CLOUD_NAME: z.string().default(''),
    CLOUDINARY_API_KEY: z.string().default(''),
    CLOUDINARY_API_SECRET: z.string().default(''),
  })
  .superRefine((config, context) => {
    if (config.NODE_ENV !== 'production') return;

    if (!config.DATABASE_URL) {
      context.addIssue({
        code: 'custom',
        path: ['DATABASE_URL'],
        message: 'DATABASE_URL is required in production',
      });
    }

    if (!process.env.CORS_ORIGINS?.split(',').some((origin) => origin.trim())) {
      context.addIssue({
        code: 'custom',
        path: ['CORS_ORIGINS'],
        message: 'Set CORS_ORIGINS to the deployed frontend origin(s) in production',
      });
    }
  });

function parseEnv() {
  const result = envSchema.safeParse(process.env);

  if (!result.success) {
    const formatted = result.error.issues
      .map((issue) => `  ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    // Using process.stderr directly here because logger depends on env
    process.stderr.write(`\n[env] Invalid environment variables:\n${formatted}\n\n`);
    process.exit(1);
  }

  return result.data;
}

export const env = parseEnv();

/** Parsed CORS_ORIGINS as an array */
export const corsOrigins = env.CORS_ORIGINS.split(',')
  .map((o) => o.trim())
  .filter(Boolean);

/** Whether the database URL is configured */
export const isDatabaseConfigured =
  typeof env.DATABASE_URL === 'string' && env.DATABASE_URL.length > 0;
