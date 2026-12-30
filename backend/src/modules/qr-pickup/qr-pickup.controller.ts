import type { NextFunction, Request, Response } from 'express';
import { successResponse } from '../../lib/response.js';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import { verifyPickupSchema } from './qr-pickup.schemas.js';
import {
  getCustomerQrPickup,
  replaceCustomerQrPickup,
  replaceQrPickup,
  verifyQrPickup,
} from './qr-pickup.service.js';

function authUser(res: Response): AuthenticatedUser {
  return res.locals.authUser as AuthenticatedUser;
}

function pathId(req: Request, name: string): string {
  const value = req.params[name];
  if (typeof value !== 'string') throw new Error(`${name} is required`);
  return value;
}

export async function customerQrPickup(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await getCustomerQrPickup(authUser(res).id, pathId(req, 'orderId'));
    res.status(200).json(successResponse(result));
  } catch (error: unknown) {
    next(error);
  }
}

export async function replace(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await replaceQrPickup(
      authUser(res),
      pathId(req, 'shopId'),
      pathId(req, 'orderId'),
    );
    res.status(200).json(successResponse(result));
  } catch (error: unknown) {
    next(error);
  }
}

export async function customerReplace(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await replaceCustomerQrPickup(authUser(res).id, pathId(req, 'orderId'));
    res.status(200).json(successResponse(result));
  } catch (error: unknown) {
    next(error);
  }
}

export async function verify(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await verifyQrPickup(
      authUser(res),
      pathId(req, 'shopId'),
      verifyPickupSchema.parse(req.body),
    );
    res.status(200).json(successResponse(result));
  } catch (error: unknown) {
    next(error);
  }
}
