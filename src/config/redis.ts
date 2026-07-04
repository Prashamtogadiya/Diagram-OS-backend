/**
 * Optional Redis client. When REDIS_URL is unset the app runs without
 * caching/queues — every consumer must handle `redis === null`.
 */
import Redis from 'ioredis';
import { env } from './env';
import { logger } from './logger';

export const redis: Redis | null = env.redisUrl
  ? new Redis(env.redisUrl, { maxRetriesPerRequest: null, lazyConnect: true })
  : null;

export const connectRedis = async (): Promise<void> => {
  if (!redis) {
    logger.warn('REDIS_URL not set — cache and background queues disabled');
    return;
  }
  redis.on('error', (err) => logger.error('Redis error', { err: err.message }));
  await redis.connect();
  logger.info('Redis connected');
};
