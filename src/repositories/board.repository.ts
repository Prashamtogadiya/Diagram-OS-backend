/**
 * Board data access: membership-scoped listings, search, and the
 * capped activity log.
 */
import { Types } from 'mongoose';
import { BaseRepository } from './base.repository';
import { Board, type IBoard } from '../models/board.model';

const ACTIVITY_CAP = 100;

class BoardRepository extends BaseRepository<IBoard> {
  constructor() {
    super(Board);
  }

  /** All boards a user owns or is a member of. */
  findForUser(userId: string, includeArchived = false): Promise<IBoard[]> {
    const uid = new Types.ObjectId(userId);
    return Board.find({
      $or: [{ owner: uid }, { 'members.user': uid }],
      ...(includeArchived ? {} : { isArchived: false }),
    })
      .sort({ updatedAt: -1 })
      .exec();
  }

  search(userId: string, query: string): Promise<IBoard[]> {
    const uid = new Types.ObjectId(userId);
    const rx = new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    return Board.find({
      $or: [{ owner: uid }, { 'members.user': uid }],
      $and: [{ $or: [{ name: rx }, { tags: rx }, { folder: rx }] }],
    })
      .limit(20)
      .exec();
  }

  async pushActivity(boardId: string, userId: string, action: string): Promise<void> {
    await Board.updateOne(
      { _id: boardId },
      {
        $push: {
          activity: {
            $each: [{ user: new Types.ObjectId(userId), action, at: new Date() }],
            $slice: -ACTIVITY_CAP,
          },
        },
      },
    ).exec();
  }
}

export const boardRepository = new BoardRepository();
