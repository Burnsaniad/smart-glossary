import type { NextFunction, Request, Response } from 'express';
import { successResponse } from '../../lib/response.js';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import { confirmCashPayment } from './payment.service.js';

function authUser(res: Response): AuthenticatedUser {
  return res.locals.authUser as AuthenticatedUser;
}

function pathId(req: Request, name: string): string {
  const value = req.params[name];
  if (typeof value !== 'string') throw new Error(`${name} is required`);
  return value;
}

export async function confirm(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await confirmCashPayment(
      authUser(res),
      pathId(req, 'shopId'),
      pathId(req, 'orderId'),
    );
    res.status(200).json(successResponse(result));
  } catch (error: unknown) {
    next(error);
  }
}
