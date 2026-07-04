/**
 * JWT signing/verification helpers for the access + refresh token pair.
 */
import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';
import { ApiError } from './apiError';
import type { TokenPayload } from '../types';

const sign = (payload: TokenPayload, secret: string, expiresIn: string): string =>
  jwt.sign(payload, secret, { expiresIn } as SignOptions);

export const signAccessToken = (payload: TokenPayload): string =>
  sign(payload, env.jwt.accessSecret, env.jwt.accessExpires);

export const signRefreshToken = (payload: TokenPayload): string =>
  sign(payload, env.jwt.refreshSecret, env.jwt.refreshExpires);

const verify = (token: string, secret: string): TokenPayload => {
  try {
    const decoded = jwt.verify(token, secret) as jwt.JwtPayload;
    if (!decoded.sub || typeof decoded.email !== 'string') {
      throw ApiError.unauthorized('Malformed token');
    }
    return { sub: String(decoded.sub), email: decoded.email };
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw ApiError.unauthorized('Invalid or expired token');
  }
};

export const verifyAccessToken = (token: string): TokenPayload =>
  verify(token, env.jwt.accessSecret);

export const verifyRefreshToken = (token: string): TokenPayload =>
  verify(token, env.jwt.refreshSecret);
