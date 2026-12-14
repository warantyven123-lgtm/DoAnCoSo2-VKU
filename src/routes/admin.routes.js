import { Router } from 'express';
import {
  getStats,
  listAdminPosts,
  listComments,
  listUsers,
  moderatePost,
  toggleComment,
  updateUser,
} from '../controllers/admin.controller.js';
import { requireAdmin, requireAuth } from '../middlewares/auth.middleware.js';

const router = Router();

router.use(requireAuth, requireAdmin);

router.get('/stats', getStats);
router.get('/posts', listAdminPosts);
router.patch('/posts/:id/moderate', moderatePost);
router.get('/users', listUsers);
router.patch('/users/:id', updateUser);
router.get('/comments', listComments);
router.patch('/comments/:id/toggle', toggleComment);

export default router;
