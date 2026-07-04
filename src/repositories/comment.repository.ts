/**
 * Comment data access with author population for board threads.
 */
import { BaseRepository } from './base.repository';
import { Comment, type IComment } from '../models/comment.model';

class CommentRepository extends BaseRepository<IComment> {
  constructor() {
    super(Comment);
  }

  findByBoard(boardId: string): Promise<IComment[]> {
    return Comment.find({ board: boardId })
      .populate('author', 'name email avatarUrl')
      .sort({ createdAt: 1 })
      .exec();
  }
}

export const commentRepository = new CommentRepository();
