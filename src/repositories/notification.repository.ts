/**
 * Notification data access.
 */
import { BaseRepository } from './base.repository';
import { Notification, type INotification } from '../models/notification.model';

class NotificationRepository extends BaseRepository<INotification> {
  constructor() {
    super(Notification);
  }

  listForUser(userId: string): Promise<INotification[]> {
    return Notification.find({ recipient: userId })
      .populate('actor', 'name avatarUrl')
      .sort({ createdAt: -1 })
      .limit(50)
      .exec();
  }

  async markAllRead(userId: string): Promise<void> {
    await Notification.updateMany({ recipient: userId, isRead: false }, { isRead: true }).exec();
  }
}

export const notificationRepository = new NotificationRepository();
