import type { NextFunction, Request, Response } from 'express';
import { BadRequestError } from '../../lib/errors.js';
import { successResponse } from '../../lib/response.js';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import { analyticsQuerySchema } from './analytics.schemas.js';
import { getCustomerAnalytics, getShopAnalytics } from './analytics.service.js';

function authUser(res: Response): AuthenticatedUser {
  return res.locals.authUser as AuthenticatedUser;
}

export async function customerAnalytics(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { period } = analyticsQuerySchema.parse(req.query);
    const result = await getCustomerAnalytics(authUser(res).id, period);
    res.status(200).json(successResponse(result));
  } catch (error: unknown) {
    next(error);
  }
}

export async function shopAnalytics(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { period } = analyticsQuerySchema.parse(req.query);
    const shopId = req.params.shopId;
    if (typeof shopId !== 'string') throw new BadRequestError('Shop ID is required');
    const result = await getShopAnalytics(authUser(res).id, shopId, period);
    res.status(200).json(successResponse(result));
  } catch (error: unknown) {
    next(error);
  }
}
