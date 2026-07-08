/**
 * File storage on Google Drive. Uploads a buffer, makes the file
 * link-readable, and returns the public URL.
 */
import { Readable } from 'stream';
import { drive, drivePublicUrl } from '../config/googleDrive';
import { env } from '../config/env';
import { ApiError } from '../utils/apiError';

export const uploadService = {
  async uploadImage(buffer: Buffer, mimeType: string, name: string): Promise<string> {
    if (!drive) throw ApiError.unavailable('File storage is not configured (Google Drive)');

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

    return drivePublicUrl(fileId);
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
  },
};
