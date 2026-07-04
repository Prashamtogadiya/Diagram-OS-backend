/**
 * Reusable board template — a named scene users can start from.
 * `isPublic` templates appear in the gallery for everyone.
 */
import { Schema, model, type Document, type Types } from 'mongoose';
import type { CanvasElement } from '../types';

export interface ITemplate extends Document<Types.ObjectId> {
  name: string;
  description?: string;
  category: string;
  author?: Types.ObjectId;
  isPublic: boolean;
  elements: CanvasElement[];
  createdAt: Date;
}

const templateSchema = new Schema<ITemplate>(
  {
    name: { type: String, required: true, maxlength: 120 },
    description: { type: String, maxlength: 500 },
    category: { type: String, default: 'general' },
    author: { type: Schema.Types.ObjectId, ref: 'User' },
    isPublic: { type: Boolean, default: false },
    elements: { type: [{ type: Schema.Types.Mixed }], default: [] },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export const Template = model<ITemplate>('Template', templateSchema);
