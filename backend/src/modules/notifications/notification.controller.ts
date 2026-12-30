import type { NextFunction, Request, Response } from 'express';
import { successResponse } from '../../lib/response.js';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import { listNotifications, markNotificationRead } from './notification.service.js';

function authUser(res: Response): AuthenticatedUser {
  return res.locals.authUser as AuthenticatedUser;
}

function pathId(req: Request, name: string): string {
  const value = req.params[name];
  if (typeof value !== 'string') throw new Error(`${name} is required`);
  return value;
}

export async function list(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const notifications = await listNotifications(authUser(res));
    res.status(200).json(successResponse({ notifications }));
  } catch (error: unknown) {
    next(error);
  }
}

export async function markRead(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const notification = await markNotificationRead(authUser(res), pathId(req, 'notificationId'));
    res.status(200).json(successResponse({ notification }));
  } catch (error: unknown) {
    next(error);
  }
}
