/**
 * User profile HTTP layer.
 */
import type { Response } from 'express';
import { userService } from '../services/user.service';
import { catchAsync } from '../utils/catchAsync';
import { ApiError } from '../utils/apiError';
import type { AuthRequest } from '../types';

export const userController = {
  me: catchAsync(async (req: AuthRequest, res: Response) => {
    res.json({ success: true, data: await userService.getProfile(req.userId as string) });
  }),

  updateProfile: catchAsync(async (req: AuthRequest, res: Response) => {
    const data = await userService.updateProfile(req.userId as string, { name: req.body.name });
    res.json({ success: true, data });
  }),

  uploadAvatar: catchAsync(async (req: AuthRequest, res: Response) => {
    if (!req.file) throw ApiError.badRequest('No file uploaded');
    const data = await userService.updateAvatar(
      req.userId as string,
      req.file.buffer,
      req.file.mimetype,
    );
    res.json({ success: true, data });
  }),

  search: catchAsync(async (req: AuthRequest, res: Response) => {
    res.json({ success: true, data: await userService.search(String(req.query.q ?? '')) });
  }),
};
