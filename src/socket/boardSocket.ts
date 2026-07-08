/**
 * Realtime board collaboration.
 *
 * Model: one Socket.io room per board. Element operations are relayed
 * peer-to-peer (last-write-wins per element — a pragmatic conflict
 * strategy for whiteboards); persistence happens through the REST
 * autosave, so the socket layer stays stateless except for presence.
 */
import type { Server } from 'socket.io';
import { logger } from '../config/logger';
import { assertAccess } from '../services/board.service';
import type { AuthedSocket } from './socketAuth';

interface PresenceUser {
  userId: string;
  name: string;
  color: string;
  socketId: string;
}

/** boardId -> members currently connected. */
const presence = new Map<string, Map<string, PresenceUser>>();

const CURSOR_COLORS = ['#f43f5e', '#8b5cf6', '#3b82f6', '#10b981', '#f59e0b', '#06b6d4', '#ec4899'];

const room = (boardId: string): string => `board:${boardId}`;

const colorFor = (userId: string): string => {
  let hash = 0;
  for (const ch of userId) hash = (hash * 31 + ch.charCodeAt(0)) | 0;
  return CURSOR_COLORS[Math.abs(hash) % CURSOR_COLORS.length];
};

export const registerBoardHandlers = (io: Server, socket: AuthedSocket): void => {
  let joinedBoard: string | null = null;
  let joinedRole: 'viewer' | 'editor' | 'owner' | null = null;

  const leaveBoard = (): void => {
    if (!joinedBoard) return;
    const members = presence.get(joinedBoard);
    members?.delete(socket.id);
    if (members?.size === 0) presence.delete(joinedBoard);

    socket.to(room(joinedBoard)).emit('presence:left', { socketId: socket.id, userId: socket.userId });
    socket.leave(room(joinedBoard));
    joinedBoard = null;
    joinedRole = null;
  };

  socket.on('board:join', (boardId: string) => {
    if (typeof boardId !== 'string') return;

    // Membership check — without this, any authenticated user who knows
    // or guesses a board id could join its room and see live cursors and
    // edits, bypassing the REST API's own access control entirely.
    void assertAccess(boardId, socket.userId)
      .then(({ role }) => {
        leaveBoard();
        joinedBoard = boardId;
        joinedRole = role;
        socket.join(room(boardId));

        const members = presence.get(boardId) ?? new Map<string, PresenceUser>();
        members.set(socket.id, {
          userId: socket.userId,
          name: socket.userName ?? 'Anonymous',
          color: colorFor(socket.userId),
          socketId: socket.id,
        });
        presence.set(boardId, members);

        io.to(room(boardId)).emit('presence:list', [...members.values()]);
        logger.debug(`socket ${socket.id} joined board ${boardId}`);
      })
      .catch(() => {
        logger.warn('Rejected board:join — no access', { userId: socket.userId, boardId });
        socket.emit('board:join-error', { boardId });
      });
  });

  socket.on('board:leave', leaveBoard);

  // ── Relay events (broadcast to everyone else in the room) ──
  // `editorOnly` mirrors the REST layer's role checks: a viewer's REST
  // writes are rejected with 403, so their socket relays of the same
  // mutations must not reach peers' canvases either.
  const relay = (event: string, editorOnly = false): void => {
    socket.on(event, (payload: unknown) => {
      if (!joinedBoard) return;
      if (editorOnly && joinedRole === 'viewer') return;
      socket.to(room(joinedBoard)).emit(event, payload);
    });
  };

  relay('cursor:move'); // { x, y, socketId }
  relay('element:upsert', true); // { elements: CanvasElement[] }
  relay('element:delete', true); // { ids: string[] }
  relay('board:locked', true); // { isLocked }
  relay('typing'); // { elementId, socketId }
  relay('comment:new'); // populated comment
  relay('comment:update'); // populated comment (moved / resolved)
  relay('comment:delete'); // { id }
  relay('presentation:sync'); // { slideIndex, laser: {x,y} | null }

  socket.on('disconnect', leaveBoard);
};
