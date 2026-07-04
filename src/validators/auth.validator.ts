/**
 * Request validation chains for authentication endpoints.
 */
import { body } from 'express-validator';

export const signupRules = [
  body('name').trim().isLength({ min: 2, max: 80 }).withMessage('Name must be 2–80 characters'),
  body('email').isEmail().withMessage('Valid email required').normalizeEmail(),
  body('password')
    .isLength({ min: 8, max: 128 })
    .withMessage('Password must be at least 8 characters'),
];

export const loginRules = [
  body('email').isEmail().withMessage('Valid email required').normalizeEmail(),
  body('password').notEmpty().withMessage('Password required'),
];

export const forgotPasswordRules = [
  body('email').isEmail().withMessage('Valid email required').normalizeEmail(),
];

export const resetPasswordRules = [
  body('token').notEmpty().withMessage('Token required'),
  body('password').isLength({ min: 8, max: 128 }).withMessage('Password must be at least 8 characters'),
];

export const oauthRules = [body('code').notEmpty().withMessage('Authorization code required')];
