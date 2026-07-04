/**
 * Notification HTTP layer.
 */
import type { Response } from 'express';
import { notificationService } from '../services/notification.service';
import { catchAsync } from '../utils/catchAsync';
import type { AuthRequest } from '../types';

export const notificationController = {
  list: catchAsync(async (req: AuthRequest, res: Response) => {
    const userId = req.userId as string;
    const [items, unread] = await Promise.all([
      notificationService.list(userId),
      notificationService.unreadCount(userId),
    ]);
    res.json({ success: true, data: { items, unread } });
  }),

  markAllRead: catchAsync(async (req: AuthRequest, res: Response) => {
    await notificationService.markAllRead(req.userId as string);
    res.json({ success: true, data: null });
  }),
};
