/**
 * Comment threads: create (with mention notifications), list, resolve,
 * delete. Mentions are user ids supplied by the client mention picker.
 */
import { Types } from 'mongoose';
import { commentRepository } from '../repositories/comment.repository';
import { notificationRepository } from '../repositories/notification.repository';
import { assertAccess } from './board.service';
import { ApiError } from '../utils/apiError';
import type { IComment } from '../models/comment.model';

export const commentService = {
  async list(boardId: string, userId: string): Promise<IComment[]> {
    await assertAccess(boardId, userId);
    return commentRepository.findByBoard(boardId);
  },

  async create(
    boardId: string,
    userId: string,
    input: { body: string; parent?: string; elementId?: string; x?: number; y?: number; mentions?: string[] },
  ): Promise<IComment> {
    const { board } = await assertAccess(boardId, userId);

    // Mention ids come from the client picker; a malformed id would throw
    // a BSONError (500) from `new Types.ObjectId` — drop them instead.
    const mentions = (input.mentions ?? []).filter((id) => Types.ObjectId.isValid(id));

    // A reply must target a top-level comment on this same board.
    if (input.parent) {
      const parent = await commentRepository.findById(input.parent);
      if (!parent || parent.board.toString() !== boardId) {
        throw ApiError.badRequest('Parent comment not found on this board');
      }
    }

    const comment = await commentRepository.create({
      board: new Types.ObjectId(boardId),
      author: new Types.ObjectId(userId),
      parent: input.parent ? new Types.ObjectId(input.parent) : null,
      elementId: input.elementId,
      // Replies never carry a pin; only top-level pins do.
      x: input.parent ? undefined : input.x,
      y: input.parent ? undefined : input.y,
      body: input.body,
      mentions: mentions.map((id) => new Types.ObjectId(id)),
    });

    await Promise.all(
      mentions
        .filter((id) => id !== userId)
        .map((id) =>
          notificationRepository.create({
            recipient: new Types.ObjectId(id),
            actor: new Types.ObjectId(userId),
            kind: 'mention',
            board: board._id,
            message: `mentioned you on "${board.name}"`,
          }),
        ),
    );

    return comment.populate('author', 'name email avatarUrl');
  },

  async setResolved(
    boardId: string,
    userId: string,
    commentId: string,
    isResolved: boolean,
  ): Promise<IComment> {
    await assertAccess(boardId, userId);
    // Scoped to the board in the filter — a commentId belonging to another
    // board must never be touched, even transiently.
    const comment = await commentRepository.updateOne(
      { _id: commentId, board: boardId },
      { isResolved },
    );
    if (!comment) throw ApiError.notFound('Comment not found');
    return comment;
  },

  /** Reposition a canvas pin. Any board editor can drag it. */
  async move(
    boardId: string,
    userId: string,
    commentId: string,
    x: number,
    y: number,
  ): Promise<IComment> {
    await assertAccess(boardId, userId, 'editor');
    const comment = await commentRepository.updateOne(
      { _id: commentId, board: boardId },
      { x, y },
    );
    if (!comment) throw ApiError.notFound('Comment not found');
    return comment;
  },

  async remove(boardId: string, userId: string, commentId: string): Promise<void> {
    await assertAccess(boardId, userId);
    const comment = await commentRepository.findById(commentId);
    if (!comment || comment.board.toString() !== boardId) {
      throw ApiError.notFound('Comment not found');
    }
    if (comment.author.toString() !== userId) {
      throw ApiError.forbidden('Only the author can delete a comment');
    }
    await commentRepository.deleteMany({ $or: [{ _id: commentId }, { parent: commentId }] });
  },
};
