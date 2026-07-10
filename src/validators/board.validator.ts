/**
 * Request validation chains for board, element, comment and version
 * endpoints.
 */
import { body, param, query } from 'express-validator';

export const boardIdRule = [param('boardId').isMongoId().withMessage('Invalid board id')];

export const removeMemberRules = [
  ...boardIdRule,
  param('memberId').isMongoId().withMessage('Invalid member id'),
];

export const createBoardRules = [
  body('name').trim().isLength({ min: 1, max: 120 }).withMessage('Name is required (max 120 chars)'),
  body('description').optional().isLength({ max: 500 }),
  body('folder').optional().trim().isLength({ max: 80 }),
  body('tags').optional().isArray({ max: 10 }),
];

export const updateBoardRules = [
  ...boardIdRule,
  body('name').optional().trim().isLength({ min: 1, max: 120 }),
  body('description').optional().isLength({ max: 500 }),
  body('folder').optional().trim().isLength({ max: 80 }),
  body('tags').optional().isArray({ max: 10 }),
  body('isLocked').optional().isBoolean(),
];

export const archiveRules = [
  ...boardIdRule,
  body('archived').isBoolean().withMessage('archived must be a boolean'),
];

export const invitationIdRule = [param('invitationId').isMongoId().withMessage('Invalid invitation id')];

export const respondInvitationRules = [
  ...invitationIdRule,
  body('accept').isBoolean().withMessage('accept must be a boolean'),
];

export const inviteRules = [
  ...boardIdRule,
  body('email').isEmail().withMessage('Valid email required').normalizeEmail(),
  body('role').isIn(['editor', 'viewer']).withMessage('Role must be editor or viewer'),
];

export const syncSceneRules = [
  ...boardIdRule,
  body('elements').isArray({ max: 20000 }).withMessage('elements must be an array (max 20000)'),
  body('elements.*.id').isString().notEmpty(),
  body('elements.*.type').isString().notEmpty(),
];

export const createCommentRules = [
  ...boardIdRule,
  body('body').trim().isLength({ min: 1, max: 2000 }).withMessage('Comment body required'),
  body('parent').optional().isMongoId(),
  body('elementId').optional().isString(),
  body('x').optional().isNumeric(),
  body('y').optional().isNumeric(),
  body('mentions').optional().isArray({ max: 20 }),
  body('mentions.*').isMongoId().withMessage('Invalid mention id'),
];

export const moveCommentRules = [
  ...boardIdRule,
  param('commentId').isMongoId().withMessage('Invalid comment id'),
  body('x').isNumeric().withMessage('x is required'),
  body('y').isNumeric().withMessage('y is required'),
];

export const createVersionRules = [
  ...boardIdRule,
  body('label').trim().isLength({ min: 1, max: 120 }).withMessage('Label required'),
];

export const searchRules = [query('q').trim().isLength({ min: 1 }).withMessage('Query required')];
