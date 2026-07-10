/**
 * /api/boards — board lifecycle, sharing, scene, comments, versions,
 * analytics. All routes require authentication.
 */
import { Router } from 'express';
import { boardController } from '../controllers/board.controller';
import { commentController } from '../controllers/comment.controller';
import { requireAuth } from '../middlewares/auth.middleware';
import { uploadImage } from '../middlewares/upload.middleware';
import { validate } from '../middlewares/validate.middleware';
import {
  boardIdRule,
  removeMemberRules,
  createBoardRules,
  updateBoardRules,
  archiveRules,
  invitationIdRule,
  respondInvitationRules,
  inviteRules,
  syncSceneRules,
  createCommentRules,
  moveCommentRules,
  createVersionRules,
  searchRules,
} from '../validators/board.validator';

export const boardRoutes = Router();

// Public: lets the /invite/:id landing page show "You're invited to X by
// Y" before the visitor has signed in. Registered ahead of the blanket
// requireAuth below so this one route alone skips it.
boardRoutes.get('/invitations/:invitationId/preview', validate(invitationIdRule), boardController.previewInvitation);

boardRoutes.use(requireAuth);

// Lifecycle
boardRoutes.get('/', boardController.list);
boardRoutes.get('/search', validate(searchRules), boardController.search);
boardRoutes.post('/', validate(createBoardRules), boardController.create);
boardRoutes.get('/:boardId', validate(boardIdRule), boardController.get);
boardRoutes.patch('/:boardId', validate(updateBoardRules), boardController.update);
boardRoutes.delete('/:boardId', validate(boardIdRule), boardController.remove);
boardRoutes.post(
  '/:boardId/thumbnail',
  validate(boardIdRule),
  uploadImage.single('thumbnail'),
  boardController.uploadThumbnail,
);
boardRoutes.post('/:boardId/archive', validate(archiveRules), boardController.archive);
boardRoutes.post('/:boardId/star', validate(boardIdRule), boardController.star);
boardRoutes.post('/:boardId/duplicate', validate(boardIdRule), boardController.duplicate);

// Sharing
boardRoutes.post('/:boardId/invite', validate(inviteRules), boardController.invite);
boardRoutes.get('/invitations/me', boardController.myInvitations);
boardRoutes.post('/invitations/:invitationId/respond', validate(respondInvitationRules), boardController.respondToInvitation);
boardRoutes.delete('/:boardId/members/:memberId', validate(removeMemberRules), boardController.removeMember);

// Scene
boardRoutes.get('/:boardId/elements', validate(boardIdRule), boardController.getScene);
boardRoutes.put('/:boardId/elements', validate(syncSceneRules), boardController.syncScene);

// Comments
boardRoutes.get('/:boardId/comments', validate(boardIdRule), commentController.list);
boardRoutes.post('/:boardId/comments', validate(createCommentRules), commentController.create);
boardRoutes.patch('/:boardId/comments/:commentId/resolve', validate(boardIdRule), commentController.resolve);
boardRoutes.patch('/:boardId/comments/:commentId/position', validate(moveCommentRules), commentController.move);
boardRoutes.delete('/:boardId/comments/:commentId', validate(boardIdRule), commentController.remove);

// Versions
boardRoutes.get('/:boardId/versions', validate(boardIdRule), boardController.listVersions);
boardRoutes.post('/:boardId/versions', validate(createVersionRules), boardController.createVersion);
boardRoutes.post('/:boardId/versions/:versionId/restore', validate(boardIdRule), boardController.restoreVersion);
boardRoutes.get('/:boardId/versions/:versionId/diff', validate(boardIdRule), boardController.diffVersion);

// Analytics
boardRoutes.get('/:boardId/analytics', validate(boardIdRule), boardController.analytics);
