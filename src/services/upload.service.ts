/**
 * File storage on Google Drive. Uploads a buffer, makes the file
 * link-readable, and returns the public URL.
 */
import { Readable } from 'stream';
import { drive, drivePublicUrl } from '../config/googleDrive';
import { env } from '../config/env';
import { ApiError } from '../utils/apiError';
import { logger } from '../config/logger';

/** HTTP status carried by a googleapis (Gaxios) error, if any. */
const gaxiosStatus = (err: unknown): number | undefined => {
  const e = err as { response?: { status?: number }; code?: number | string };
  if (typeof e.response?.status === 'number') return e.response.status;
  const code = Number(e.code);
  return Number.isFinite(code) ? code : undefined;
};

export const uploadService = {
  async uploadImage(buffer: Buffer, mimeType: string, name: string): Promise<string> {
    if (!drive) throw ApiError.unavailable('File storage is not configured (Google Drive)');

    try {
      const res = await drive.files.create({
        requestBody: {
          name,
          ...(env.googleDrive.folderId ? { parents: [env.googleDrive.folderId] } : {}),
        },
        media: { mimeType, body: Readable.from(buffer) },
        fields: 'id',
      });

      const fileId = res.data.id;
      if (!fileId) throw ApiError.unavailable('Drive upload failed');

      await drive.permissions.create({
        fileId,
        requestBody: { role: 'reader', type: 'anyone' },
      });

      logger.info('Image uploaded to Drive', { fileId, name, mimeType });
      return drivePublicUrl(fileId);
    } catch (err) {
      if (err instanceof ApiError) throw err;
      // Expired refresh token / revoked consent / quota — an infra problem,
      // reported as such instead of a masked 500.
      logger.error('Drive upload failed', { name, status: gaxiosStatus(err), error: (err as Error).message });
      throw ApiError.unavailable('File upload failed — storage backend unavailable');
    }
  },

  /**
   * Open a read stream for a stored Drive file. Runs server-side with the
   * OAuth credentials, so it never hits the 401/403 that hot-linking the
   * public Drive URL from an <img> does.
   *
   * The proxy runs with the service account's full Drive access, so it
   * must not become an open reader for that whole account: only images
   * are served, and when an upload folder is configured only files inside
   * it qualify.
   */
  async streamImage(fileId: string): Promise<{ stream: Readable; mimeType: string }> {
    if (!drive) throw ApiError.unavailable('File storage is not configured (Google Drive)');

    try {
      const meta = await drive.files.get({ fileId, fields: 'mimeType, parents' });
      const mimeType = meta.data.mimeType ?? '';
      if (!mimeType.startsWith('image/')) throw ApiError.notFound('Image not found');
      if (env.googleDrive.folderId && !(meta.data.parents ?? []).includes(env.googleDrive.folderId)) {
        throw ApiError.notFound('Image not found');
      }

      const res = await drive.files.get(
        { fileId, alt: 'media' },
        { responseType: 'stream' },
      );
      return { stream: res.data as unknown as Readable, mimeType };
    } catch (err) {
      if (err instanceof ApiError) throw err;
      // Deleted/never-existed file ids are a routine 404, not a server fault.
      const status = gaxiosStatus(err);
      if (status === 404) throw ApiError.notFound('Image not found');
      logger.error('Drive stream failed', { fileId, status, error: (err as Error).message });
      throw ApiError.unavailable('File storage error — try again later');
    }
  },
};
