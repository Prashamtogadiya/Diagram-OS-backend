/**
 * Server entrypoint: connect infrastructure, mount HTTP + Socket.io,
 * handle graceful shutdown and last-resort process error logging.
 */
import http from 'http';
import { env } from './config/env';
import { logger } from './config/logger';
import { connectDatabase, disconnectDatabase } from './config/db';
import { connectRedis, redis } from './config/redis';
import { createApp } from './app';
import { createSocketServer } from './socket';
import { startWorkers, stopWorkers } from './jobs/queue';

// Force-exit fallback when a connection refuses to drain on shutdown.
const SHUTDOWN_TIMEOUT_MS = 10_000;

const bootstrap = async (): Promise<void> => {
  await connectDatabase();
  await connectRedis();
  startWorkers();

  const app = createApp();
  const server = http.createServer(app);
  const io = createSocketServer(server);

  server.listen(env.port, () => {
    logger.info(`Elemenz API listening on http://localhost:${env.port}`);
  });

  let shuttingDown = false;
  const shutdown = async (signal: string): Promise<void> => {
    if (shuttingDown) return; // double Ctrl-C / duplicate signal
    shuttingDown = true;
    logger.info(`${signal} received — shutting down`);

    // Open websockets hold the HTTP server open forever; force past them.
    const deadline = setTimeout(() => {
      logger.warn('Shutdown timed out — forcing exit');
      process.exit(1);
    }, SHUTDOWN_TIMEOUT_MS);
    deadline.unref();

    try {
      io.close(); // stop accepting sockets, disconnect existing ones
      await new Promise<void>((resolve) => server.close(() => resolve()));
      await stopWorkers();
      await disconnectDatabase();
      const redisClient = redis;
      if (redisClient) await redisClient.quit().catch(() => redisClient.disconnect());
      logger.info('Shutdown complete');
      process.exit(0);
    } catch (err) {
      logger.error('Error during shutdown', { message: (err as Error).message });
      process.exit(1);
    }
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
};

// Last-resort logging: without these a stray rejection kills the process
// (Node ≥15) with nothing in our logs to explain the restart.
process.on('unhandledRejection', (reason) => {
  const err = reason instanceof Error ? reason : new Error(String(reason));
  logger.error('Unhandled promise rejection', { message: err.message, stack: err.stack });
});

process.on('uncaughtException', (err) => {
  logger.error('Uncaught exception — exiting', { message: err.message, stack: err.stack });
  // State is unknown after an uncaught throw; restart cleanly (PM2/systemd/docker).
  process.exit(1);
});

bootstrap().catch((err) => {
  logger.error('Fatal boot error', { message: (err as Error).message });
  process.exit(1);
});
