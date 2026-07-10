/**
 * Scene persistence: load a board's elements and sync (autosave) the
 * full scene in one bulk operation.
 */
import { elementRepository } from '../repositories/element.repository';
import { boardRepository } from '../repositories/board.repository';
import { assertAccess } from './board.service';
import { toCanvasElement } from './dto';
import { ApiError } from '../utils/apiError';
import { logger } from '../config/logger';
import type { CanvasElement } from '../types';

const MAX_ELEMENTS = 20000;

export const elementService = {
  async getScene(boardId: string, userId: string): Promise<CanvasElement[]> {
    await assertAccess(boardId, userId);
    const elements = await elementRepository.findByBoard(boardId);
    return elements.map(toCanvasElement);
  },

  async syncScene(boardId: string, userId: string, elements: CanvasElement[]): Promise<void> {
    const { board, role } = await assertAccess(boardId, userId, 'editor');

    // Mirrors the client's read-only rule: a locked board rejects writes
    // from everyone but the owner. Enforced here too so the lock can't be
    // bypassed by calling the API directly.
    if (board.isLocked && role !== 'owner') {
      throw ApiError.forbidden('Board is locked');
    }

    // Reject rather than silently truncate — a truncated autosave would
    // permanently drop elements on the next scene load.
    if (elements.length > MAX_ELEMENTS) {
      logger.warn('Scene sync rejected — too many elements', { board: boardId, count: elements.length });
      throw ApiError.badRequest(`Scene has too many elements (max ${MAX_ELEMENTS})`);
    }

    await elementRepository.syncScene(boardId, elements);
    await boardRepository.updateById(boardId, {}); // bump updatedAt for "recent" sorting
  },
};
