/**
 * express-validator runner. Chain validators then this middleware;
 * the first violation becomes a 400 response.
 */
import type { NextFunction, Request, Response } from 'express';
import { validationResult, type ValidationChain } from 'express-validator';
import { ApiError } from '../utils/apiError';

export const validate = (chains: ValidationChain[]) => [
  ...chains,
  (req: Request, _res: Response, next: NextFunction): void => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      next(ApiError.badRequest(errors.array()[0].msg as string));
      return;
    }
    next();
  },
];
