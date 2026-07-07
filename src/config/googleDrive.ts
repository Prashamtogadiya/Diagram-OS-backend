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
 * Publicly embeddable URL for a Drive image file id.
 *
 * The old `uc?id=` endpoint now 403s when loaded from an <img> tag (Drive
 * blocks hotlinking / interstitials it). The `thumbnail` endpoint is the
 * supported way to embed a public Drive image and takes a size hint
 * (`sz=w<width>`) so we serve a reasonably sized asset, not the original.
 */
export const drivePublicUrl = (fileId: string): string =>
  `https://drive.google.com/thumbnail?id=${fileId}&sz=w1000`;
