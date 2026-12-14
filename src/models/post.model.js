import { db } from '../config/db.js';

export const PostModel = {
  findPublic({ status, urgency, categoryId, search, viewer, applyLimit = true }) {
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
      const isPrivileged = viewer && (viewer.role === 'admin' || (viewer.role === 'volunteer' && viewer.is_verified));
      if (isPrivileged) {
        conditions.push('(p.title LIKE ? OR p.description LIKE ? OR p.address LIKE ? OR p.district LIKE ?)');
        params.push(q, q, q, q);
      } else if (viewer) {
        conditions.push('(p.title LIKE ? OR p.description LIKE ? OR p.district LIKE ? OR ((p.is_sensitive = 0 OR p.reporter_id = ?) AND p.address LIKE ?))');
        params.push(q, q, q, viewer.id, q);
      } else {
        conditions.push('(p.title LIKE ? OR p.description LIKE ? OR p.district LIKE ? OR (p.is_sensitive = 0 AND p.address LIKE ?))');
        params.push(q, q, q, q);
      }
    }

    const sql = `
      SELECT p.*, c.name AS category_name, c.slug AS category_slug,
             u.name AS reporter_name, u.is_verified AS reporter_verified,
             (SELECT COUNT(*) FROM comments cm WHERE cm.post_id = p.id AND cm.is_hidden = 0) AS comment_count
      FROM rescue_posts p
      JOIN categories c ON c.id = p.category_id
      JOIN users u ON u.id = p.reporter_id
      WHERE ${conditions.join(' AND ')}
      ORDER BY CASE WHEN p.urgency = 'urgent' THEN 0 ELSE 1 END, p.created_at DESC
      ${applyLimit ? 'LIMIT 300' : ''}
    `;
    return db.prepare(sql).all(...params);
  },

  findById(id) {
    return db.prepare('SELECT * FROM rescue_posts WHERE id = ?').get(id) || null;
  },

  findVisibleById(id) {
    return db.prepare('SELECT * FROM rescue_posts WHERE id = ? AND is_hidden = 0').get(id) || null;
  },

  findDetailById(id) {
    return db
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
      .get(id) || null;
  },

  findImagesByPostId(postId) {
    return db.prepare('SELECT id, url FROM images WHERE post_id = ?').all(postId);
  },

  findAllImageUrlsForPost(postId) {
    const postImgs = db.prepare('SELECT url FROM images WHERE post_id = ?').all(postId);
    const commentImgs = db
      .prepare('SELECT i.url FROM images i JOIN comments c ON c.id = i.comment_id WHERE c.post_id = ?')
      .all(postId);
    return [...postImgs, ...commentImgs].map((x) => x.url);
  },

  findStatusLogs(postId) {
    return db
      .prepare(`
        SELECT l.id, l.old_status, l.new_status, l.note, l.created_at, u.name AS changed_by_name
        FROM rescue_status_logs l
        JOIN users u ON u.id = l.changed_by_id
        WHERE l.post_id = ?
        ORDER BY l.created_at ASC
      `)
      .all(postId);
  },

  createWithImagesAndLog(data, uploadedUrls, now) {
    db.exec('BEGIN');
    try {
      const info = db
        .prepare(`
          INSERT INTO rescue_posts
            (title, description, category_id, urgency, latitude, longitude, address, district, contact_phone, is_sensitive, reporter_id, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          data.title, data.description, data.categoryId, data.urgency,
          data.latitude, data.longitude, data.address, data.district,
          data.contactPhone, data.isSensitive, data.reporterId, now
        );

      const postId = Number(info.lastInsertRowid);
      const insImg = db.prepare('INSERT INTO images (url, post_id) VALUES (?, ?)');
      for (const url of uploadedUrls) insImg.run(url, postId);

      db.prepare(
        'INSERT INTO rescue_status_logs (old_status, new_status, note, post_id, changed_by_id, created_at) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(null, 'pending', 'Tạo điểm báo cáo cứu trợ mới', postId, data.reporterId, now);

      db.exec('COMMIT');
      return {
        post: this.findById(postId),
        images: this.findImagesByPostId(postId),
      };
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  },

  updateStatusWithLog(id, { oldStatus, newStatus, volunteerId, note, changedById }) {
    db.exec('BEGIN');
    try {
      db.prepare('UPDATE rescue_posts SET status = ?, assigned_volunteer_id = ? WHERE id = ?').run(
        newStatus, volunteerId, id
      );
      db.prepare(
        'INSERT INTO rescue_status_logs (old_status, new_status, note, post_id, changed_by_id, created_at) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(oldStatus, newStatus, note, id, changedById, new Date().toISOString());
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  },

  deleteById(id) {
    db.prepare('DELETE FROM rescue_posts WHERE id = ?').run(id);
  },

  findAllForStats() {
    return db.prepare('SELECT status, urgency, district, is_hidden, created_at FROM rescue_posts').all();
  },

  findAllForAdmin() {
    return db
      .prepare(`
        SELECT p.*, u.name AS reporter_name
        FROM rescue_posts p
        JOIN users u ON u.id = p.reporter_id
        ORDER BY p.created_at DESC
      `)
      .all();
  },

  moderate(id, { isHidden, isSensitive }) {
    db.prepare('UPDATE rescue_posts SET is_hidden = ?, is_sensitive = ? WHERE id = ?').run(
      isHidden, isSensitive, id
    );
  },
};
