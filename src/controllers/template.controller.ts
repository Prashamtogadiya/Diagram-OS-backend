/**
 * Template HTTP layer.
 */
import type { Response } from 'express';
import { templateService } from '../services/template.service';
import { catchAsync } from '../utils/catchAsync';
import type { AuthRequest } from '../types';

export const templateController = {
  list: catchAsync(async (req: AuthRequest, res: Response) => {
    res.json({ success: true, data: await templateService.list(req.userId as string) });
  }),

  createFromBoard: catchAsync(async (req: AuthRequest, res: Response) => {
    const { boardId, name, description, category } = req.body;
    const data = await templateService.createFromBoard(boardId, req.userId as string, {
      name,
      description,
      category,
    });
    res.status(201).json({ success: true, data });
  }),

  instantiate: catchAsync(async (req: AuthRequest, res: Response) => {
    const data = await templateService.instantiate(req.params.templateId, req.userId as string);
    res.status(201).json({ success: true, data });
  }),
};
