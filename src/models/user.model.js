import { db } from '../config/db.js';

export const UserModel = {
  findById(id) {
    return db.prepare('SELECT * FROM users WHERE id = ?').get(id) || null;
  },

  findSafeById(id) {
    return db
      .prepare('SELECT id, name, email, phone, role, is_verified, is_locked FROM users WHERE id = ?')
      .get(id) || null;
  },

  findByEmail(email) {
    return db.prepare('SELECT * FROM users WHERE email = ?').get(email) || null;
  },

  create({ name, email, passwordHash, phone, role }) {
    const info = db
      .prepare('INSERT INTO users (name, email, password_hash, phone, role) VALUES (?, ?, ?, ?, ?)')
      .run(name, email, passwordHash, phone, role);
    return this.findSafeById(Number(info.lastInsertRowid));
  },

  findAllWithPostCount() {
    return db
      .prepare(`
        SELECT u.id, u.name, u.email, u.phone, u.role, u.is_verified, u.is_locked, u.created_at,
               (SELECT COUNT(*) FROM rescue_posts p WHERE p.reporter_id = u.id) AS post_count
        FROM users u
        ORDER BY u.id ASC
      `)
      .all();
  },

  updateAdminFields(id, { role, isVerified, isLocked }) {
    db.prepare('UPDATE users SET role = ?, is_verified = ?, is_locked = ? WHERE id = ?').run(
      role, isVerified, isLocked, id
    );
  },

  countAll() {
    return db.prepare('SELECT COUNT(*) AS c FROM users').get().c;
  },

  countVerifiedVolunteers() {
    return db.prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'volunteer' AND is_verified = 1").get().c;
  },
};
