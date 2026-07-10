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
import { uploadService } from './upload.service';
import { ApiError } from '../utils/apiError';
import { emailTemplate } from '../utils/email';
import { enqueueEmail } from '../jobs/queue';
import { env } from '../config/env';
import { logger } from '../config/logger';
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

  /** Upload a new thumbnail image to Google Drive and attach it to the board. */
  async updateThumbnail(
    boardId: string,
    userId: string,
    buffer: Buffer,
    mimeType: string,
  ): Promise<BoardDto> {
    await assertAccess(boardId, userId, 'editor');
    const url = await uploadService.uploadImage(buffer, mimeType, `board-thumb-${boardId}-${Date.now()}`);
    const board = await boardRepository.updateById(boardId, { thumbnailUrl: url });
    if (!board) throw ApiError.notFound('Board not found');
    await boardRepository.pushActivity(boardId, userId, 'updated thumbnail');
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
      // Notifications deep-link to the board; left behind they would 404
      // in every recipient's feed forever.
      notificationRepository.deleteMany({ board: boardId }),
      boardRepository.deleteById(boardId),
    ]);
    logger.info('Board deleted', { board: boardId, by: userId });
  },

  /**
   * Invite by email: stores a pending invitation, notifies existing users
   * in-app, and always emails the invitee (their only signal if they
   * don't have an account yet — the in-app notification can't reach
   * someone who has never signed in).
   */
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

    // Inviting an email that already has a pending invitation is a
    // resend, not a conflict — otherwise a first attempt whose email
    // never arrived (bad SMTP config, spam filter, etc.) can never be
    // retried; every later click just repeats "already pending" forever.
    const existing = await invitationRepository.findOne({ board: boardId, email });
    if (existing) await invitationRepository.deleteById(existing._id.toString());

    const invitation = await invitationRepository.create({
      board: board._id,
      invitedBy: new Types.ObjectId(userId),
      email,
      role,
    });
    logger.info(existing ? 'Board invitation resent' : 'Board invitation created', {
      board: boardId,
      email,
      role,
      invitedBy: userId,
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

    const inviter = await userRepository.findById(userId);
    const inviterName = inviter?.name ?? 'Someone';
    // Deep-links straight to this invitation; the frontend accepts it and
    // drops the visitor onto the board itself, not just the homepage.
    const inviteUrl = `${env.clientUrl}/invite/${invitation._id.toString()}`;
    // enqueueEmail never throws — a broken mail server must not fail an
    // invite that already succeeded in the database.
    await enqueueEmail({
      to: email,
      subject: `${inviterName} invited you to "${board.name}" on Elemenz`,
      html: emailTemplate(
        "You've been invited",
        `${inviterName} invited you to collaborate on "${board.name}" as ${role}. Sign in — or create a free account — with this email address (${email}) to open it.`,
        inviteUrl,
        'Open the board',
      ),
    });
  },

  /** Returns the board id so the caller can navigate straight there on accept. */
  async respondToInvitation(
    invitationId: string,
    userId: string,
    accept: boolean,
  ): Promise<{ boardId: string }> {
    const invitation = await invitationRepository.findById(invitationId);
    if (!invitation || invitation.status !== 'pending') {
      throw ApiError.notFound('Invitation not found');
    }
    const user = await userRepository.findById(userId);
    if (!user || user.email !== invitation.email) {
      throw ApiError.forbidden(`This invitation was sent to ${invitation.email} — sign in with that email to accept it`);
    }

    // The board can be deleted between invite and accept; without this the
    // invite would be consumed and the caller routed to a dead board id.
    const board = await boardRepository.findById(invitation.board.toString());
    if (!board) {
      await invitationRepository.deleteById(invitationId);
      throw ApiError.notFound('This board no longer exists');
    }

    invitation.status = accept ? 'accepted' : 'declined';
    await invitation.save();

    // $addToSet compares the whole { user, role } subdocument, so a user
    // who is already a member under a different role would be added twice.
    // Skip the write when they already hold any role on the board.
    if (accept && !roleOn(board, userId)) {
      await boardRepository.updateById(invitation.board.toString(), {
        $addToSet: { members: { user: user._id, role: invitation.role } },
      });
    }
    logger.info(`Board invitation ${invitation.status}`, {
      invitation: invitationId,
      board: invitation.board.toString(),
      userId,
    });
    return { boardId: invitation.board.toString() };
  },

  /**
   * Public-ish preview for the /invite/:id landing page — just enough
   * (board name, inviter, target email) to show "You're invited to X by
   * Y" before the visitor has signed in. Never exposes anything else.
   */
  async previewInvitation(invitationId: string): Promise<{ boardName: string; inviterName: string; email: string; status: string }> {
    const invitation = await invitationRepository.findById(invitationId);
    if (!invitation) throw ApiError.notFound('Invitation not found');
    const board = await boardRepository.findById(invitation.board.toString());
    const inviter = await userRepository.findById(invitation.invitedBy.toString());
    return {
      boardName: board?.name ?? 'a board',
      inviterName: inviter?.name ?? 'Someone',
      email: invitation.email,
      status: invitation.status,
    };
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
