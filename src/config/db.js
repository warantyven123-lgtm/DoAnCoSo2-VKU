import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import bcrypt from 'bcryptjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.resolve(__dirname, '..', '..', 'pawmap.db');

// Kết nối file cơ sở dữ liệu SQLite (tự tạo file pawmap.db nếu chưa có)
export const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA foreign_keys = ON;');

// Tạo 6 bảng chuẩn ERD theo Đề cương Đồ án Cơ sở 2
export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      name          TEXT NOT NULL,
      email         TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      phone         TEXT,
      role          TEXT NOT NULL DEFAULT 'user', -- user | volunteer | admin
      is_verified   INTEGER NOT NULL DEFAULT 0,   -- 1 = TNV đã xác minh
      is_locked     INTEGER NOT NULL DEFAULT 0,   -- 1 = Tài khoản bị khóa
      created_at    TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS categories (
      id   INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE
    );

    CREATE TABLE IF NOT EXISTS rescue_posts (
      id                    INTEGER PRIMARY KEY AUTOINCREMENT,
      title                 TEXT NOT NULL,
      description           TEXT NOT NULL,
      urgency               TEXT NOT NULL DEFAULT 'normal',  -- urgent | normal
      status                TEXT NOT NULL DEFAULT 'pending', -- pending | accepted | treating | rescued
      latitude              REAL NOT NULL,
      longitude             REAL NOT NULL,
      address               TEXT NOT NULL,
      district              TEXT NOT NULL DEFAULT 'Hải Châu',
      contact_phone         TEXT,
      is_sensitive          INTEGER NOT NULL DEFAULT 0,      -- 1 = Làm mờ tọa độ (Geo-Blurring)
      is_hidden             INTEGER NOT NULL DEFAULT 0,      -- 1 = Admin ẩn tin rác
      category_id           INTEGER NOT NULL REFERENCES categories(id),
      reporter_id           INTEGER NOT NULL REFERENCES users(id),
      assigned_volunteer_id INTEGER REFERENCES users(id),
      created_at            TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS images (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      url        TEXT NOT NULL,
      post_id    INTEGER REFERENCES rescue_posts(id) ON DELETE CASCADE,
      comment_id INTEGER REFERENCES comments(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS comments (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      content    TEXT NOT NULL,
      is_hidden  INTEGER NOT NULL DEFAULT 0,
      post_id    INTEGER NOT NULL REFERENCES rescue_posts(id) ON DELETE CASCADE,
      user_id    INTEGER NOT NULL REFERENCES users(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS rescue_status_logs (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      old_status    TEXT,
      new_status    TEXT NOT NULL,
      note          TEXT,
      post_id       INTEGER NOT NULL REFERENCES rescue_posts(id) ON DELETE CASCADE,
      changed_by_id INTEGER NOT NULL REFERENCES users(id),
      created_at    TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  seedSampleData();
}

// Chèn dữ liệu mẫu Đà Nẵng nếu CSDL còn trống
function seedSampleData() {
  const catCount = db.prepare('SELECT COUNT(*) AS total FROM categories').get().total;
  if (catCount === 0) {
    const insCat = db.prepare('INSERT INTO categories (name, slug) VALUES (?, ?)');
    insCat.run('Chó', 'dog');
    insCat.run('Mèo', 'cat');
    insCat.run('Động vật khác', 'other');
  }

  const userCount = db.prepare('SELECT COUNT(*) AS total FROM users').get().total;
  if (userCount === 0) {
    const hash = bcrypt.hashSync('123456', 10);
    const insUser = db.prepare(
      'INSERT INTO users (name, email, password_hash, phone, role, is_verified) VALUES (?, ?, ?, ?, ?, ?)'
    );
    insUser.run('Quản trị viên Hệ thống', 'admin@vku.udn.vn', hash, '0905000001', 'admin', 1);
    insUser.run('Trạm Cứu Hộ Paws Đà Nẵng', 'tnv@vku.udn.vn', hash, '0905111222', 'volunteer', 1);
    insUser.run('Phòng khám Thú y Sơn Trà', 'thuy@vku.udn.vn', hash, '0905333444', 'volunteer', 1);
    insUser.run('Lê Bảo Khanh', 'user@vku.udn.vn', hash, '0947158505', 'user', 0);
  }

  const postCount = db.prepare('SELECT COUNT(*) AS total FROM rescue_posts').get().total;
  if (postCount > 0) return;

  const daysAgo = (d) => new Date(Date.now() - d * 86400000).toISOString();
  const samplePosts = [
    {
      title: 'Chó cỏ bị tai nạn giao thông gần Cầu Rồng',
      description: 'Bé chó màu vàng khoảng 8kg bị xe máy va quẹt ở chân sau, không tự đứng dậy được. Cần TNV có lồng và xe hỗ trợ đưa đi thú y gấp.',
      category_id: 1, urgency: 'urgent', status: 'pending',
      latitude: 16.0611, longitude: 108.2275,
      address: 'Đầu cầu Rồng, đường Nguyễn Văn Linh, Hải Châu', district: 'Hải Châu',
      contact_phone: '0947158505', is_sensitive: 0, reporter_id: 4, assigned_volunteer_id: null,
      created_at: daysAgo(0),
      comment: { user_id: 2, content: 'Trạm Paws đã nhận tin, đội TNV cách đó 10 phút đang mang lồng qua!' },
    },
    {
      title: 'Đàn mèo con 4 bé bị bỏ rơi trong thùng giấy',
      description: 'Phát hiện 4 bé mèo con khoảng 3 tuần tuổi trong thùng carton gần công viên. Đã đặt tạm sữa ấm, rất cần người nhận foster.',
      category_id: 2, urgency: 'urgent', status: 'pending',
      latitude: 16.0748, longitude: 108.2412,
      address: 'Công viên Biển Đông, đường Võ Nguyên Giáp, Sơn Trà', district: 'Sơn Trà',
      contact_phone: '0947158505', is_sensitive: 1, reporter_id: 4, assigned_volunteer_id: null,
      created_at: daysAgo(0),
    },
    {
      title: 'Chó Poodle đi lạc có vòng cổ màu đỏ',
      description: 'Bé Poodle màu nâu đỏ đi lạc gần cổng trường VKU, rất ngoan và quấn người. Hiện đang giữ tạm tại quán cà phê đối diện.',
      category_id: 1, urgency: 'normal', status: 'accepted',
      latitude: 15.9752, longitude: 108.2531,
      address: '470 Trần Đại Nghĩa, Hòa Quý, Ngũ Hành Sơn (gần VKU)', district: 'Ngũ Hành Sơn',
      contact_phone: '0905111222', is_sensitive: 0, reporter_id: 4, assigned_volunteer_id: 2,
      created_at: daysAgo(1),
      comment: { user_id: 2, content: 'Đã tiếp nhận ca và đăng tin tìm chủ trên nhóm Ngũ Hành Sơn.' },
    },
    {
      title: 'Mèo mướp bị thương ở chân, nghi bị bạo hành',
      description: 'Bé mèo mướp trốn dưới gầm xe trong kiệt nhỏ, chân trước sưng to và rất hoảng sợ. Bật Geo-Blurring để bảo vệ vị trí.',
      category_id: 2, urgency: 'urgent', status: 'treating',
      latitude: 16.0668, longitude: 108.1986,
      address: 'Kiệt 120 Điện Biên Phủ, Thanh Khê', district: 'Thanh Khê',
      contact_phone: '0905333444', is_sensitive: 1, reporter_id: 2, assigned_volunteer_id: 3,
      created_at: daysAgo(2),
      comment: { user_id: 3, content: 'Bé đã được chụp X-quang tại phòng khám, không gãy xương, đang truyền dịch.' },
    },
    {
      title: 'Chó mẹ sinh con tại bãi đất trống Ngã Ba Huế',
      description: 'Chó mẹ khá gầy cùng 3 chó con mới sinh ở bãi đất trống, cần thức ăn và chuyển đến nơi trú ẩn trước mùa mưa.',
      category_id: 1, urgency: 'normal', status: 'pending',
      latitude: 16.0604, longitude: 108.1745,
      address: 'Khu vực đường Tôn Đức Thắng, Liên Chiểu', district: 'Liên Chiểu',
      contact_phone: '0947158505', is_sensitive: 0, reporter_id: 4, assigned_volunteer_id: null,
      created_at: daysAgo(2),
    },
    {
      title: 'Chim bồ câu bị gãy cánh rơi trước sân chung cư',
      description: 'Nhặt được bé bồ câu bị thương cánh phải không bay được, đã cho uống nước và đặt tạm trong hộp thoáng khí.',
      category_id: 3, urgency: 'normal', status: 'treating',
      latitude: 16.0175, longitude: 108.2094,
      address: 'Khu đô thị Hòa Xuân, Cẩm Lệ', district: 'Cẩm Lệ',
      contact_phone: '0905333444', is_sensitive: 0, reporter_id: 4, assigned_volunteer_id: 3,
      created_at: daysAgo(3),
    },
    {
      title: 'Mèo Anh lông ngắn đi lạc gần Chợ Hàn',
      description: 'Bé mèo màu xám xanh đi lạc vào sạp hàng, sức khỏe tốt. Đã được trạm tiếp nhận và trao trả về chủ thành công.',
      category_id: 2, urgency: 'normal', status: 'rescued',
      latitude: 16.0683, longitude: 108.2244,
      address: '119 Trần Phú, Hải Châu (gần Chợ Hàn)', district: 'Hải Châu',
      contact_phone: '0905111222', is_sensitive: 0, reporter_id: 4, assigned_volunteer_id: 2,
      created_at: daysAgo(4),
      comment: { user_id: 2, content: 'Chủ bé đã đến nhận lại và xác minh đúng sổ tiêm phòng!' },
    },
    {
      title: 'Chó ta bị kẹt dưới mương đường Ngô Quyền',
      description: 'Nghe tiếng kêu cứu dưới mương cạn, 2 bạn TNV đã hỗ trợ kéo bé lên an toàn và đưa về trạm chăm sóc.',
      category_id: 1, urgency: 'urgent', status: 'rescued',
      latitude: 16.0812, longitude: 108.2341,
      address: 'Đường Ngô Quyền, An Hải Bắc, Sơn Trà', district: 'Sơn Trà',
      contact_phone: '0905111222', is_sensitive: 0, reporter_id: 2, assigned_volunteer_id: 2,
      created_at: daysAgo(5),
    },
  ];

  const insPost = db.prepare(`
    INSERT INTO rescue_posts
      (title, description, category_id, urgency, status, latitude, longitude, address, district, contact_phone, is_sensitive, reporter_id, assigned_volunteer_id, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insLog = db.prepare(
    'INSERT INTO rescue_status_logs (old_status, new_status, note, post_id, changed_by_id, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  );
  const insComment = db.prepare(
    'INSERT INTO comments (content, post_id, user_id, created_at) VALUES (?, ?, ?, ?)'
  );

  for (const p of samplePosts) {
    const res = insPost.run(
      p.title, p.description, p.category_id, p.urgency, p.status,
      p.latitude, p.longitude, p.address, p.district, p.contact_phone,
      p.is_sensitive, p.reporter_id, p.assigned_volunteer_id, p.created_at
    );
    const postId = Number(res.lastInsertRowid);

    insLog.run(null, 'pending', 'Tạo điểm báo cáo cứu trợ', postId, p.reporter_id, p.created_at);
    if (['accepted', 'treating', 'rescued'].includes(p.status)) {
      insLog.run('pending', 'accepted', 'TNV tiếp nhận ca cứu hộ', postId, p.assigned_volunteer_id || 1, p.created_at);
    }
    if (['treating', 'rescued'].includes(p.status)) {
      insLog.run('accepted', 'treating', 'Đã đưa đi điều trị tại thú y', postId, p.assigned_volunteer_id || 1, p.created_at);
    }
    if (p.status === 'rescued') {
      insLog.run('treating', 'rescued', 'Bé đã an toàn về chủ / về trạm', postId, p.assigned_volunteer_id || 1, p.created_at);
    }
    if (p.comment) {
      insComment.run(p.comment.content, postId, p.comment.user_id, p.created_at);
    }
  }
  console.log('Đã khởi tạo CSDL SQLite (pawmap.db) với 8 ca cứu trợ mẫu Đà Nẵng.');
}
