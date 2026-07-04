/**
 * Google Drive client used as the file storage backend (avatars, board
 * images, exports). Authenticates with a service account; files are made
 * public-by-link and served via the Drive CDN url.
 *
 * When credentials are absent `drive` is null and the upload service
 * responds 503 with a clear message.
 */
import { google, drive_v3 } from 'googleapis';
import { env } from './env';

const buildClient = (): drive_v3.Drive | null => {
  if (!env.googleDrive.enabled) return null;

  const auth = new google.auth.JWT({
    email: env.googleDrive.clientEmail,
    key: env.googleDrive.privateKey,
    scopes: ['https://www.googleapis.com/auth/drive.file'],
  });

  return google.drive({ version: 'v3', auth });
};

export const drive: drive_v3.Drive | null = buildClient();

/** Publicly viewable URL for a Drive file id. */
export const drivePublicUrl = (fileId: string): string =>
  `https://drive.google.com/uc?id=${fileId}`;
