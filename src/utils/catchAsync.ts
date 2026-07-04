/**
 * Wraps an async route handler so rejections flow into the error middleware
 * instead of crashing the process.
 */
import type { NextFunction, Request, Response, RequestHandler } from 'express';

type AsyncHandler = (req: Request, res: Response, next: NextFunction) => Promise<unknown>;

export const catchAsync =
  (fn: AsyncHandler): RequestHandler =>
  (req, res, next) => {
    fn(req, res, next).catch(next);
  };
