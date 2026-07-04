/**
 * Multer memory-storage middleware for image uploads (avatar, board images).
 * Files stream from memory straight to Google Drive — nothing touches disk.
 */
import multer from 'multer';
import { ApiError } from '../utils/apiError';

const ALLOWED_MIME = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml', 'image/gif']);
const MAX_SIZE_BYTES = 5 * 1024 * 1024;

export const uploadImage = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_SIZE_BYTES },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME.has(file.mimetype)) cb(null, true);
    else cb(ApiError.badRequest('Unsupported file type'));
  },
});
