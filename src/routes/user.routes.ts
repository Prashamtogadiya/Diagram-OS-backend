/**
 * /api/users — profile endpoints.
 */
import { Router } from 'express';
import { userController } from '../controllers/user.controller';
import { requireAuth } from '../middlewares/auth.middleware';
import { uploadImage } from '../middlewares/upload.middleware';
import { validate } from '../middlewares/validate.middleware';
import { updateProfileRules, userSearchRules } from '../validators/user.validator';

export const userRoutes = Router();

userRoutes.use(requireAuth);

userRoutes.get('/me', userController.me);
userRoutes.patch('/me', validate(updateProfileRules), userController.updateProfile);
userRoutes.post('/me/avatar', uploadImage.single('avatar'), userController.uploadAvatar);
userRoutes.get('/search', validate(userSearchRules), userController.search);
