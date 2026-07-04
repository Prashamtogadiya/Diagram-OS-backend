/**
 * Scene persistence: load a board's elements and sync (autosave) the
 * full scene in one bulk operation.
 */
import { elementRepository } from '../repositories/element.repository';
import { boardRepository } from '../repositories/board.repository';
import { assertAccess } from './board.service';
import { toCanvasElement } from './dto';
import type { CanvasElement } from '../types';

const MAX_ELEMENTS = 20000;

export const elementService = {
  async getScene(boardId: string, userId: string): Promise<CanvasElement[]> {
    await assertAccess(boardId, userId);
    const elements = await elementRepository.findByBoard(boardId);
    return elements.map(toCanvasElement);
  },

  async syncScene(boardId: string, userId: string, elements: CanvasElement[]): Promise<void> {
    await assertAccess(boardId, userId, 'editor');
    await elementRepository.syncScene(boardId, elements.slice(0, MAX_ELEMENTS));
    await boardRepository.updateById(boardId, {}); // bump updatedAt for "recent" sorting
  },
};
