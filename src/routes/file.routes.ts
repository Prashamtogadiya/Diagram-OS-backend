/**
 * /api/files — public file proxy. No auth: the ids are opaque and the
 * files are already shared-by-link; this endpoint just avoids Google's
 * hot-link 401/403 by streaming server-side.
 */
import { Router } from 'express';
import { fileController } from '../controllers/file.controller';

export const fileRoutes = Router();

fileRoutes.get('/drive/:fileId', fileController.driveImage);
