/**
 * One-time token helpers (email verification, password reset, refresh
 * token storage). Raw tokens go to the user; only SHA-256 hashes are stored.
 */
import crypto from 'crypto';

export const generateToken = (): string => crypto.randomBytes(32).toString('hex');

export const hashToken = (token: string): string =>
  crypto.createHash('sha256').update(token).digest('hex');
