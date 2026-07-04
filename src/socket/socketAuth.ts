/**
 * Socket.io handshake authentication — verifies the JWT passed in
 * `auth.token` and stamps user identity onto the socket.
 */
import type { Socket } from 'socket.io';
import { verifyAccessToken } from '../utils/tokens';

export interface AuthedSocket extends Socket {
  userId: string;
  userEmail: string;
  userName?: string;
}

export const socketAuth = (socket: Socket, next: (err?: Error) => void): void => {
  try {
    const token = socket.handshake.auth?.token as string | undefined;
    if (!token) return next(new Error('Missing auth token'));

    const payload = verifyAccessToken(token);
    const authed = socket as AuthedSocket;
    authed.userId = payload.sub;
    authed.userEmail = payload.email;
    authed.userName = (socket.handshake.auth?.name as string) ?? payload.email;
    next();
  } catch {
    next(new Error('Invalid auth token'));
  }
};
