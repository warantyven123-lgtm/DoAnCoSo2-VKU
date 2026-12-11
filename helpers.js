import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import jwt from 'jsonwebtoken';
import multer from 'multer';
import { db } from './db.js';

if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
  throw new Error('FATAL: Thiếu biến môi trường JWT_SECRET ở chế độ production');
}
export const JWT_SECRET = process.env.JWT_SECRET || 'vku-pawmap-dev-secret-2026';

// 1. Tạo & đọc JWT Token
export function signToken(user) {
  return jwt.sign({ id: user.id, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
}

function getUserFromHeader(authHeader) {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  try {
    const payload = jwt.verify(authHeader.slice(7), JWT_SECRET);
    return db
      .prepare('SELECT id, name, email, phone, role, is_verified, is_locked FROM users WHERE id = ?')
      .get(payload.id) || null;
  } catch {
    return null;
  }
}

export function optionalAuth(req, _res, next) {
  const user = getUserFromHeader(req.headers.authorization);
  if (user && !user.is_locked) req.user = user;
  next();
}

export function requireAuth(req, res, next) {
  const user = getUserFromHeader(req.headers.authorization);
  if (!user) return res.status(401).json({ error: 'Vui lòng đăng nhập để tiếp tục' });
  if (user.is_locked) return res.status(403).json({ error: 'Tài khoản đã bị khóa bởi quản trị viên' });
  req.user = user;
  next();
}

export function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Chỉ Quản trị viên mới có quyền truy cập' });
  }
  next();
}

// 2. Kiểm tra ID số nguyên dương
export function parseId(raw) {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

// 3. Tính khoảng cách Haversine (km) giữa 2 tọa độ GPS
export function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// 4. Cơ chế Geo-Blurring (HMAC-SHA256): làm mờ tọa độ ~220-350m cho ca nhạy cảm
export function canSeeExactLocation(post, viewer) {
  if (!post.is_sensitive) return true;
  if (!viewer) return false;
  if (viewer.role === 'admin') return true;
  if (viewer.role === 'volunteer' && viewer.is_verified) return true;
  if (viewer.id === post.reporter_id) return true;
  return false;
}

export function formatPostForViewer(post, viewer) {
  if (canSeeExactLocation(post, viewer)) {
    return { ...post, is_blurred: false };
  }
  const hash = crypto.createHmac('sha256', JWT_SECRET).update(`blur:${post.id}`).digest();
  const angle = (hash.readUInt16BE(0) / 65535) * 2 * Math.PI;
  const radiusDeg = 0.002 + (hash.readUInt16BE(2) / 65535) * 0.0012;
  return {
    ...post,
    latitude: Number((post.latitude + Math.cos(angle) * radiusDeg).toFixed(5)),
    longitude: Number((post.longitude + Math.sin(angle) * radiusDeg).toFixed(5)),
    address: `Khu vực ${post.district}, Đà Nẵng (đã làm mờ tọa độ bảo vệ)`,
    contact_phone: null,
    is_blurred: true,
  };
}

// 5. Upload & xóa file ảnh bằng Multer (tối đa 4 ảnh, mỗi ảnh <= 5MB)
export const UPLOADS_DIR = path.resolve('./uploads');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const ALLOWED_MIME_EXT = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const ext = ALLOWED_MIME_EXT[file.mimetype] || '.jpg';
    cb(null, `${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`);
  },
});

export const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 4 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME_EXT[file.mimetype]) return cb(null, true);
    const err = new Error('Chỉ chấp nhận file hình ảnh (JPG, PNG, WEBP, GIF)');
    err.status = 400;
    cb(err);
  },
});

export function deleteUploadedFiles(urls = []) {
  for (const url of urls) {
    if (!url || !url.startsWith('/uploads/')) continue;
    const filePath = path.join(UPLOADS_DIR, path.basename(url));
    fs.unlink(filePath, () => {});
  }
}

// 6. Format ngày theo múi giờ Việt Nam (UTC+7)
const VN_DATE_FMT = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
export function toVietnamDateKey(dateInput) {
  return VN_DATE_FMT.format(new Date(dateInput));
}
