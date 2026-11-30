import { z } from 'zod';

export const verifyPickupSchema = z
  .object({
    token: z.string().trim().min(1).optional(),
    orderId: z.string().trim().min(1).optional(),
  })
  .refine(
    (value) =>
      (value.token !== undefined && value.orderId === undefined) ||
      (value.token === undefined && value.orderId !== undefined),
    'Provide exactly one of token or orderId',
  );

export type VerifyPickupInput = z.infer<typeof verifyPickupSchema>;
