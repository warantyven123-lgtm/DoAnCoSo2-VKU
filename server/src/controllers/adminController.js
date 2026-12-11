import { z } from 'zod';
import { prisma } from '../config/prisma.js';

const VN_DATE_FMT = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });

function toVietnamDateKey(date) {
  return VN_DATE_FMT.format(date);
}

function parseId(raw) {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

const moderatePostSchema = z.object({
  isHidden: z.boolean().optional(),
  isSensitive: z.boolean().optional(),
  urgency: z.enum(['urgent', 'normal']).optional(),
});

const updateUserSchema = z.object({
  role: z.enum(['user', 'volunteer', 'admin']).optional(),
  isVerified: z.boolean().optional(),
  isLocked: z.boolean().optional(),
});

export async function getStats(_req, res, next) {
  try {
    const [posts, totalUsers, verifiedVolunteers, totalComments] = await Promise.all([
      prisma.rescuePost.findMany({
        select: {
          status: true,
          urgency: true,
          district: true,
          isHidden: true,
          isSensitive: true,
          createdAt: true,
        },
      }),
      prisma.user.count(),
      prisma.user.count({ where: { role: 'volunteer', isVerified: true } }),
      prisma.comment.count({ where: { isHidden: false } }),
    ]);

    const visiblePosts = posts.filter((p) => !p.isHidden);

    const byStatus = { pending: 0, accepted: 0, treating: 0, rescued: 0 };
    const byDistrict = {};
    let urgentCount = 0;

    for (const p of visiblePosts) {
      if (byStatus[p.status] !== undefined) byStatus[p.status] += 1;
      if (p.urgency === 'urgent') urgentCount += 1;
      byDistrict[p.district] = (byDistrict[p.district] || 0) + 1;
    }

    // Last 7 days trend in Vietnam timezone (UTC+7)
    const today = new Date();
    const byDay = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today.getTime() - i * 24 * 60 * 60 * 1000);
      const key = toVietnamDateKey(d);
      const [, month, day] = key.split('-');
      const label = `${day}/${month}`;
      const count = visiblePosts.filter((p) => toVietnamDateKey(p.createdAt) === key).length;
      byDay.push({ date: key, label, count });
    }

    res.json({
      summary: {
        totalPosts: visiblePosts.length,
        hiddenPosts: posts.length - visiblePosts.length,
        urgentCount,
        rescuedCount: byStatus.rescued,
        totalUsers,
        verifiedVolunteers,
        totalComments,
      },
      byStatus,
      byDistrict,
      byDay,
    });
  } catch (err) {
    next(err);
  }
}

export async function listAllPosts(_req, res, next) {
  try {
    const posts = await prisma.rescuePost.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        category: true,
        reporter: { select: { id: true, name: true, email: true, role: true, isVerified: true } },
        _count: { select: { comments: true } },
      },
    });
    res.json(posts);
  } catch (err) {
    next(err);
  }
}

export async function moderatePost(req, res, next) {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: 'ID không hợp lệ' });
    const data = moderatePostSchema.parse(req.body);
    const updated = await prisma.rescuePost.update({
      where: { id },
      data,
    });
    res.json(updated);
  } catch (err) {
    next(err);
  }
}

export async function listUsers(_req, res, next) {
  try {
    const users = await prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        isVerified: true,
        isLocked: true,
        createdAt: true,
        _count: { select: { reportedPosts: true, comments: true } },
      },
    });
    res.json(users);
  } catch (err) {
    next(err);
  }
}

export async function updateUser(req, res, next) {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: 'ID không hợp lệ' });
    if (id === req.user.id && req.body.isLocked === true) {
      return res.status(400).json({ error: 'Không thể tự khóa tài khoản của chính mình' });
    }
    const data = updateUserSchema.parse(req.body);
    const updated = await prisma.user.update({
      where: { id },
      data,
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
    res.json(updated);
  } catch (err) {
    next(err);
  }
}

export async function listAllComments(_req, res, next) {
  try {
    const comments = await prisma.comment.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        user: { select: { id: true, name: true, role: true, isVerified: true } },
        post: { select: { id: true, title: true } },
      },
    });
    res.json(comments);
  } catch (err) {
    next(err);
  }
}

export async function toggleCommentHidden(req, res, next) {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: 'ID không hợp lệ' });
    const existing = await prisma.comment.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ error: 'Không tìm thấy bình luận' });

    const updated = await prisma.comment.update({
      where: { id },
      data: { isHidden: !existing.isHidden },
    });
    res.json(updated);
  } catch (err) {
    next(err);
  }
}
