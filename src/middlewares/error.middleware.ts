/**
 * Central error handling: 404 for unknown routes and a single translator
 * from thrown errors to JSON responses. Operational errors keep their
 * message; unexpected ones are logged and masked in production.
 */
import type { NextFunction, Request, Response } from 'express';
import { Error as MongooseError } from 'mongoose';
import { MulterError } from 'multer';
import { ApiError } from '../utils/apiError';
import { logger } from '../config/logger';
import { env } from '../config/env';

export const notFoundHandler = (req: Request, _res: Response, next: NextFunction): void => {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.path}`));
};

/** Human-readable messages for multer's upload error codes. */
const MULTER_MESSAGES: Partial<Record<MulterError['code'], string>> = {
  LIMIT_FILE_SIZE: 'File is too large (max 5 MB)',
  LIMIT_FILE_COUNT: 'Too many files',
  LIMIT_UNEXPECTED_FILE: 'Unexpected file field',
};

export const errorHandler = (
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void => {
  if (err instanceof ApiError) {
    res.status(err.statusCode).json({ success: false, message: err.message });
    return;
  }

  // A malformed ObjectId in a route param is a client error, not a crash.
  if (err instanceof MongooseError.CastError) {
    res.status(400).json({ success: false, message: 'Invalid id' });
    return;
  }

  // Schema-level validation (required/maxlength/enum) — client error.
  if (err instanceof MongooseError.ValidationError) {
    const first = Object.values(err.errors)[0];
    res.status(400).json({ success: false, message: first?.message ?? 'Invalid input' });
    return;
  }

  // Mongo unique-index violation (e.g. two signups racing on one email).
  if ((err as { code?: number }).code === 11000) {
    res.status(409).json({ success: false, message: 'A record with this value already exists' });
    return;
  }

  // Upload limit violations from multer (file too large, wrong field…).
  if (err instanceof MulterError) {
    res
      .status(400)
      .json({ success: false, message: MULTER_MESSAGES[err.code] ?? `Upload failed: ${err.message}` });
    return;
  }

  // body-parser: malformed JSON body / payload over the configured limit.
  const bodyParserType = (err as { type?: string }).type;
  if (bodyParserType === 'entity.parse.failed') {
    res.status(400).json({ success: false, message: 'Malformed JSON body' });
    return;
  }
  if (bodyParserType === 'entity.too.large') {
    res.status(413).json({ success: false, message: 'Request body is too large' });
    return;
  }

  logger.error('Unhandled error', { message: err.message, stack: err.stack });
  res.status(500).json({
    success: false,
    message: env.isProduction ? 'Internal server error' : err.message,
  });
};
