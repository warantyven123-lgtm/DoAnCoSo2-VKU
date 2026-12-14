import { Router } from 'express';
import {
  addComment,
  createPost,
  deletePost,
  getCategories,
  getPostById,
  listPosts,
  updatePostStatus,
} from '../controllers/posts.controller.js';
import { optionalAuth, requireAuth } from '../middlewares/auth.middleware.js';
import { upload } from '../middlewares/upload.middleware.js';

const router = Router();

router.get('/categories', getCategories);
router.get('/posts', optionalAuth, listPosts);
router.get('/posts/:id', optionalAuth, getPostById);
router.post('/posts', requireAuth, upload.array('images', 4), createPost);
router.patch('/posts/:id/status', requireAuth, updatePostStatus);
router.delete('/posts/:id', requireAuth, deletePost);
router.post('/posts/:id/comments', requireAuth, upload.array('images', 2), addComment);

export default router;
