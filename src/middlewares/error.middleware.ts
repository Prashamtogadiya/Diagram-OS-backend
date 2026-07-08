/**
 * Central error handling: 404 for unknown routes and a single translator
 * from thrown errors to JSON responses. Operational errors keep their
 * message; unexpected ones are logged and masked in production.
 */
import type { NextFunction, Request, Response } from 'express';
import { Error as MongooseError } from 'mongoose';
import { ApiError } from '../utils/apiError';
import { logger } from '../config/logger';
import { env } from '../config/env';

export const notFoundHandler = (req: Request, _res: Response, next: NextFunction): void => {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.path}`));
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

  logger.error('Unhandled error', { message: err.message, stack: err.stack });
  res.status(500).json({
    success: false,
    message: env.isProduction ? 'Internal server error' : err.message,
  });
};
