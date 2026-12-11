import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import { db, initDatabase } from './db.js';
import {
  UPLOADS_DIR,
  deleteUploadedFiles,
  formatPostForViewer,
  haversineKm,
  optionalAuth,
  parseId,
  requireAdmin,
  requireAuth,
  signToken,
  toVietnamDateKey,
  upload,
} from './helpers.js';

initDatabase();

const app = express();
const PORT = Number(process.env.PORT) || 5000;

app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(UPLOADS_DIR));
app.use(express.static('./public')); // Phục vụ thẳng giao diện HTML/CSS/JS thuần!

// ==================== 1. HEALTH & DANH MỤC ====================
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, time: new Date().toISOString() });
});

app.get('/api/categories', (_req, res) => {
  const rows = db.prepare('SELECT * FROM categories ORDER BY id ASC').all();
  res.json(rows);
});

// ==================== 2. XÁC THỰC (AUTH + JWT) ====================
app.post('/api/auth/register', (req, res) => {
  const name = String(req.body.name || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  const phone = String(req.body.phone || '').trim() || null;
  const role = req.body.role === 'volunteer' ? 'volunteer' : 'user';

  if (name.length < 2) return res.status(400).json({ error: 'Tên tối thiểu 2 ký tự' });
  if (!email.includes('@')) return res.status(400).json({ error: 'Email không hợp lệ' });
  if (password.length < 6) return res.status(400).json({ error: 'Mật khẩu tối thiểu 6 ký tự' });

  const exists = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (exists) return res.status(409).json({ error: 'Email này đã được đăng ký' });

  const hash = bcrypt.hashSync(password, 10);
  const info = db
    .prepare('INSERT INTO users (name, email, password_hash, phone, role) VALUES (?, ?, ?, ?, ?)')
    .run(name, email, hash, phone, role);

  const user = db
    .prepare('SELECT id, name, email, phone, role, is_verified, is_locked FROM users WHERE id = ?')
    .get(Number(info.lastInsertRowid));

  res.status(201).json({ token: signToken(user), user });
});

app.post('/api/auth/login', (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');

  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'Email hoặc mật khẩu không đúng' });
  }
  if (user.is_locked) {
    return res.status(403).json({ error: 'Tài khoản đã bị khóa bởi quản trị viên' });
  }

  const { password_hash: _hidden, ...safeUser } = user;
  res.json({ token: signToken(safeUser), user: safeUser });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

// ==================== 3. ĐIỂM CỨU TRỢ (PINS) ====================
app.get('/api/posts', optionalAuth, (req, res) => {
  const { status, urgency, categoryId, search, lat, lng, radiusKm } = req.query;

  const conditions = ['p.is_hidden = 0'];
  const params = [];

  if (status && status !== 'all') {
    conditions.push('p.status = ?');
    params.push(status);
  }
  if (urgency && urgency !== 'all') {
    conditions.push('p.urgency = ?');
    params.push(urgency);
  }
  if (categoryId && categoryId !== 'all') {
    conditions.push('p.category_id = ?');
    params.push(Number(categoryId));
  }
  if (search && search.trim()) {
    const q = `%${search.trim()}%`;
    const isPrivileged = req.user && (req.user.role === 'admin' || (req.user.role === 'volunteer' && req.user.is_verified));
    if (isPrivileged) {
      conditions.push('(p.title LIKE ? OR p.description LIKE ? OR p.address LIKE ? OR p.district LIKE ?)');
      params.push(q, q, q, q);
    } else if (req.user) {
      conditions.push('(p.title LIKE ? OR p.description LIKE ? OR p.district LIKE ? OR ((p.is_sensitive = 0 OR p.reporter_id = ?) AND p.address LIKE ?))');
      params.push(q, q, q, req.user.id, q);
    } else {
      conditions.push('(p.title LIKE ? OR p.description LIKE ? OR p.district LIKE ? OR (p.is_sensitive = 0 AND p.address LIKE ?))');
      params.push(q, q, q, q);
    }
  }

  const userLat = lat !== undefined && String(lat).trim() !== '' ? Number(lat) : null;
  const userLng = lng !== undefined && String(lng).trim() !== '' ? Number(lng) : null;
  const maxRadius = radiusKm !== undefined && String(radiusKm).trim() !== '' ? Number(radiusKm) : null;
  const hasCoords = Number.isFinite(userLat) && Number.isFinite(userLng);
  const hasRadius = hasCoords && Number.isFinite(maxRadius) && maxRadius > 0;

  const sql = `
    SELECT p.*, c.name AS category_name, c.slug AS category_slug,
           u.name AS reporter_name, u.is_verified AS reporter_verified,
           (SELECT COUNT(*) FROM comments cm WHERE cm.post_id = p.id AND cm.is_hidden = 0) AS comment_count
    FROM rescue_posts p
    JOIN categories c ON c.id = p.category_id
    JOIN users u ON u.id = p.reporter_id
    WHERE ${conditions.join(' AND ')}
    ORDER BY CASE WHEN p.urgency = 'urgent' THEN 0 ELSE 1 END, p.created_at DESC
    ${hasRadius ? '' : 'LIMIT 300'}
  `;
  const rows = db.prepare(sql).all(...params);

  let posts = rows.map((row) => {
    const safe = formatPostForViewer(row, req.user);
    if (hasCoords) {
      safe.distance_km = Number(haversineKm(userLat, userLng, safe.latitude, safe.longitude).toFixed(2));
    }
    return safe;
  });

  if (hasRadius) {
    posts = posts
      .filter((p) => p.distance_km <= maxRadius)
      .sort((a, b) => a.distance_km - b.distance_km)
      .slice(0, 300);
  }

  res.json(posts);
});

app.get('/api/posts/:id', optionalAuth, (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: 'ID không hợp lệ' });

  const post = db
    .prepare(`
      SELECT p.*, c.name AS category_name, c.slug AS category_slug,
             u.name AS reporter_name, u.is_verified AS reporter_verified,
             v.name AS volunteer_name
      FROM rescue_posts p
      JOIN categories c ON c.id = p.category_id
      JOIN users u ON u.id = p.reporter_id
      LEFT JOIN users v ON v.id = p.assigned_volunteer_id
      WHERE p.id = ?
    `)
    .get(id);

  if (!post || (post.is_hidden && req.user?.role !== 'admin')) {
    return res.status(404).json({ error: 'Không tìm thấy điểm cứu trợ' });
  }

  const images = db.prepare('SELECT id, url FROM images WHERE post_id = ?').all(id);
  const comments = db
    .prepare(`
      SELECT cm.id, cm.content, cm.created_at, u.name AS user_name, u.is_verified AS user_verified
      FROM comments cm
      JOIN users u ON u.id = cm.user_id
      WHERE cm.post_id = ? AND cm.is_hidden = 0
      ORDER BY cm.created_at ASC
    `)
    .all(id)
    .map((cm) => ({
      ...cm,
      images: db.prepare('SELECT id, url FROM images WHERE comment_id = ?').all(cm.id),
    }));

  const status_logs = db
    .prepare(`
      SELECT l.id, l.old_status, l.new_status, l.note, l.created_at, u.name AS changed_by_name
      FROM rescue_status_logs l
      JOIN users u ON u.id = l.changed_by_id
      WHERE l.post_id = ?
      ORDER BY l.created_at ASC
    `)
    .all(id);

  res.json({ ...formatPostForViewer(post, req.user), images, comments, status_logs });
});

app.post('/api/posts', requireAuth, upload.array('images', 4), (req, res, next) => {
  const uploadedUrls = (req.files || []).map((f) => `/uploads/${f.filename}`);
  const fail = (status, error) => {
    deleteUploadedFiles(uploadedUrls);
    return res.status(status).json({ error });
  };

  const title = String(req.body.title || '').trim();
  const description = String(req.body.description || '').trim();
  const address = String(req.body.address || '').trim();
  const district = String(req.body.district || 'Hải Châu').trim();
  const rawCatId = req.body.categoryId;
  const categoryId = rawCatId === undefined || rawCatId === '' ? 1 : parseId(rawCatId);
  const urgency = req.body.urgency === 'urgent' ? 'urgent' : 'normal';
  const rawLat = String(req.body.latitude ?? '').trim();
  const rawLng = String(req.body.longitude ?? '').trim();
  const latitude = rawLat === '' ? NaN : Number(rawLat);
  const longitude = rawLng === '' ? NaN : Number(rawLng);
  const contactPhone = String(req.body.contactPhone || req.user.phone || '').trim() || null;
  const isSensitive = req.body.isSensitive === 'true' || req.body.isSensitive === true ? 1 : 0;

  if (title.length < 4) return fail(400, 'Tiêu đề tối thiểu 4 ký tự');
  if (description.length < 8) return fail(400, 'Mô tả tối thiểu 8 ký tự');
  if (address.length < 3) return fail(400, 'Vui lòng nhập địa chỉ cụ thể');
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
    return fail(400, 'Tọa độ GPS không hợp lệ');
  }
  if (!categoryId || !db.prepare('SELECT id FROM categories WHERE id = ?').get(categoryId)) {
    return fail(400, 'Danh mục loài vật không hợp lệ');
  }

  const now = new Date().toISOString();
  let postId;
  db.exec('BEGIN');
  try {
    const info = db
      .prepare(`
        INSERT INTO rescue_posts
          (title, description, category_id, urgency, latitude, longitude, address, district, contact_phone, is_sensitive, reporter_id, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(title, description, categoryId, urgency, latitude, longitude, address, district, contactPhone, isSensitive, req.user.id, now);

    postId = Number(info.lastInsertRowid);

    // Lưu ảnh tải lên
    const insImg = db.prepare('INSERT INTO images (url, post_id) VALUES (?, ?)');
    for (const url of uploadedUrls) {
      insImg.run(url, postId);
    }

    // Ghi nhật ký vòng đời ban đầu
    db.prepare(
      'INSERT INTO rescue_status_logs (old_status, new_status, note, post_id, changed_by_id, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(null, 'pending', 'Tạo điểm báo cáo cứu trợ mới', postId, req.user.id, now);

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    deleteUploadedFiles(uploadedUrls);
    return next(err);
  }

  const created = db.prepare('SELECT * FROM rescue_posts WHERE id = ?').get(postId);
  const images = db.prepare('SELECT id, url FROM images WHERE post_id = ?').all(postId);
  res.status(201).json({ ...formatPostForViewer(created, req.user), images });
});

app.patch('/api/posts/:id/status', requireAuth, (req, res, next) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: 'ID không hợp lệ' });

  const validStatuses = ['pending', 'accepted', 'treating', 'rescued'];
  const status = String(req.body.status || '');
  const note = String(req.body.note || '').trim() || null;
  if (!validStatuses.includes(status)) {
    return res.status(400).json({ error: 'Trạng thái không hợp lệ' });
  }

  const post = db.prepare('SELECT * FROM rescue_posts WHERE id = ? AND is_hidden = 0').get(id);
  if (!post) return res.status(404).json({ error: 'Không tìm thấy điểm cứu trợ' });

  const canUpdate =
    req.user.role === 'admin' ||
    (req.user.role === 'volunteer' && req.user.is_verified) ||
    post.reporter_id === req.user.id;

  if (!canUpdate) {
    return res.status(403).json({
      error: 'Chỉ Tình nguyện viên đã xác minh, Admin hoặc người tạo bài mới được cập nhật trạng thái',
    });
  }

  let volunteerId = post.assigned_volunteer_id;
  if ((status === 'accepted' || status === 'treating') && !volunteerId) {
    if (req.user.role === 'volunteer' || req.user.role === 'admin') volunteerId = req.user.id;
  }

  db.exec('BEGIN');
  try {
    db.prepare('UPDATE rescue_posts SET status = ?, assigned_volunteer_id = ? WHERE id = ?').run(
      status, volunteerId, id
    );
    db.prepare(
      'INSERT INTO rescue_status_logs (old_status, new_status, note, post_id, changed_by_id, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(post.status, status, note, id, req.user.id, new Date().toISOString());
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    return next(err);
  }

  res.json({ ok: true, id, status });
});

app.delete('/api/posts/:id', requireAuth, (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: 'ID không hợp lệ' });

  const post = db.prepare('SELECT * FROM rescue_posts WHERE id = ?').get(id);
  if (!post) return res.status(404).json({ error: 'Không tìm thấy điểm cứu trợ' });

  if (req.user.role !== 'admin' && post.reporter_id !== req.user.id) {
    return res.status(403).json({ error: 'Bạn không có quyền xóa điểm cứu trợ này' });
  }

  const postImgs = db.prepare('SELECT url FROM images WHERE post_id = ?').all(id);
  const commentImgs = db
    .prepare('SELECT i.url FROM images i JOIN comments c ON c.id = i.comment_id WHERE c.post_id = ?')
    .all(id);

  db.prepare('DELETE FROM rescue_posts WHERE id = ?').run(id);
  deleteUploadedFiles([...postImgs, ...commentImgs].map((x) => x.url));

  res.json({ deleted: true, id });
});

// ==================== 4. BÌNH LUẬN ====================
app.post('/api/posts/:id/comments', requireAuth, upload.array('images', 2), (req, res, next) => {
  const uploadedUrls = (req.files || []).map((f) => `/uploads/${f.filename}`);
  const fail = (status, error) => {
    deleteUploadedFiles(uploadedUrls);
    return res.status(status).json({ error });
  };

  const postId = parseId(req.params.id);
  if (!postId) return fail(400, 'ID không hợp lệ');

  const content = String(req.body.content || '').trim();
  if (!content) return fail(400, 'Nội dung bình luận không được trống');

  const post = db.prepare('SELECT id FROM rescue_posts WHERE id = ? AND is_hidden = 0').get(postId);
  if (!post) return fail(404, 'Không tìm thấy điểm cứu trợ');

  let commentId;
  const images = [];
  db.exec('BEGIN');
  try {
    const info = db
      .prepare('INSERT INTO comments (content, post_id, user_id, created_at) VALUES (?, ?, ?, ?)')
      .run(content, postId, req.user.id, new Date().toISOString());
    commentId = Number(info.lastInsertRowid);

    const insImg = db.prepare('INSERT INTO images (url, comment_id) VALUES (?, ?)');
    for (const url of uploadedUrls) {
      insImg.run(url, commentId);
      images.push({ url });
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    deleteUploadedFiles(uploadedUrls);
    return next(err);
  }

  res.status(201).json({
    id: commentId,
    content,
    user_name: req.user.name,
    user_verified: req.user.is_verified,
    images,
  });
});

// ==================== 5. CỔNG QUẢN TRỊ ADMIN ====================
app.get('/api/admin/stats', requireAuth, requireAdmin, (_req, res) => {
  const posts = db.prepare('SELECT status, urgency, district, is_hidden, created_at FROM rescue_posts').all();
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

  const totalUsers = db.prepare('SELECT COUNT(*) AS c FROM users').get().c;
  const verifiedVolunteers = db.prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'volunteer' AND is_verified = 1").get().c;

  res.json({
    summary: {
      totalPosts: visible.length,
      hiddenPosts: posts.length - visible.length,
      urgentCount,
      rescuedCount: byStatus.rescued,
      totalUsers,
      verifiedVolunteers,
    },
    byStatus,
    byDistrict,
    byDay,
  });
});

app.get('/api/admin/posts', requireAuth, requireAdmin, (_req, res) => {
  const rows = db
    .prepare(`
      SELECT p.*, u.name AS reporter_name
      FROM rescue_posts p
      JOIN users u ON u.id = p.reporter_id
      ORDER BY p.created_at DESC
    `)
    .all();
  res.json(rows);
});

app.patch('/api/admin/posts/:id/moderate', requireAuth, requireAdmin, (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: 'ID không hợp lệ' });

  const post = db.prepare('SELECT * FROM rescue_posts WHERE id = ?').get(id);
  if (!post) return res.status(404).json({ error: 'Không tìm thấy bài đăng' });

  const isHidden = req.body.is_hidden !== undefined ? (req.body.is_hidden ? 1 : 0) : post.is_hidden;
  const isSensitive = req.body.is_sensitive !== undefined ? (req.body.is_sensitive ? 1 : 0) : post.is_sensitive;

  db.prepare('UPDATE rescue_posts SET is_hidden = ?, is_sensitive = ? WHERE id = ?').run(isHidden, isSensitive, id);
  res.json({ id, is_hidden: isHidden, is_sensitive: isSensitive });
});

app.get('/api/admin/users', requireAuth, requireAdmin, (_req, res) => {
  const rows = db
    .prepare(`
      SELECT u.id, u.name, u.email, u.phone, u.role, u.is_verified, u.is_locked, u.created_at,
             (SELECT COUNT(*) FROM rescue_posts p WHERE p.reporter_id = u.id) AS post_count
      FROM users u
      ORDER BY u.id ASC
    `)
    .all();
  res.json(rows);
});

app.patch('/api/admin/users/:id', requireAuth, requireAdmin, (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: 'ID không hợp lệ' });
  if (id === req.user.id && req.body.is_locked) {
    return res.status(400).json({ error: 'Không thể tự khóa tài khoản của chính mình' });
  }
  if (id === req.user.id && req.body.role && req.body.role !== 'admin') {
    return res.status(400).json({ error: 'Không thể tự hạ quyền quản trị của chính mình' });
  }

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  if (!user) return res.status(404).json({ error: 'Không tìm thấy người dùng' });

  const validRoles = ['user', 'volunteer', 'admin'];
  const role = validRoles.includes(req.body.role) ? req.body.role : user.role;
  const isVerified = req.body.is_verified !== undefined ? (req.body.is_verified ? 1 : 0) : user.is_verified;
  const isLocked = req.body.is_locked !== undefined ? (req.body.is_locked ? 1 : 0) : user.is_locked;

  db.prepare('UPDATE users SET role = ?, is_verified = ?, is_locked = ? WHERE id = ?').run(
    role, isVerified, isLocked, id
  );
  res.json({ id, role, is_verified: isVerified, is_locked: isLocked });
});

app.get('/api/admin/comments', requireAuth, requireAdmin, (_req, res) => {
  const rows = db
    .prepare(`
      SELECT cm.id, cm.content, cm.is_hidden, cm.created_at, u.name AS user_name, p.id AS post_id, p.title AS post_title
      FROM comments cm
      JOIN users u ON u.id = cm.user_id
      JOIN rescue_posts p ON p.id = cm.post_id
      ORDER BY cm.created_at DESC
      LIMIT 100
    `)
    .all();
  res.json(rows);
});

app.patch('/api/admin/comments/:id/toggle', requireAuth, requireAdmin, (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: 'ID không hợp lệ' });
  const cm = db.prepare('SELECT id, is_hidden FROM comments WHERE id = ?').get(id);
  if (!cm) return res.status(404).json({ error: 'Không tìm thấy bình luận' });

  const nextHidden = cm.is_hidden ? 0 : 1;
  db.prepare('UPDATE comments SET is_hidden = ? WHERE id = ?').run(nextHidden, id);
  res.json({ id, is_hidden: nextHidden });
});

// Bắt lỗi Multer / lỗi chung
app.use((err, _req, res, _next) => {
  if (err.name === 'MulterError') return res.status(400).json({ error: `Lỗi tải ảnh: ${err.message}` });
  if (err.status && err.status >= 400 && err.status < 500) {
    return res.status(err.status).json({ error: err.message });
  }
  console.error('[Server Error]', err);
  res.status(500).json({ error: 'Lỗi máy chủ' });
});

app.listen(PORT, () => {
  console.log(`PawMap Đà Nẵng đang chạy tại http://localhost:${PORT}`);
});
