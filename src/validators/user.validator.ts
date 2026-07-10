/**
 * Request validation chains for user profile endpoints.
 */
import { body, query } from 'express-validator';

export const updateProfileRules = [
  body('name').trim().isLength({ min: 2, max: 80 }).withMessage('Name must be 2–80 characters'),
];

export const userSearchRules = [
  query('q').trim().isLength({ min: 2, max: 80 }).withMessage('Query must be at least 2 characters'),
];
