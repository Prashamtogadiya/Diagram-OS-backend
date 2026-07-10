/**
 * Express application: security headers, CORS, parsing, compression,
 * rate limiting, API routes, central error handling.
 */
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import { env } from './config/env';
import { apiRouter } from './routes';
import { globalLimiter } from './middlewares/rateLimiter.middleware';
import { errorHandler, notFoundHandler } from './middlewares/error.middleware';

export const createApp = (): express.Express => {
  const app = express();

  // Behind a reverse proxy (nginx / load balancer) the client IP arrives in
  // X-Forwarded-For; without this the rate limiter would key every request
  // on the proxy's IP and throttle all users as one.
  if (env.isProduction) app.set('trust proxy', 1);

  app.use(helmet());
  app.use(cors({ origin: env.clientUrl, credentials: true }));
  app.use(compression());
  app.use(express.json({ limit: '25mb' })); // scenes with images can be large
  app.use(cookieParser());
  app.use(globalLimiter);

  app.use('/api', apiRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};
