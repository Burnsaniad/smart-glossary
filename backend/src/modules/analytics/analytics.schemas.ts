import { z } from 'zod';

export const analyticsQuerySchema = z.object({
  period: z.enum(['THIS_MONTH', 'LAST_MONTH', 'LAST_3_MONTHS', 'ALL_TIME']).default('THIS_MONTH'),
});

export type AnalyticsPeriod = z.infer<typeof analyticsQuerySchema>['period'];
