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
import { toUserDto } from './dto';
import type { AuthResult } from './auth.service';
import type { IUser } from '../models/user.model';

const MAX_SESSIONS = 5;

interface OAuthProfile {
  email: string;
  name: string;
  avatarUrl?: string;
}

const fetchGoogleProfile = async (code: string, redirectUri: string): Promise<OAuthProfile> => {
  const { clientId, clientSecret } = env.oauth.google;
  if (!clientId || !clientSecret) throw ApiError.unavailable('Google OAuth is not configured');

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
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
  const tokens = (await tokenRes.json()) as { access_token?: string };
  if (!tokens.access_token) throw ApiError.unauthorized('Google code exchange failed');

  const profileRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
  });
  const profile = (await profileRes.json()) as { email?: string; name?: string; picture?: string };
  if (!profile.email) throw ApiError.unauthorized('Google profile has no email');

  return { email: profile.email, name: profile.name ?? profile.email, avatarUrl: profile.picture };
};

const fetchGithubProfile = async (code: string): Promise<OAuthProfile> => {
  const { clientId, clientSecret } = env.oauth.github;
  if (!clientId || !clientSecret) throw ApiError.unavailable('GitHub OAuth is not configured');

  const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ code, client_id: clientId, client_secret: clientSecret }),
  });
  const tokens = (await tokenRes.json()) as { access_token?: string };
  if (!tokens.access_token) throw ApiError.unauthorized('GitHub code exchange failed');

  const headers = { Authorization: `Bearer ${tokens.access_token}`, Accept: 'application/json' };
  const userRes = await fetch('https://api.github.com/user', { headers });
  const ghUser = (await userRes.json()) as { login: string; name?: string; avatar_url?: string; email?: string };

  let email = ghUser.email;
  if (!email) {
    const emailsRes = await fetch('https://api.github.com/user/emails', { headers });
    const emails = (await emailsRes.json()) as { email: string; primary: boolean }[];
    email = emails.find((e) => e.primary)?.email ?? emails[0]?.email;
  }
  if (!email) throw ApiError.unauthorized('GitHub profile has no email');

  return { email, name: ghUser.name ?? ghUser.login, avatarUrl: ghUser.avatar_url };
};

/** Find-or-create the user, then issue our token pair. */
const loginWithProfile = async (
  profile: OAuthProfile,
  provider: 'google' | 'github',
): Promise<AuthResult> => {
  let user: IUser | null = await userRepository.findByEmailWithPassword(profile.email);
  if (!user) {
    user = await userRepository.create({
      name: profile.name,
      email: profile.email,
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

  return { user: toUserDto(user), accessToken, refreshToken };
};

export const oauthService = {
  google: async (code: string, redirectUri: string): Promise<AuthResult> =>
    loginWithProfile(await fetchGoogleProfile(code, redirectUri), 'google'),

  github: async (code: string): Promise<AuthResult> =>
    loginWithProfile(await fetchGithubProfile(code), 'github'),
};
