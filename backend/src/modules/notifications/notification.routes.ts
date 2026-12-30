import { Router } from 'express';
import { requireAuthentication } from '../auth/auth.middleware.js';
import { list, markRead } from './notification.controller.js';

export const notificationRouter = Router();

notificationRouter.use(requireAuthentication());
notificationRouter.get('/', list);
notificationRouter.patch('/:notificationId/read', markRead);
