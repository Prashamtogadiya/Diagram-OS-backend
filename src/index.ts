/**
 * Server entrypoint: connect infrastructure, mount HTTP + Socket.io,
 * handle graceful shutdown.
 */
import http from 'http';
import { env } from './config/env';
import { logger } from './config/logger';
import { connectDatabase, disconnectDatabase } from './config/db';
import { connectRedis } from './config/redis';
import { createApp } from './app';
import { createSocketServer } from './socket';
import { startWorkers } from './jobs/queue';

const bootstrap = async (): Promise<void> => {
  await connectDatabase();
  await connectRedis();
  startWorkers();

  const app = createApp();
  const server = http.createServer(app);
  createSocketServer(server);

  server.listen(env.port, () => {
    logger.info(`DiagramOS API listening on http://localhost:${env.port}`);
  });

  const shutdown = async (signal: string): Promise<void> => {
    logger.info(`${signal} received — shutting down`);
    server.close();
    await disconnectDatabase();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
};

bootstrap().catch((err) => {
  logger.error('Fatal boot error', { message: (err as Error).message });
  process.exit(1);
});
