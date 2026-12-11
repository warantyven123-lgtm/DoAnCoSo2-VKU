import jwt from 'jsonwebtoken';
import { prisma } from '../config/prisma.js';

if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
  throw new Error('FATAL: JWT_SECRET environment variable must be set in production');
}

export const JWT_SECRET = process.env.JWT_SECRET || 'vku-animal-rescue-dev-secret-2026';

export function signToken(user) {
  return jwt.sign({ id: user.id, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
}

async function resolveUserFromHeader(authHeader) {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7);
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    return await prisma.user.findUnique({
      where: { id: payload.id },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        isVerified: true,
        isLocked: true,
      },
    });
  } catch {
    return null;
  }
}

export async function optionalAuth(req, _res, next) {
  const user = await resolveUserFromHeader(req.headers.authorization);
  if (user && !user.isLocked) req.user = user;
  next();
}

export async function requireAuth(req, res, next) {
  const user = await resolveUserFromHeader(req.headers.authorization);
  if (!user) {
    return res.status(401).json({ error: 'Vui lòng đăng nhập để tiếp tục' });
  }
  if (user.isLocked) {
    return res.status(403).json({ error: 'Tài khoản của bạn đã bị khóa bởi quản trị viên' });
  }
  req.user = user;
  next();
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Bạn không có quyền thực hiện thao tác này' });
    }
    next();
  };
}
