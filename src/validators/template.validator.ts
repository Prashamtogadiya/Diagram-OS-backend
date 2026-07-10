/**
 * Request validation chains for template endpoints.
 */
import { body, param } from 'express-validator';

export const createTemplateRules = [
  body('boardId').isMongoId().withMessage('Invalid board id'),
  body('name').trim().isLength({ min: 1, max: 120 }).withMessage('Name is required (max 120 chars)'),
  body('description').optional().isLength({ max: 500 }),
  body('category').optional().trim().isLength({ max: 40 }),
];

export const templateIdRule = [param('templateId').isMongoId().withMessage('Invalid template id')];
