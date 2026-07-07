/**
 * Comment thread entries. Top-level comments have `parent = null`;
 * replies point at their parent. Optionally anchored to a canvas element,
 * or pinned to a world-space point on the canvas (Miro-style pins) via
 * `x`/`y`.
 */
import { Schema, model, type Document, type Types } from 'mongoose';

export interface IComment extends Document<Types.ObjectId> {
  board: Types.ObjectId;
  author: Types.ObjectId;
  parent?: Types.ObjectId | null;
  elementId?: string;
  /** World-space pin position on the canvas (top-level pins only). */
  x?: number;
  y?: number;
  body: string;
  mentions: Types.ObjectId[];
  isResolved: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const commentSchema = new Schema<IComment>(
  {
    board: { type: Schema.Types.ObjectId, ref: 'Board', required: true, index: true },
    author: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    parent: { type: Schema.Types.ObjectId, ref: 'Comment', default: null },
    elementId: { type: String },
    x: { type: Number },
    y: { type: Number },
    body: { type: String, required: true, maxlength: 2000 },
    mentions: { type: [Schema.Types.ObjectId], ref: 'User', default: [] },
    isResolved: { type: Boolean, default: false },
  },
  { timestamps: true },
);

export const Comment = model<IComment>('Comment', commentSchema);
