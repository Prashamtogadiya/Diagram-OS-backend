/**
 * /api/notifications — in-app notification feed.
 */
import { Router } from 'express';
import { notificationController } from '../controllers/notification.controller';
import { requireAuth } from '../middlewares/auth.middleware';

export const notificationRoutes = Router();

notificationRoutes.use(requireAuth);

notificationRoutes.get('/', notificationController.list);
notificationRoutes.post('/read-all', notificationController.markAllRead);
