/**
 * Authentication service: signup, login, refresh-token rotation,
 * email verification and password reset.
 *
 * Refresh tokens are rotated on every use — the presented token's hash is
 * removed and a new one stored, so a replayed token is rejected.
 */
import { userRepository } from '../repositories/user.repository';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../utils/tokens';
import { generateToken, hashToken } from '../utils/crypto';
import { emailTemplate } from '../utils/email';
import { enqueueEmail } from '../jobs/queue';
import { ApiError } from '../utils/apiError';
import { env } from '../config/env';
import { logger } from '../config/logger';
import { toUserDto, type UserDto } from './dto';
import type { IUser } from '../models/user.model';

const VERIFY_TTL_MS = 24 * 60 * 60 * 1000;
const RESET_TTL_MS = 60 * 60 * 1000;
const MAX_SESSIONS = 5;

export interface AuthResult {
  user: UserDto;
  accessToken: string;
  refreshToken: string;
}

/**
 * Issue a token pair and persist the refresh hash (capped session list).
 * Uses an atomic $push — never doc.save() — so concurrent auth requests
 * can't collide on the document version.
 */
const issueTokens = async (user: IUser): Promise<AuthResult> => {
  const payload = { sub: user._id.toString(), email: user.email };
  const accessToken = signAccessToken(payload);
  const refreshToken = signRefreshToken(payload);

  await userRepository.pushRefreshHash(user._id.toString(), hashToken(refreshToken), MAX_SESSIONS);

  return { user: toUserDto(user), accessToken, refreshToken };
};

const sendVerificationEmail = async (user: IUser): Promise<void> => {
  const token = generateToken();
  user.emailVerifyTokenHash = hashToken(token);
  user.emailVerifyExpires = new Date(Date.now() + VERIFY_TTL_MS);
  await user.save();

  const url = `${env.clientUrl}/verify-email?token=${token}`;
  await enqueueEmail({
    to: user.email,
    subject: 'Verify your DiagramOS email',
    html: emailTemplate('Verify your email', 'Confirm your address to unlock your workspace.', url, 'Verify email'),
  });
};

export const authService = {
  async signup(name: string, email: string, password: string): Promise<AuthResult> {
    const existing = await userRepository.findByEmail(email);
    if (existing) throw ApiError.conflict('An account with this email already exists');

    const user = await userRepository.create({ name, email, password, provider: 'local' });
    await sendVerificationEmail(user);
    logger.info('User signed up', { userId: user._id.toString(), email });
    return issueTokens(user);
  },

  async login(email: string, password: string): Promise<AuthResult> {
    const user = await userRepository.findByEmailWithPassword(email);
    if (!user || !(await user.comparePassword(password))) {
      logger.warn('Failed login attempt', { email });
      throw ApiError.unauthorized('Invalid email or password');
    }
    logger.info('User logged in', { userId: user._id.toString(), email });
    return issueTokens(user);
  },

  /** Rotate the refresh token: reject reuse, swap hash, issue new pair. */
  async refresh(refreshToken: string): Promise<AuthResult> {
    const payload = verifyRefreshToken(refreshToken);
    const user = await userRepository.findById(payload.sub);
    if (!user) throw ApiError.unauthorized('Account no longer exists');

    // Atomic consume: only one concurrent request can win the hash.
    const consumed = await userRepository.consumeRefreshHash(payload.sub, hashToken(refreshToken));
    if (!consumed) {
      // Possible token theft — invalidate every session for this user.
      await userRepository.clearRefreshHashes(payload.sub);
      logger.warn('Refresh token reuse detected — all sessions cleared', { userId: payload.sub });
      throw ApiError.unauthorized('Refresh token reuse detected');
    }

    return issueTokens(user);
  },

  async logout(refreshToken: string | undefined): Promise<void> {
    if (!refreshToken) return;
    try {
      const payload = verifyRefreshToken(refreshToken);
      await userRepository.consumeRefreshHash(payload.sub, hashToken(refreshToken));
    } catch {
      // Expired/invalid token on logout is not an error.
    }
  },

  async verifyEmail(token: string): Promise<void> {
    const user = await userRepository.findByVerifyTokenHash(hashToken(token));
    if (!user) throw ApiError.badRequest('Verification link is invalid or expired');

    user.isEmailVerified = true;
    user.emailVerifyTokenHash = undefined;
    user.emailVerifyExpires = undefined;
    await user.save();
  },

  async resendVerification(userId: string): Promise<void> {
    const user = await userRepository.findById(userId);
    if (!user) throw ApiError.notFound('User not found');
    if (user.isEmailVerified) throw ApiError.badRequest('Email already verified');
    await sendVerificationEmail(user);
  },

  async forgotPassword(email: string): Promise<void> {
    const user = await userRepository.findByEmail(email);
    // Always succeed to avoid account enumeration.
    if (!user) return;

    const token = generateToken();
    user.passwordResetTokenHash = hashToken(token);
    user.passwordResetExpires = new Date(Date.now() + RESET_TTL_MS);
    await user.save();

    const url = `${env.clientUrl}/reset-password?token=${token}`;
    await enqueueEmail({
      to: user.email,
      subject: 'Reset your DiagramOS password',
      html: emailTemplate('Reset password', 'Choose a new password for your account.', url, 'Reset password'),
    });
  },

  async resetPassword(token: string, password: string): Promise<void> {
    const user = await userRepository.findByResetTokenHash(hashToken(token));
    if (!user) throw ApiError.badRequest('Reset link is invalid or expired');

    user.password = password;
    user.passwordResetTokenHash = undefined;
    user.passwordResetExpires = undefined;
    user.refreshTokenHashes = []; // sign out everywhere
    await user.save();
  },
};
