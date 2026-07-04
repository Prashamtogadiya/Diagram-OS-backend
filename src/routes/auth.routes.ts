/**
 * /api/auth — authentication endpoints (strict rate limit).
 */
import { Router } from 'express';
import { authController } from '../controllers/auth.controller';
import { validate } from '../middlewares/validate.middleware';
import { requireAuth } from '../middlewares/auth.middleware';
import { authLimiter } from '../middlewares/rateLimiter.middleware';
import {
  signupRules,
  loginRules,
  forgotPasswordRules,
  resetPasswordRules,
  oauthRules,
} from '../validators/auth.validator';

export const authRoutes = Router();

authRoutes.use(authLimiter);

authRoutes.post('/signup', validate(signupRules), authController.signup);
authRoutes.post('/login', validate(loginRules), authController.login);
authRoutes.post('/refresh', authController.refresh);
authRoutes.post('/logout', authController.logout);

authRoutes.get('/verify-email', authController.verifyEmail);
authRoutes.post('/resend-verification', requireAuth, authController.resendVerification);
authRoutes.post('/forgot-password', validate(forgotPasswordRules), authController.forgotPassword);
authRoutes.post('/reset-password', validate(resetPasswordRules), authController.resetPassword);

authRoutes.post('/oauth/google', validate(oauthRules), authController.googleOAuth);
authRoutes.post('/oauth/github', validate(oauthRules), authController.githubOAuth);
