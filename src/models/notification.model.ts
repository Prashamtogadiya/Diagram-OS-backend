/**
 * In-app notification (mention, comment, invite, board share).
 */
import { Schema, model, type Document, type Types } from 'mongoose';

export type NotificationKind = 'mention' | 'comment' | 'invite' | 'share';

export interface INotification extends Document<Types.ObjectId> {
  recipient: Types.ObjectId;
  actor: Types.ObjectId;
  kind: NotificationKind;
  board?: Types.ObjectId;
  message: string;
  isRead: boolean;
  createdAt: Date;
}

const notificationSchema = new Schema<INotification>(
  {
    recipient: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    actor: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    kind: { type: String, enum: ['mention', 'comment', 'invite', 'share'], required: true },
    board: { type: Schema.Types.ObjectId, ref: 'Board' },
    message: { type: String, required: true, maxlength: 300 },
    isRead: { type: Boolean, default: false },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export const Notification = model<INotification>('Notification', notificationSchema);
