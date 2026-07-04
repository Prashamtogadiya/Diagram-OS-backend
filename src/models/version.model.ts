/**
 * Board version snapshot — full copy of the scene at a point in time.
 * Created manually ("Save version") and automatically before restores.
 */
import { Schema, model, type Document, type Types } from 'mongoose';
import type { CanvasElement } from '../types';

export interface IVersion extends Document<Types.ObjectId> {
  board: Types.ObjectId;
  author: Types.ObjectId;
  label: string;
  elements: CanvasElement[];
  elementCount: number;
  createdAt: Date;
}

const versionSchema = new Schema<IVersion>(
  {
    board: { type: Schema.Types.ObjectId, ref: 'Board', required: true, index: true },
    author: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    label: { type: String, required: true, maxlength: 120 },
    elements: { type: [{ type: Schema.Types.Mixed }], default: [] },
    elementCount: { type: Number, default: 0 },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export const Version = model<IVersion>('Version', versionSchema);
