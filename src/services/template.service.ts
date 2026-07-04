/**
 * Template gallery: list, create from a board, instantiate into a
 * new board.
 */
import { Types } from 'mongoose';
import { templateRepository } from '../repositories/template.repository';
import { elementRepository } from '../repositories/element.repository';
import { boardService, assertAccess } from './board.service';
import { toCanvasElement, type BoardDto } from './dto';
import { ApiError } from '../utils/apiError';
import type { ITemplate } from '../models/template.model';

export const templateService = {
  list(userId: string): Promise<ITemplate[]> {
    return templateRepository.listVisible(userId);
  },

  async createFromBoard(
    boardId: string,
    userId: string,
    input: { name: string; description?: string; category?: string },
  ): Promise<ITemplate> {
    await assertAccess(boardId, userId);
    const elements = await elementRepository.findByBoard(boardId);
    return templateRepository.create({
      ...input,
      author: new Types.ObjectId(userId),
      elements: elements.map(toCanvasElement),
    });
  },

  async instantiate(templateId: string, userId: string): Promise<BoardDto> {
    const template = await templateRepository.findById(templateId);
    if (!template) throw ApiError.notFound('Template not found');

    const board = await boardService.create(userId, { name: template.name });
    await elementRepository.syncScene(board.id, template.elements);
    return board;
  },
};
