/**
 * Canvas element — one document per shape on a board. The `style` and
 * `data` blobs are client-defined; the server only enforces the envelope
 * (ids, geometry, board ownership) so new element types need no migration.
 */
import { Schema, model, type Document, type Types } from 'mongoose';
import type { ElementType } from '../types';

export interface IElement extends Document<Types.ObjectId> {
  board: Types.ObjectId;
  elementId: string;
  type: ElementType;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  zIndex: number;
  opacity: number;
  locked: boolean;
  groupId?: string;
  style: Record<string, unknown>;
  data: Record<string, unknown>;
  updatedAt: Date;
}

const elementSchema = new Schema<IElement>(
  {
    board: { type: Schema.Types.ObjectId, ref: 'Board', required: true, index: true },
    elementId: { type: String, required: true },
    type: { type: String, required: true },
    x: { type: Number, required: true },
    y: { type: Number, required: true },
    width: { type: Number, default: 0 },
    height: { type: Number, default: 0 },
    rotation: { type: Number, default: 0 },
    zIndex: { type: Number, default: 0 },
    opacity: { type: Number, default: 1 },
    locked: { type: Boolean, default: false },
    groupId: { type: String },
    style: { type: Schema.Types.Mixed, default: {} },
    data: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true },
);

elementSchema.index({ board: 1, elementId: 1 }, { unique: true });

export const Element = model<IElement>('Element', elementSchema);
