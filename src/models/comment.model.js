import { db } from '../config/db.js';

export const CommentModel = {
  findVisibleByPostId(postId) {
    return db
      .prepare(`
        SELECT cm.id, cm.content, cm.created_at, u.name AS user_name, u.is_verified AS user_verified
        FROM comments cm
        JOIN users u ON u.id = cm.user_id
        WHERE cm.post_id = ? AND cm.is_hidden = 0
        ORDER BY cm.created_at ASC
      `)
      .all(postId)
      .map((cm) => ({
        ...cm,
        images: db.prepare('SELECT id, url FROM images WHERE comment_id = ?').all(cm.id),
      }));
  },

  createWithImages({ content, postId, userId }, uploadedUrls) {
    const images = [];
    db.exec('BEGIN');
    try {
      const info = db
        .prepare('INSERT INTO comments (content, post_id, user_id, created_at) VALUES (?, ?, ?, ?)')
        .run(content, postId, userId, new Date().toISOString());
      const commentId = Number(info.lastInsertRowid);

      const insImg = db.prepare('INSERT INTO images (url, comment_id) VALUES (?, ?)');
      for (const url of uploadedUrls) {
        insImg.run(url, commentId);
        images.push({ url });
      }
      db.exec('COMMIT');
      return { id: commentId, images };
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  },

  findRecentForAdmin() {
    return db
      .prepare(`
        SELECT cm.id, cm.content, cm.is_hidden, cm.created_at, u.name AS user_name, p.id AS post_id, p.title AS post_title
        FROM comments cm
        JOIN users u ON u.id = cm.user_id
        JOIN rescue_posts p ON p.id = cm.post_id
        ORDER BY cm.created_at DESC
        LIMIT 100
      `)
      .all();
  },

  findById(id) {
    return db.prepare('SELECT id, is_hidden FROM comments WHERE id = ?').get(id) || null;
  },

  setHidden(id, isHidden) {
    db.prepare('UPDATE comments SET is_hidden = ? WHERE id = ?').run(isHidden, id);
  },
};
