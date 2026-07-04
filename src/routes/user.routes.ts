/**
 * /api/users — profile endpoints.
 */
import { Router } from 'express';
import { userController } from '../controllers/user.controller';
import { requireAuth } from '../middlewares/auth.middleware';
import { uploadImage } from '../middlewares/upload.middleware';

export const userRoutes = Router();

userRoutes.use(requireAuth);

userRoutes.get('/me', userController.me);
userRoutes.patch('/me', userController.updateProfile);
userRoutes.post('/me/avatar', uploadImage.single('avatar'), userController.uploadAvatar);
userRoutes.get('/search', userController.search);
