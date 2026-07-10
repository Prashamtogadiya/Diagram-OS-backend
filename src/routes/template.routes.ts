/**
 * /api/templates — template gallery.
 */
import { Router } from 'express';
import { templateController } from '../controllers/template.controller';
import { requireAuth } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { createTemplateRules, templateIdRule } from '../validators/template.validator';

export const templateRoutes = Router();

templateRoutes.use(requireAuth);

templateRoutes.get('/', templateController.list);
templateRoutes.post('/', validate(createTemplateRules), templateController.createFromBoard);
templateRoutes.post('/:templateId/instantiate', validate(templateIdRule), templateController.instantiate);
