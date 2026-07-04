/**
 * Board analytics: element composition, collaborator/comment/version
 * counts, and the recent activity trail — aggregated in parallel.
 */
import { elementRepository } from '../repositories/element.repository';
import { commentRepository } from '../repositories/comment.repository';
import { versionRepository } from '../repositories/version.repository';
import { assertAccess } from './board.service';

export interface BoardAnalytics {
  totalElements: number;
  elementsByType: { type: string; count: number }[];
  collaborators: number;
  comments: number;
  openComments: number;
  versions: number;
  activity: { user: string; action: string; at: Date }[];
}

export const analyticsService = {
  async forBoard(boardId: string, userId: string): Promise<BoardAnalytics> {
    const { board } = await assertAccess(boardId, userId);

    const [byType, comments, openComments, versions] = await Promise.all([
      elementRepository.countByType(boardId),
      commentRepository.count({ board: boardId }),
      commentRepository.count({ board: boardId, isResolved: false }),
      versionRepository.count({ board: boardId }),
    ]);

    return {
      totalElements: byType.reduce((sum, t) => sum + t.count, 0),
      elementsByType: byType.map((t) => ({ type: t._id, count: t.count })),
      collaborators: board.members.length,
      comments,
      openComments,
      versions,
      activity: board.activity
        .slice(-20)
        .reverse()
        .map((a) => ({ user: a.user.toString(), action: a.action, at: a.at })),
    };
  },
};
