/**
 * Socket.io server wiring: CORS, handshake auth, feature handlers.
 */
import type { Server as HttpServer } from 'http';
import { Server } from 'socket.io';
import { env } from '../config/env';
import { logger } from '../config/logger';
import { socketAuth, type AuthedSocket } from './socketAuth';
import { registerBoardHandlers } from './boardSocket';

export const createSocketServer = (httpServer: HttpServer): Server => {
  const io = new Server(httpServer, {
    cors: { origin: env.clientUrl, credentials: true },
  });

  io.use(socketAuth);

  io.on('connection', (socket) => {
    const authed = socket as AuthedSocket;
    logger.debug(`socket connected ${authed.id} (user ${authed.userId})`);
    registerBoardHandlers(io, authed);
  });

  return io;
};
