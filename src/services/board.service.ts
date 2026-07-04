/**
 * Board lifecycle + sharing. All access control funnels through
 * `assertAccess`, the single authority on board permissions.
 */
import { Types } from 'mongoose';
import { boardRepository } from '../repositories/board.repository';
import { elementRepository } from '../repositories/element.repository';
import { commentRepository } from '../repositories/comment.repository';
import { versionRepository } from '../repositories/version.repository';
import { invitationRepository } from '../repositories/invitation.repository';
import { notificationRepository } from '../repositories/notification.repository';
import { userRepository } from '../repositories/user.repository';
import { ApiError } from '../utils/apiError';
import { toBoardDto, toCanvasElement, type BoardDto } from './dto';
import type { IBoard } from '../models/board.model';
import type { BoardRole } from '../types';

const ROLE_RANK: Record<BoardRole, number> = { viewer: 0, editor: 1, owner: 2 };

/** Resolve the viewer's role on a board, or null when not a member. */
export const roleOn = (board: IBoard, userId: string): BoardRole | null => {
  if (board.owner.toString() === userId) return 'owner';
  return board.members.find((m) => m.user.toString() === userId)?.role ?? null;
};

/** Load a board and assert the viewer holds at least `minRole`. */
export const assertAccess = async (
  boardId: string,
  userId: string,
  minRole: BoardRole = 'viewer',
): Promise<{ board: IBoard; role: BoardRole }> => {
  const board = await boardRepository.findById(boardId);
  if (!board) throw ApiError.notFound('Board not found');

  const role = roleOn(board, userId);
  if (!role || ROLE_RANK[role] < ROLE_RANK[minRole]) {
    throw ApiError.forbidden('You do not have access to this board');
  }
  return { board, role };
};

export const boardService = {
  async list(userId: string, includeArchived = false): Promise<BoardDto[]> {
    const boards = await boardRepository.findForUser(userId, includeArchived);
    return boards.map((b) => toBoardDto(b, userId));
  },

  async search(userId: string, query: string): Promise<BoardDto[]> {
    const boards = await boardRepository.search(userId, query);
    return boards.map((b) => toBoardDto(b, userId));
  },

  async getById(boardId: string, userId: string): Promise<BoardDto> {
    const { board } = await assertAccess(boardId, userId);
    return toBoardDto(board, userId);
  },

  async create(
    userId: string,
    input: { name: string; description?: string; folder?: string; tags?: string[] },
  ): Promise<BoardDto> {
    const board = await boardRepository.create({
      ...input,
      owner: new Types.ObjectId(userId),
      members: [{ user: new Types.ObjectId(userId), role: 'owner' }],
    });
    await boardRepository.pushActivity(board._id.toString(), userId, 'created board');
    return toBoardDto(board, userId);
  },

  async update(
    boardId: string,
    userId: string,
    updates: Partial<Pick<IBoard, 'name' | 'description' | 'folder' | 'tags' | 'isLocked'>>,
  ): Promise<BoardDto> {
    await assertAccess(boardId, userId, 'editor');
    const board = await boardRepository.updateById(boardId, updates);
    if (!board) throw ApiError.notFound('Board not found');
    await boardRepository.pushActivity(boardId, userId, 'updated board settings');
    return toBoardDto(board, userId);
  },

  async setArchived(boardId: string, userId: string, isArchived: boolean): Promise<BoardDto> {
    await assertAccess(boardId, userId, 'owner');
    const board = await boardRepository.updateById(boardId, { isArchived });
    if (!board) throw ApiError.notFound('Board not found');
    return toBoardDto(board, userId);
  },

  async toggleStar(boardId: string, userId: string): Promise<BoardDto> {
    const { board } = await assertAccess(boardId, userId);
    const uid = new Types.ObjectId(userId);
    const starred = board.starredBy.some((id) => id.toString() === userId);
    const updated = await boardRepository.updateById(
      boardId,
      starred ? { $pull: { starredBy: uid } } : { $addToSet: { starredBy: uid } },
    );
    return toBoardDto(updated as IBoard, userId);
  },

  /** Deep-copy a board: metadata + full element scene. */
  async duplicate(boardId: string, userId: string): Promise<BoardDto> {
    const { board } = await assertAccess(boardId, userId);
    const copy = await boardRepository.create({
      name: `${board.name} (copy)`,
      description: board.description,
      folder: board.folder,
      tags: board.tags,
      owner: new Types.ObjectId(userId),
      members: [{ user: new Types.ObjectId(userId), role: 'owner' }],
    });

    const elements = await elementRepository.findByBoard(boardId);
    await elementRepository.syncScene(copy._id.toString(), elements.map(toCanvasElement));
    return toBoardDto(copy, userId);
  },

  async remove(boardId: string, userId: string): Promise<void> {
    await assertAccess(boardId, userId, 'owner');
    await Promise.all([
      elementRepository.deleteMany({ board: boardId }),
      commentRepository.deleteMany({ board: boardId }),
      versionRepository.deleteMany({ board: boardId }),
      invitationRepository.deleteMany({ board: boardId }),
      boardRepository.deleteById(boardId),
    ]);
  },

  /** Invite by email; notifies existing users, stores a pending invitation. */
  async invite(
    boardId: string,
    userId: string,
    email: string,
    role: 'editor' | 'viewer',
  ): Promise<void> {
    const { board } = await assertAccess(boardId, userId, 'owner');

    const invitee = await userRepository.findByEmail(email);
    if (invitee && roleOn(board, invitee._id.toString())) {
      throw ApiError.conflict('User is already a member of this board');
    }

    const existing = await invitationRepository.findOne({ board: boardId, email });
    if (existing?.status === 'pending') throw ApiError.conflict('Invitation already pending');
    if (existing) await invitationRepository.deleteById(existing._id.toString());

    await invitationRepository.create({
      board: board._id,
      invitedBy: new Types.ObjectId(userId),
      email,
      role,
    });

    if (invitee) {
      await notificationRepository.create({
        recipient: invitee._id,
        actor: new Types.ObjectId(userId),
        kind: 'invite',
        board: board._id,
        message: `invited you to "${board.name}"`,
      });
    }
  },

  async respondToInvitation(invitationId: string, userId: string, accept: boolean): Promise<void> {
    const invitation = await invitationRepository.findById(invitationId);
    if (!invitation || invitation.status !== 'pending') {
      throw ApiError.notFound('Invitation not found');
    }
    const user = await userRepository.findById(userId);
    if (!user || user.email !== invitation.email) {
      throw ApiError.forbidden('This invitation is not addressed to you');
    }

    invitation.status = accept ? 'accepted' : 'declined';
    await invitation.save();

    if (accept) {
      await boardRepository.updateById(invitation.board.toString(), {
        $addToSet: { members: { user: user._id, role: invitation.role } },
      });
    }
  },

  async listMyInvitations(userId: string) {
    const user = await userRepository.findById(userId);
    if (!user) throw ApiError.notFound('User not found');
    return invitationRepository.listPendingForEmail(user.email);
  },

  async removeMember(boardId: string, userId: string, memberId: string): Promise<void> {
    await assertAccess(boardId, userId, 'owner');
    if (memberId === userId) throw ApiError.badRequest('Owner cannot remove themselves');
    await boardRepository.updateById(boardId, {
      $pull: { members: { user: new Types.ObjectId(memberId) } },
    });
  },
};
