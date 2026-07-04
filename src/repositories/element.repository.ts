/**
 * Element data access. Scene sync happens through a single bulk upsert +
 * delete pass so autosave is one round-trip regardless of scene size.
 */
import { Types } from 'mongoose';
import { BaseRepository } from './base.repository';
import { Element, type IElement } from '../models/element.model';
import type { CanvasElement } from '../types';

class ElementRepository extends BaseRepository<IElement> {
  constructor() {
    super(Element);
  }

  findByBoard(boardId: string): Promise<IElement[]> {
    return Element.find({ board: boardId }).sort({ zIndex: 1 }).exec();
  }

  /** Replace the board scene: upsert incoming elements, delete missing ones. */
  async syncScene(boardId: string, elements: CanvasElement[]): Promise<void> {
    const board = new Types.ObjectId(boardId);
    const keepIds = elements.map((el) => el.id);

    const ops = elements.map((el) => ({
      updateOne: {
        filter: { board, elementId: el.id },
        update: { $set: { ...toDoc(el), board } },
        upsert: true,
      },
    }));

    if (ops.length > 0) await Element.bulkWrite(ops, { ordered: false });
    await Element.deleteMany({ board, elementId: { $nin: keepIds } }).exec();
  }

  countByType(boardId: string): Promise<{ _id: string; count: number }[]> {
    return Element.aggregate([
      { $match: { board: new Types.ObjectId(boardId) } },
      { $group: { _id: '$type', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]).exec();
  }
}

/** Map the wire element to persisted fields (drops unknown keys). */
const toDoc = (el: CanvasElement) => ({
  elementId: el.id,
  type: el.type,
  x: el.x,
  y: el.y,
  width: el.width,
  height: el.height,
  rotation: el.rotation,
  zIndex: el.zIndex,
  opacity: el.opacity,
  locked: el.locked,
  groupId: el.groupId,
  style: el.style ?? {},
  data: el.data ?? {},
});

export const elementRepository = new ElementRepository();
