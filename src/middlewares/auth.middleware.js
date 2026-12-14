import jwt from 'jsonwebtoken';
import { UserModel } from '../models/user.model.js';

if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
  throw new Error('FATAL: Thiếu biến môi trường JWT_SECRET ở chế độ production');
}
export const JWT_SECRET = process.env.JWT_SECRET || 'vku-pawmap-dev-secret-2026';

export function signToken(user) {
  return jwt.sign({ id: user.id, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
}

function getUserFromHeader(authHeader) {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  try {
    const payload = jwt.verify(authHeader.slice(7), JWT_SECRET);
    return UserModel.findSafeById(payload.id);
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
