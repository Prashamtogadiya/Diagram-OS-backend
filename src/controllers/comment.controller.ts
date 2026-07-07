/**
 * Comment HTTP layer.
 */
import type { Response } from 'express';
import { commentService } from '../services/comment.service';
import { catchAsync } from '../utils/catchAsync';
import type { AuthRequest } from '../types';

const uid = (req: AuthRequest): string => req.userId as string;

export const commentController = {
  list: catchAsync(async (req: AuthRequest, res: Response) => {
    res.json({ success: true, data: await commentService.list(req.params.boardId, uid(req)) });
  }),

  create: catchAsync(async (req: AuthRequest, res: Response) => {
    const { body, parent, elementId, x, y, mentions } = req.body;
    const data = await commentService.create(req.params.boardId, uid(req), {
      body,
      parent,
      elementId,
      x,
      y,
      mentions,
    });
    res.status(201).json({ success: true, data });
  }),

  move: catchAsync(async (req: AuthRequest, res: Response) => {
    const data = await commentService.move(
      req.params.boardId,
      uid(req),
      req.params.commentId,
      Number(req.body.x),
      Number(req.body.y),
    );
    res.json({ success: true, data });
  }),

  resolve: catchAsync(async (req: AuthRequest, res: Response) => {
    const data = await commentService.setResolved(
      req.params.boardId,
      uid(req),
      req.params.commentId,
      Boolean(req.body.isResolved),
    );
    res.json({ success: true, data });
  }),

  remove: catchAsync(async (req: AuthRequest, res: Response) => {
    await commentService.remove(req.params.boardId, uid(req), req.params.commentId);
    res.json({ success: true, data: null });
  }),
};
