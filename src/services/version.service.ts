/**
 * Version history: snapshot, list, restore (with an automatic
 * pre-restore backup), and a lightweight diff summary.
 */
import { Types } from 'mongoose';
import { versionRepository } from '../repositories/version.repository';
import { elementRepository } from '../repositories/element.repository';
import { boardRepository } from '../repositories/board.repository';
import { assertAccess } from './board.service';
import { toCanvasElement } from './dto';
import { ApiError } from '../utils/apiError';
import type { IVersion } from '../models/version.model';
import type { CanvasElement } from '../types';

const snapshot = async (
  boardId: string,
  userId: string,
  label: string,
): Promise<IVersion> => {
  const elements = await elementRepository.findByBoard(boardId);
  const scene = elements.map(toCanvasElement);
  return versionRepository.create({
    board: new Types.ObjectId(boardId),
    author: new Types.ObjectId(userId),
    label,
    elements: scene,
    elementCount: scene.length,
  });
};

export const versionService = {
  async create(boardId: string, userId: string, label: string): Promise<IVersion> {
    await assertAccess(boardId, userId, 'editor');
    const version = await snapshot(boardId, userId, label);
    await boardRepository.pushActivity(boardId, userId, `saved version "${label}"`);
    return version;
  },

  async list(boardId: string, userId: string): Promise<IVersion[]> {
    await assertAccess(boardId, userId);
    return versionRepository.listByBoard(boardId);
  },

  async restore(boardId: string, userId: string, versionId: string): Promise<CanvasElement[]> {
    await assertAccess(boardId, userId, 'editor');
    const version = await versionRepository.findById(versionId);
    if (!version || version.board.toString() !== boardId) {
      throw ApiError.notFound('Version not found');
    }

    await snapshot(boardId, userId, 'Auto-backup before restore');
    await elementRepository.syncScene(boardId, version.elements);
    await boardRepository.pushActivity(boardId, userId, `restored version "${version.label}"`);
    return version.elements;
  },

  /** Added/removed/changed counts between a version and the live scene. */
  async diff(boardId: string, userId: string, versionId: string) {
    await assertAccess(boardId, userId);
    const version = await versionRepository.findById(versionId);
    if (!version || version.board.toString() !== boardId) {
      throw ApiError.notFound('Version not found');
    }

    const current = (await elementRepository.findByBoard(boardId)).map(toCanvasElement);
    const oldById = new Map(version.elements.map((el) => [el.id, el]));
    const newById = new Map(current.map((el) => [el.id, el]));

    let added = 0;
    let removed = 0;
    let changed = 0;
    for (const [id, el] of newById) {
      const old = oldById.get(id);
      if (!old) added += 1;
      else if (JSON.stringify(old) !== JSON.stringify(el)) changed += 1;
    }
    for (const id of oldById.keys()) if (!newById.has(id)) removed += 1;

    return { added, removed, changed, versionCount: version.elementCount, currentCount: current.length };
  },
};
