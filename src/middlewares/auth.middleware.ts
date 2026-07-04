/**
 * Bearer-token authentication middleware.
 * Attaches `userId`/`userEmail` to the request or rejects with 401.
 */
import type { Response, NextFunction } from 'express';
import { verifyAccessToken } from '../utils/tokens';
import { ApiError } from '../utils/apiError';
import type { AuthRequest } from '../types';

export const requireAuth = (req: AuthRequest, _res: Response, next: NextFunction): void => {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    next(ApiError.unauthorized('Missing access token'));
    return;
  }

  const payload = verifyAccessToken(header.slice('Bearer '.length));
  req.userId = payload.sub;
  req.userEmail = payload.email;
  next();
};
