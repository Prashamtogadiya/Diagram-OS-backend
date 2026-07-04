/**
 * Notification feed operations.
 */
import { notificationRepository } from '../repositories/notification.repository';
import type { INotification } from '../models/notification.model';

export const notificationService = {
  list(userId: string): Promise<INotification[]> {
    return notificationRepository.listForUser(userId);
  },

  unreadCount(userId: string): Promise<number> {
    return notificationRepository.count({ recipient: userId, isRead: false });
  },

  async markAllRead(userId: string): Promise<void> {
    await notificationRepository.markAllRead(userId);
  },
};
