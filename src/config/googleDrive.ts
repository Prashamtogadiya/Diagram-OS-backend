/**
 * Google Drive client used as the file storage backend (avatars, board
 * images, exports). Authenticates as a user via OAuth2 with a stored
 * refresh token; files are made public-by-link and served via the Drive
 * CDN url.
 *
 * When credentials are absent `drive` is null and the upload service
 * responds 503 with a clear message.
 */
import { google, drive_v3 } from 'googleapis';
import { env } from './env';

const buildClient = (): drive_v3.Drive | null => {
  if (!env.googleDrive.enabled) return null;

  const auth = new google.auth.OAuth2(
    env.googleDrive.clientId,
    env.googleDrive.clientSecret,
    env.googleDrive.redirectUri,
  );
  // The googleapis client exchanges this refresh token for short-lived
  // access tokens automatically on each request.
  auth.setCredentials({ refresh_token: env.googleDrive.refreshToken });

  return google.drive({ version: 'v3', auth });
};

export const drive: drive_v3.Drive | null = buildClient();

/**
 * Same-origin URL for a stored Drive image file id.
 *
 * Google's own `uc?id=` / `thumbnail?id=` endpoints intermittently 401/403
 * when hot-linked from an <img> tag (interstitials, hotlink + rate limits,
 * propagation lag on freshly created files). Instead we point the browser at
 * our own proxy (see routes/files.routes), which streams the file server-side
 * with the OAuth credentials — no public-link dependency, no 403s. Relative
 * so it works behind the dev proxy and in production alike.
 */
export const drivePublicUrl = (fileId: string): string => `/api/files/drive/${fileId}`;
