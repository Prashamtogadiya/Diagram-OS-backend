/**
 * Auth HTTP layer. Refresh tokens travel only in an httpOnly cookie;
 * access tokens are returned in the body for the SPA to hold in memory.
 */
import type { Request, Response } from 'express';
import { authService, type AuthResult } from '../services/auth.service';
import { oauthService } from '../services/oauth.service';
import { catchAsync } from '../utils/catchAsync';
import { env } from '../config/env';
import type { AuthRequest } from '../types';

const REFRESH_COOKIE = 'refreshToken';
const REFRESH_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

const sendAuthResult = (res: Response, result: AuthResult, status = 200): void => {
  res.cookie(REFRESH_COOKIE, result.refreshToken, {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: 'lax',
    path: '/api/auth',
    maxAge: REFRESH_MAX_AGE_MS,
  });
  res.status(status).json({
    success: true,
    data: { user: result.user, accessToken: result.accessToken },
  });
};

export const authController = {
  signup: catchAsync(async (req: Request, res: Response) => {
    const { name, email, password } = req.body;
    sendAuthResult(res, await authService.signup(name, email, password), 201);
  }),

  login: catchAsync(async (req: Request, res: Response) => {
    const { email, password } = req.body;
    sendAuthResult(res, await authService.login(email, password));
  }),

  refresh: catchAsync(async (req: Request, res: Response) => {
    sendAuthResult(res, await authService.refresh(req.cookies[REFRESH_COOKIE] ?? ''));
  }),

  logout: catchAsync(async (req: Request, res: Response) => {
    await authService.logout(req.cookies[REFRESH_COOKIE]);
    res.clearCookie(REFRESH_COOKIE, { path: '/api/auth' });
    res.json({ success: true, data: null });
  }),

  verifyEmail: catchAsync(async (req: Request, res: Response) => {
    await authService.verifyEmail(String(req.query.token ?? ''));
    res.json({ success: true, data: null });
  }),

  resendVerification: catchAsync(async (req: AuthRequest, res: Response) => {
    await authService.resendVerification(req.userId as string);
    res.json({ success: true, data: null });
  }),

  forgotPassword: catchAsync(async (req: Request, res: Response) => {
    await authService.forgotPassword(req.body.email);
    res.json({ success: true, data: null });
  }),

  resetPassword: catchAsync(async (req: Request, res: Response) => {
    await authService.resetPassword(req.body.token, req.body.password);
    res.json({ success: true, data: null });
  }),

  googleOAuth: catchAsync(async (req: Request, res: Response) => {
    const { code, redirectUri } = req.body;
    sendAuthResult(res, await oauthService.google(code, redirectUri));
  }),

  githubOAuth: catchAsync(async (req: Request, res: Response) => {
    sendAuthResult(res, await oauthService.github(req.body.code));
  }),
};
