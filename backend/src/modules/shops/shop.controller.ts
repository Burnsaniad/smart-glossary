import type { NextFunction, Request, Response } from 'express';
import { successResponse } from '../../lib/response.js';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import {
  assignStaffSchema,
  createShopSchema,
  rejectShopSchema,
  updateShopSchema,
} from './shop.schemas.js';
import {
  approveShop,
  assignStaff,
  getShop,
  listApprovedShops,
  listAllShops,
  listMyShops,
  listPendingShops,
  listStaff,
  registerShop,
  rejectShop,
  removeStaff,
  updateShop,
  getMyApplication,
  getShopApplication,
} from './shop.service.js';

function authUser(res: Response): AuthenticatedUser {
  return res.locals.authUser as AuthenticatedUser;
}

export async function register(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const raw = req.body as Record<string, unknown>;
    let operatingDays: string[] | undefined;
    if (typeof raw.operatingDays === 'string') {
      try {
        const parsed = JSON.parse(raw.operatingDays) as unknown;
        if (Array.isArray(parsed))
          operatingDays = parsed.filter((item) => typeof item === 'string');
      } catch {
        operatingDays = undefined;
      }
    }
    const input = createShopSchema.parse({
      ...raw,
      email: typeof raw.email === 'string' && raw.email ? raw.email : undefined,
      website: typeof raw.website === 'string' && raw.website ? raw.website : undefined,
      latitude: typeof raw.latitude === 'string' && raw.latitude ? raw.latitude : undefined,
      longitude: typeof raw.longitude === 'string' && raw.longitude ? raw.longitude : undefined,
      pickupAvailable:
        typeof raw.pickupAvailable === 'string'
          ? raw.pickupAvailable === 'true'
          : raw.pickupAvailable,
      termsAccepted:
        raw.termsAccepted === true || raw.termsAccepted === 'true' || raw.termsAccepted === 'on',
      ...(operatingDays && { operatingDays }),
    });
    const files = req.files as
      | {
          logo?: Express.Multer.File[];
          coverImage?: Express.Multer.File[];
          businessLicense?: Express.Multer.File[];
          identityDocument?: Express.Multer.File[];
        }
      | undefined;
    const shop = await registerShop(authUser(res).id, input, files);
    res.status(201).json(successResponse({ shop }));
  } catch (error: unknown) {
    next(error);
  }
}

export async function list(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const shops = await listApprovedShops();
    res.status(200).json(successResponse({ shops }));
  } catch (error: unknown) {
    next(error);
  }
}

export async function mine(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = authUser(res);
    const shops = await listMyShops(user.id, user.role);
    res.status(200).json(successResponse({ shops }));
  } catch (error: unknown) {
    next(error);
  }
}

export async function myApplication(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const shop = await getMyApplication(authUser(res).id);
    res.status(200).json(successResponse({ shop }));
  } catch (error: unknown) {
    next(error);
  }
}

export async function application(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const shopId = req.params.shopId;
    if (typeof shopId !== 'string') throw new Error('Shop application id is required');
    const shop = await getShopApplication(shopId);
    res.status(200).json(successResponse({ shop }));
  } catch (error: unknown) {
    next(error);
  }
}

export async function get(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const shopId = req.params.shopId;
    if (typeof shopId !== 'string') throw new Error('Shop id is required');
    const shop = await getShop(shopId);
    res.status(200).json(successResponse({ shop }));
  } catch (error: unknown) {
    next(error);
  }
}

export async function update(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const shopId = req.params.shopId;
    if (typeof shopId !== 'string') throw new Error('Shop id is required');
    const input = updateShopSchema.parse(req.body);
    const shop = await updateShop(authUser(res).id, shopId, input);
    res.status(200).json(successResponse({ shop }));
  } catch (error: unknown) {
    next(error);
  }
}

export async function pending(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const shops = await listPendingShops();
    res.status(200).json(successResponse({ shops }));
  } catch (error: unknown) {
    next(error);
  }
}

export async function listAll(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const shops = await listAllShops();
    res.status(200).json(successResponse({ shops }));
  } catch (error: unknown) {
    next(error);
  }
}

export async function approve(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const shopId = req.params.shopId;
    if (typeof shopId !== 'string') throw new Error('Shop id is required');
    const shop = await approveShop(authUser(res).id, shopId);
    res.status(200).json(successResponse({ shop }));
  } catch (error: unknown) {
    next(error);
  }
}

export async function reject(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const shopId = req.params.shopId;
    if (typeof shopId !== 'string') throw new Error('Shop id is required');
    const input = rejectShopSchema.parse(req.body);
    const shop = await rejectShop(authUser(res).id, shopId, input);
    res.status(200).json(successResponse({ shop }));
  } catch (error: unknown) {
    next(error);
  }
}

export async function addStaff(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const shopId = req.params.shopId;
    if (typeof shopId !== 'string') throw new Error('Shop id is required');
    const input = assignStaffSchema.parse(req.body);
    const membership = await assignStaff(authUser(res).id, shopId, input);
    res.status(201).json(successResponse({ membership }));
  } catch (error: unknown) {
    next(error);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const shopId = req.params.shopId;
    const staffUserId = req.params.staffUserId;
    if (typeof shopId !== 'string' || typeof staffUserId !== 'string') {
      throw new Error('Shop and staff user ids are required');
    }
    await removeStaff(authUser(res).id, shopId, staffUserId);
    res.status(200).json(successResponse({ removed: true }));
  } catch (error: unknown) {
    next(error);
  }
}

export async function staff(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const shopId = req.params.shopId;
    if (typeof shopId !== 'string') throw new Error('Shop id is required');
    const memberships = await listStaff(authUser(res).id, shopId);
    res.status(200).json(successResponse({ staff: memberships }));
  } catch (error: unknown) {
    next(error);
  }
}
