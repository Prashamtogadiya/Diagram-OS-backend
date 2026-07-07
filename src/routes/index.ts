/**
 * API route registry.
 */
import { Router } from 'express';
import { authRoutes } from './auth.routes';
import { userRoutes } from './user.routes';
import { boardRoutes } from './board.routes';
import { notificationRoutes } from './notification.routes';
import { templateRoutes } from './template.routes';
import { fileRoutes } from './file.routes';

export const apiRouter = Router();

apiRouter.get('/health', (_req, res) => {
  res.json({ success: true, data: { status: 'ok', uptime: process.uptime() } });
});

apiRouter.use('/auth', authRoutes);
apiRouter.use('/users', userRoutes);
apiRouter.use('/boards', boardRoutes);
apiRouter.use('/notifications', notificationRoutes);
apiRouter.use('/templates', templateRoutes);
apiRouter.use('/files', fileRoutes);
