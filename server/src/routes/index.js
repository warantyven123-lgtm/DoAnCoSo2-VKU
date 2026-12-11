import { Router } from 'express';
import { optionalAuth, requireAuth, requireRole } from '../middleware/auth.js';
import { uploadMiddleware } from '../utils/upload.js';
import * as authCtrl from '../controllers/authController.js';
import * as postCtrl from '../controllers/postController.js';
import * as adminCtrl from '../controllers/adminController.js';

export const router = Router();

// Health check
router.get('/health', (_req, res) => res.json({ ok: true, time: new Date().toISOString() }));

// Auth
router.post('/auth/register', authCtrl.register);
router.post('/auth/login', authCtrl.login);
router.get('/auth/me', requireAuth, authCtrl.me);

// Categories
router.get('/categories', postCtrl.getCategories);

// Rescue Posts (Pins)
router.get('/posts', optionalAuth, postCtrl.listPosts);
router.get('/posts/:id', optionalAuth, postCtrl.getPostById);
router.post('/posts', requireAuth, uploadMiddleware.array('images', 4), postCtrl.createPost);
router.patch('/posts/:id/status', requireAuth, postCtrl.updatePostStatus);
router.delete('/posts/:id', requireAuth, postCtrl.deletePost);

// Comments
router.post(
  '/posts/:id/comments',
  requireAuth,
  uploadMiddleware.array('images', 2),
  postCtrl.addComment
);

// Admin Portal
const adminOnly = [requireAuth, requireRole('admin')];
router.get('/admin/stats', ...adminOnly, adminCtrl.getStats);
router.get('/admin/posts', ...adminOnly, adminCtrl.listAllPosts);
router.patch('/admin/posts/:id/moderate', ...adminOnly, adminCtrl.moderatePost);
router.get('/admin/users', ...adminOnly, adminCtrl.listUsers);
router.patch('/admin/users/:id', ...adminOnly, adminCtrl.updateUser);
router.get('/admin/comments', ...adminOnly, adminCtrl.listAllComments);
router.patch('/admin/comments/:id/toggle', ...adminOnly, adminCtrl.toggleCommentHidden);
