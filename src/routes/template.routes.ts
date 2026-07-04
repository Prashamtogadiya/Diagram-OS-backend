/**
 * /api/templates — template gallery.
 */
import { Router } from 'express';
import { templateController } from '../controllers/template.controller';
import { requireAuth } from '../middlewares/auth.middleware';

export const templateRoutes = Router();

templateRoutes.use(requireAuth);

templateRoutes.get('/', templateController.list);
templateRoutes.post('/', templateController.createFromBoard);
templateRoutes.post('/:templateId/instantiate', templateController.instantiate);
