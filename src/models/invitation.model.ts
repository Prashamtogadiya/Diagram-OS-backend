/**
 * Pending board invitation, addressed by email so non-registered users
 * can be invited. Accepting one adds the user to `board.members`.
 */
import { Schema, model, type Document, type Types } from 'mongoose';
import type { BoardRole } from '../types';

export interface IInvitation extends Document<Types.ObjectId> {
  board: Types.ObjectId;
  invitedBy: Types.ObjectId;
  email: string;
  role: Exclude<BoardRole, 'owner'>;
  status: 'pending' | 'accepted' | 'declined';
  createdAt: Date;
}

const invitationSchema = new Schema<IInvitation>(
  {
    board: { type: Schema.Types.ObjectId, ref: 'Board', required: true, index: true },
    invitedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    email: { type: String, required: true, lowercase: true, index: true },
    role: { type: String, enum: ['editor', 'viewer'], default: 'editor' },
    status: { type: String, enum: ['pending', 'accepted', 'declined'], default: 'pending' },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

invitationSchema.index({ board: 1, email: 1 }, { unique: true });

export const Invitation = model<IInvitation>('Invitation', invitationSchema);
