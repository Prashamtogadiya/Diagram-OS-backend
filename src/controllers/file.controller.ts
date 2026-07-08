/**
 * File proxy: streams stored Drive images through our own origin so the
 * browser never depends on Google's public-link endpoints (which 401/403
 * when hot-linked from an <img>).
 */
import type { Request, Response } from 'express';
import { uploadService } from '../services/upload.service';
import { catchAsync } from '../utils/catchAsync';
import { ApiError } from '../utils/apiError';

// Drive file ids are URL-safe base64-ish tokens; reject anything else early.
const FILE_ID = /^[\w-]{10,}$/;

export const fileController = {
  driveImage: catchAsync(async (req: Request, res: Response) => {
    const { fileId } = req.params;
    if (!FILE_ID.test(fileId)) throw ApiError.badRequest('Invalid file id');

    const { stream, mimeType } = await uploadService.streamImage(fileId);

    res.setHeader('Content-Type', mimeType);
    // Immutable per file id (uploads mint a fresh id), so cache hard.
    res.setHeader('Cache-Control', 'public, max-age=86400, immutable');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    // SVG uploads are allowed and SVG can carry <script>. Rendered via
    // <img> that's inert, but opened directly this response would execute
    // in our origin — the sandbox CSP keeps it displayable yet scriptless.
    res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; sandbox");

    stream.on('error', () => {
      if (!res.headersSent) res.status(404).json({ success: false, message: 'Image not found' });
      else res.end();
    });
    stream.pipe(res);
  }),
};
