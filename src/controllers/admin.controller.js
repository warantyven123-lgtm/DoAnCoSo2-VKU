import { CommentModel } from '../models/comment.model.js';
import { PostModel } from '../models/post.model.js';
import { UserModel } from '../models/user.model.js';
import { parseId, toVietnamDateKey } from '../utils/geo.util.js';

export function getStats(_req, res) {
  const posts = PostModel.findAllForStats();
  const visible = posts.filter((p) => !p.is_hidden);

  const byStatus = { pending: 0, accepted: 0, treating: 0, rescued: 0 };
  const byDistrict = {};
  let urgentCount = 0;

  for (const p of visible) {
    if (byStatus[p.status] !== undefined) byStatus[p.status] += 1;
    if (p.urgency === 'urgent') urgentCount += 1;
    byDistrict[p.district] = (byDistrict[p.district] || 0) + 1;
  }

  // Xu hướng 7 ngày theo giờ Việt Nam (UTC+7)
  const byDay = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000);
    const key = toVietnamDateKey(d);
    const [, month, day] = key.split('-');
    const count = visible.filter((p) => toVietnamDateKey(p.created_at) === key).length;
    byDay.push({ date: key, label: `${day}/${month}`, count });
  }

  res.json({
    summary: {
      totalPosts: visible.length,
      hiddenPosts: posts.length - visible.length,
      urgentCount,
      rescuedCount: byStatus.rescued,
      totalUsers: UserModel.countAll(),
      verifiedVolunteers: UserModel.countVerifiedVolunteers(),
    },
    byStatus,
    byDistrict,
    byDay,
  });
}

export function listAdminPosts(_req, res) {
  res.json(PostModel.findAllForAdmin());
}

export function moderatePost(req, res) {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: 'ID không hợp lệ' });

  const post = PostModel.findById(id);
  if (!post) return res.status(404).json({ error: 'Không tìm thấy bài đăng' });

  const isHidden = req.body.is_hidden !== undefined ? (req.body.is_hidden ? 1 : 0) : post.is_hidden;
  const isSensitive = req.body.is_sensitive !== undefined ? (req.body.is_sensitive ? 1 : 0) : post.is_sensitive;

  PostModel.moderate(id, { isHidden, isSensitive });
  res.json({ id, is_hidden: isHidden, is_sensitive: isSensitive });
}

export function listUsers(_req, res) {
  res.json(UserModel.findAllWithPostCount());
}

export function updateUser(req, res) {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: 'ID không hợp lệ' });
  if (id === req.user.id && req.body.is_locked) {
    return res.status(400).json({ error: 'Không thể tự khóa tài khoản của chính mình' });
  }
  if (id === req.user.id && req.body.role && req.body.role !== 'admin') {
    return res.status(400).json({ error: 'Không thể tự hạ quyền quản trị của chính mình' });
  }

  const user = UserModel.findById(id);
  if (!user) return res.status(404).json({ error: 'Không tìm thấy người dùng' });

  const validRoles = ['user', 'volunteer', 'admin'];
  const role = validRoles.includes(req.body.role) ? req.body.role : user.role;
  const isVerified = req.body.is_verified !== undefined ? (req.body.is_verified ? 1 : 0) : user.is_verified;
  const isLocked = req.body.is_locked !== undefined ? (req.body.is_locked ? 1 : 0) : user.is_locked;

  UserModel.updateAdminFields(id, { role, isVerified, isLocked });
  res.json({ id, role, is_verified: isVerified, is_locked: isLocked });
}

export function listComments(_req, res) {
  res.json(CommentModel.findRecentForAdmin());
}

export function toggleComment(req, res) {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: 'ID không hợp lệ' });
  const cm = CommentModel.findById(id);
  if (!cm) return res.status(404).json({ error: 'Không tìm thấy bình luận' });

  const nextHidden = cm.is_hidden ? 0 : 1;
  CommentModel.setHidden(id, nextHidden);
  res.json({ id, is_hidden: nextHidden });
}
