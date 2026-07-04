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
};
