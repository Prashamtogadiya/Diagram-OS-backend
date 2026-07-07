/**
 * Board HTTP layer: lifecycle, sharing, scene, versions, analytics.
 */
import type { Request, Response } from 'express';
import { boardService } from '../services/board.service';
import { elementService } from '../services/element.service';
import { versionService } from '../services/version.service';
import { analyticsService } from '../services/analytics.service';
import { catchAsync } from '../utils/catchAsync';
import { ApiError } from '../utils/apiError';
import type { AuthRequest } from '../types';

const uid = (req: AuthRequest): string => req.userId as string;

export const boardController = {
  list: catchAsync(async (req: AuthRequest, res: Response) => {
    const includeArchived = req.query.archived === 'true';
    res.json({ success: true, data: await boardService.list(uid(req), includeArchived) });
  }),

  search: catchAsync(async (req: AuthRequest, res: Response) => {
    res.json({ success: true, data: await boardService.search(uid(req), String(req.query.q)) });
  }),

  get: catchAsync(async (req: AuthRequest, res: Response) => {
    res.json({ success: true, data: await boardService.getById(req.params.boardId, uid(req)) });
  }),

  create: catchAsync(async (req: AuthRequest, res: Response) => {
    const { name, description, folder, tags } = req.body;
    const data = await boardService.create(uid(req), { name, description, folder, tags });
    res.status(201).json({ success: true, data });
  }),

  update: catchAsync(async (req: AuthRequest, res: Response) => {
    const { name, description, folder, tags, isLocked } = req.body;
    const data = await boardService.update(req.params.boardId, uid(req), {
      name,
      description,
      folder,
      tags,
      isLocked,
    });
    res.json({ success: true, data });
  }),

  uploadThumbnail: catchAsync(async (req: AuthRequest, res: Response) => {
    if (!req.file) throw ApiError.badRequest('No file uploaded');
    const data = await boardService.updateThumbnail(
      req.params.boardId,
      uid(req),
      req.file.buffer,
      req.file.mimetype,
    );
    res.json({ success: true, data });
  }),

  archive: catchAsync(async (req: AuthRequest, res: Response) => {
    const data = await boardService.setArchived(req.params.boardId, uid(req), req.body.archived);
    res.json({ success: true, data });
  }),

  star: catchAsync(async (req: AuthRequest, res: Response) => {
    res.json({ success: true, data: await boardService.toggleStar(req.params.boardId, uid(req)) });
  }),

  duplicate: catchAsync(async (req: AuthRequest, res: Response) => {
    const data = await boardService.duplicate(req.params.boardId, uid(req));
    res.status(201).json({ success: true, data });
  }),

  remove: catchAsync(async (req: AuthRequest, res: Response) => {
    await boardService.remove(req.params.boardId, uid(req));
    res.json({ success: true, data: null });
  }),

  invite: catchAsync(async (req: AuthRequest, res: Response) => {
    await boardService.invite(req.params.boardId, uid(req), req.body.email, req.body.role);
    res.status(201).json({ success: true, data: null });
  }),

  myInvitations: catchAsync(async (req: AuthRequest, res: Response) => {
    res.json({ success: true, data: await boardService.listMyInvitations(uid(req)) });
  }),

  respondToInvitation: catchAsync(async (req: AuthRequest, res: Response) => {
    const result = await boardService.respondToInvitation(req.params.invitationId, uid(req), req.body.accept);
    res.json({ success: true, data: result });
  }),

  previewInvitation: catchAsync(async (req: Request, res: Response) => {
    res.json({ success: true, data: await boardService.previewInvitation(req.params.invitationId) });
  }),

  removeMember: catchAsync(async (req: AuthRequest, res: Response) => {
    await boardService.removeMember(req.params.boardId, uid(req), req.params.memberId);
    res.json({ success: true, data: null });
  }),

  // ── Scene ────────────────────────────────────────────

  getScene: catchAsync(async (req: AuthRequest, res: Response) => {
    res.json({ success: true, data: await elementService.getScene(req.params.boardId, uid(req)) });
  }),

  syncScene: catchAsync(async (req: AuthRequest, res: Response) => {
    await elementService.syncScene(req.params.boardId, uid(req), req.body.elements);
    res.json({ success: true, data: null });
  }),

  // ── Versions ─────────────────────────────────────────

  createVersion: catchAsync(async (req: AuthRequest, res: Response) => {
    const data = await versionService.create(req.params.boardId, uid(req), req.body.label);
    res.status(201).json({ success: true, data });
  }),

  listVersions: catchAsync(async (req: AuthRequest, res: Response) => {
    res.json({ success: true, data: await versionService.list(req.params.boardId, uid(req)) });
  }),

  restoreVersion: catchAsync(async (req: AuthRequest, res: Response) => {
    const data = await versionService.restore(req.params.boardId, uid(req), req.params.versionId);
    res.json({ success: true, data });
  }),

  diffVersion: catchAsync(async (req: AuthRequest, res: Response) => {
    const data = await versionService.diff(req.params.boardId, uid(req), req.params.versionId);
    res.json({ success: true, data });
  }),

  // ── Analytics ────────────────────────────────────────

  analytics: catchAsync(async (req: AuthRequest, res: Response) => {
    res.json({ success: true, data: await analyticsService.forBoard(req.params.boardId, uid(req)) });
  }),
};
