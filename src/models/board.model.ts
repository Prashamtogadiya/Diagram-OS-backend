/**
 * Board — the top-level workspace document. Elements live in their own
 * collection (see element.model) so large scenes never bloat this doc.
 * Members carry per-board roles; activity is a capped audit trail.
 */
import { Schema, model, type Document, type Types } from 'mongoose';
import type { BoardRole } from '../types';

export interface IBoardMember {
  user: Types.ObjectId;
  role: BoardRole;
}

export interface IActivity {
  user: Types.ObjectId;
  action: string;
  at: Date;
}

export interface IBoard extends Document<Types.ObjectId> {
  name: string;
  description?: string;
  owner: Types.ObjectId;
  members: IBoardMember[];
  folder?: string;
  tags: string[];
  starredBy: Types.ObjectId[];
  isArchived: boolean;
  isLocked: boolean;
  thumbnailUrl?: string;
  activity: IActivity[];
  createdAt: Date;
  updatedAt: Date;
}

const memberSchema = new Schema<IBoardMember>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    role: { type: String, enum: ['owner', 'editor', 'viewer'], required: true },
  },
  { _id: false },
);

const activitySchema = new Schema<IActivity>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    action: { type: String, required: true },
    at: { type: Date, default: Date.now },
  },
  { _id: false },
);

const boardSchema = new Schema<IBoard>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, maxlength: 500 },
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    members: { type: [memberSchema], default: [] },
    folder: { type: String, trim: true, maxlength: 80 },
    tags: { type: [String], default: [] },
    starredBy: { type: [Schema.Types.ObjectId], ref: 'User', default: [] },
    isArchived: { type: Boolean, default: false },
    isLocked: { type: Boolean, default: false },
    thumbnailUrl: { type: String },
    activity: { type: [activitySchema], default: [] },
  },
  { timestamps: true },
);

boardSchema.index({ 'members.user': 1 });
boardSchema.index({ name: 'text', tags: 'text' });

export const Board = model<IBoard>('Board', boardSchema);
