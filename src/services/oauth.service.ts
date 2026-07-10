/**
 * OAuth code-exchange for Google and GitHub.
 * The SPA redirects users to the provider, receives `code`, and posts it
 * here; we exchange it server-side (secrets never reach the browser),
 * upsert the account, and issue our own token pair.
 */
import { userRepository } from '../repositories/user.repository';
import { signAccessToken, signRefreshToken } from '../utils/tokens';
import { hashToken } from '../utils/crypto';
import { ApiError } from '../utils/apiError';
import { env } from '../config/env';
import { logger } from '../config/logger';
import { toUserDto } from './dto';
import type { AuthResult } from './auth.service';
import type { IUser } from '../models/user.model';

const MAX_SESSIONS = 5;

interface OAuthProfile {
  email: string;
  name: string;
  avatarUrl?: string;
}

/**
 * fetch() against a provider; a network failure here is the provider's
 * (or our connectivity's) fault, not the client's — surface it as 503
 * instead of leaking a raw "fetch failed" 500.
 */
const providerFetch = async (provider: string, url: string, init?: RequestInit): Promise<Response> => {
  try {
    return await fetch(url, init);
  } catch (err) {
    logger.error(`${provider} OAuth request failed`, { url, error: (err as Error).message });
    throw ApiError.unavailable(`Could not reach ${provider} — try again in a moment`);
  }
};

const fetchGoogleProfile = async (code: string, redirectUri: string): Promise<OAuthProfile> => {
  const { clientId, clientSecret } = env.oauth.google;
  if (!clientId || !clientSecret) throw ApiError.unavailable('Google OAuth is not configured');

  const tokenRes = await providerFetch('Google', 'https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    }),
  });
  const tokens = (await tokenRes.json().catch(() => ({}))) as { access_token?: string };
  if (!tokens.access_token) {
    logger.warn('Google code exchange rejected', { status: tokenRes.status });
    throw ApiError.unauthorized('Google code exchange failed');
  }

  const profileRes = await providerFetch('Google', 'https://www.googleapis.com/oauth2/v2/userinfo', {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
  });
  const profile = (await profileRes.json().catch(() => ({}))) as { email?: string; name?: string; picture?: string };
  if (!profile.email) throw ApiError.unauthorized('Google profile has no email');

  return { email: profile.email, name: profile.name ?? profile.email, avatarUrl: profile.picture };
};

const fetchGithubProfile = async (code: string): Promise<OAuthProfile> => {
  const { clientId, clientSecret } = env.oauth.github;
  if (!clientId || !clientSecret) throw ApiError.unavailable('GitHub OAuth is not configured');

  const tokenRes = await providerFetch('GitHub', 'https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ code, client_id: clientId, client_secret: clientSecret }),
  });
  const tokens = (await tokenRes.json().catch(() => ({}))) as { access_token?: string };
  if (!tokens.access_token) {
    logger.warn('GitHub code exchange rejected', { status: tokenRes.status });
    throw ApiError.unauthorized('GitHub code exchange failed');
  }

  const headers = { Authorization: `Bearer ${tokens.access_token}`, Accept: 'application/json' };
  const userRes = await providerFetch('GitHub', 'https://api.github.com/user', { headers });
  const ghUser = (await userRes.json().catch(() => ({}))) as { login?: string; name?: string; avatar_url?: string; email?: string };
  if (!ghUser.login) throw ApiError.unauthorized('GitHub profile fetch failed');

  let email = ghUser.email;
  if (!email) {
    const emailsRes = await providerFetch('GitHub', 'https://api.github.com/user/emails', { headers });
    const emails = (await emailsRes.json().catch(() => [])) as unknown;
    // The endpoint returns an error *object* (not array) when the token
    // lacks the user:email scope — guard before .find().
    if (Array.isArray(emails)) {
      const list = emails as { email: string; primary: boolean }[];
      email = list.find((e) => e.primary)?.email ?? list[0]?.email;
    }
  }
  if (!email) throw ApiError.unauthorized('GitHub profile has no email');

  return { email, name: ghUser.name ?? ghUser.login, avatarUrl: ghUser.avatar_url };
};

/** Find-or-create the user, then issue our token pair. */
const loginWithProfile = async (
  profile: OAuthProfile,
  provider: 'google' | 'github',
): Promise<AuthResult> => {
  // Providers may report mixed-case emails; our schema stores lowercase.
  // Without normalizing, the lookup misses and create() then trips the
  // unique index (500) instead of logging the existing account in.
  const email = profile.email.toLowerCase().trim();
  let user: IUser | null = await userRepository.findByEmailWithPassword(email);
  if (!user) {
    user = await userRepository.create({
      name: profile.name,
      email,
      avatarUrl: profile.avatarUrl,
      provider,
      isEmailVerified: true, // provider-verified email
    });
  }

  const payload = { sub: user._id.toString(), email: user.email };
  const accessToken = signAccessToken(payload);
  const refreshToken = signRefreshToken(payload);
  // Atomic $push — avoids the doc-version race a plain save() hits when
  // two requests touch the same user concurrently.
  await userRepository.pushRefreshHash(user._id.toString(), hashToken(refreshToken), MAX_SESSIONS);

  logger.info('OAuth login', { provider, userId: user._id.toString() });
  return { user: toUserDto(user), accessToken, refreshToken };
};

export const oauthService = {
  google: async (code: string, redirectUri: string): Promise<AuthResult> =>
    loginWithProfile(await fetchGoogleProfile(code, redirectUri), 'google'),

  github: async (code: string): Promise<AuthResult> =>
    loginWithProfile(await fetchGithubProfile(code), 'github'),
};
