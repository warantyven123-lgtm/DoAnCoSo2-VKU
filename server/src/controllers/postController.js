import { z } from 'zod';
import { prisma } from '../config/prisma.js';
import { formatPostForViewer, haversineKm } from '../utils/geo.js';
import { compressAndSaveImages, deleteUploadedFiles } from '../utils/upload.js';

function parseId(raw) {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

const USER_PUBLIC_SELECT = {
  id: true,
  name: true,
  role: true,
  isVerified: true,
};

const createPostSchema = z.object({
  title: z.string().trim().min(4, 'Tiêu đề tối thiểu 4 ký tự').max(140),
  description: z.string().trim().min(8, 'Mô tả tối thiểu 8 ký tự').max(2000),
  categoryId: z.coerce.number().int().positive(),
  urgency: z.enum(['urgent', 'normal']).default('normal'),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  address: z.string().trim().min(3, 'Vui lòng nhập địa chỉ hoặc mốc gần nhất').max(250),
  district: z.string().trim().min(2).max(60).default('Hải Châu'),
  contactPhone: z.string().trim().max(20).optional().or(z.literal('')),
  isSensitive: z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((v) => v === true || v === 'true' || v === '1'),
});

const statusUpdateSchema = z.object({
  status: z.enum(['pending', 'accepted', 'treating', 'rescued']),
  note: z.string().trim().max(300).optional(),
});

const commentSchema = z.object({
  content: z.string().trim().min(1, 'Nội dung bình luận không được trống').max(1000),
});

export async function getCategories(_req, res, next) {
  try {
    const categories = await prisma.category.findMany({ orderBy: { id: 'asc' } });
    res.json(categories);
  } catch (err) {
    next(err);
  }
}

export async function listPosts(req, res, next) {
  try {
    const { status, urgency, categoryId, district, search, lat, lng, radiusKm } = req.query;

    const where = { isHidden: false };
    if (status && status !== 'all') where.status = status;
    if (urgency && urgency !== 'all') where.urgency = urgency;
    if (categoryId && categoryId !== 'all') where.categoryId = Number(categoryId);
    if (district && district !== 'all') where.district = district;
    if (search && search.trim()) {
      const q = search.trim();
      where.OR = [
        { title: { contains: q } },
        { description: { contains: q } },
        { address: { contains: q } },
      ];
    }

    const posts = await prisma.rescuePost.findMany({
      where,
      take: 300,
      orderBy: [{ urgency: 'desc' }, { createdAt: 'desc' }],
      include: {
        category: true,
        reporter: { select: USER_PUBLIC_SELECT },
        assignedVolunteer: { select: USER_PUBLIC_SELECT },
        images: true,
        _count: { select: { comments: { where: { isHidden: false } } } },
      },
    });

    const userLat = lat !== undefined && lat !== '' ? Number(lat) : null;
    const userLng = lng !== undefined && lng !== '' ? Number(lng) : null;
    const maxRadius = radiusKm !== undefined && radiusKm !== '' ? Number(radiusKm) : null;

    let formatted = posts.map((p) => {
      const safe = formatPostForViewer(p, req.user);
      if (userLat !== null && userLng !== null && !Number.isNaN(userLat) && !Number.isNaN(userLng)) {
        safe.distanceKm = Number(haversineKm(userLat, userLng, safe.latitude, safe.longitude).toFixed(2));
      }
      return safe;
    });

    if (maxRadius !== null && !Number.isNaN(maxRadius) && maxRadius > 0 && userLat !== null && userLng !== null) {
      formatted = formatted
        .filter((p) => p.distanceKm !== undefined && p.distanceKm <= maxRadius)
        .sort((a, b) => a.distanceKm - b.distanceKm);
    }

    res.json(formatted);
  } catch (err) {
    next(err);
  }
}

export async function getPostById(req, res, next) {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: 'ID không hợp lệ' });

    const post = await prisma.rescuePost.findUnique({
      where: { id },
      include: {
        category: true,
        reporter: { select: USER_PUBLIC_SELECT },
        assignedVolunteer: { select: USER_PUBLIC_SELECT },
        images: true,
        comments: {
          where: { isHidden: false },
          orderBy: { createdAt: 'asc' },
          include: {
            user: { select: USER_PUBLIC_SELECT },
            images: true,
          },
        },
        statusLogs: {
          orderBy: { createdAt: 'asc' },
          include: { changedBy: { select: USER_PUBLIC_SELECT } },
        },
      },
    });

    if (!post || (post.isHidden && req.user?.role !== 'admin')) {
      return res.status(404).json({ error: 'Không tìm thấy điểm cứu trợ' });
    }

    res.json(formatPostForViewer(post, req.user));
  } catch (err) {
    next(err);
  }
}

export async function createPost(req, res, next) {
  try {
    const data = createPostSchema.parse(req.body);
    const imageUrls = await compressAndSaveImages(req.files);

    const post = await prisma.rescuePost.create({
      data: {
        title: data.title,
        description: data.description,
        categoryId: data.categoryId,
        urgency: data.urgency,
        latitude: data.latitude,
        longitude: data.longitude,
        address: data.address,
        district: data.district,
        contactPhone: data.contactPhone || req.user.phone || null,
        isSensitive: Boolean(data.isSensitive),
        reporterId: req.user.id,
        images: {
          create: imageUrls.map((url) => ({ url })),
        },
        statusLogs: {
          create: {
            oldStatus: null,
            newStatus: 'pending',
            note: 'Tạo điểm báo cáo cứu trợ mới',
            changedById: req.user.id,
          },
        },
      },
      include: {
        category: true,
        reporter: { select: USER_PUBLIC_SELECT },
        images: true,
        statusLogs: { include: { changedBy: { select: USER_PUBLIC_SELECT } } },
      },
    });

    res.status(201).json(formatPostForViewer(post, req.user));
  } catch (err) {
    next(err);
  }
}

export async function updatePostStatus(req, res, next) {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: 'ID không hợp lệ' });
    const { status, note } = statusUpdateSchema.parse(req.body);

    const existing = await prisma.rescuePost.findUnique({ where: { id } });
    if (!existing || existing.isHidden) {
      return res.status(404).json({ error: 'Không tìm thấy điểm cứu trợ' });
    }

    const canUpdate =
      req.user.role === 'admin' ||
      (req.user.role === 'volunteer' && req.user.isVerified) ||
      existing.reporterId === req.user.id;

    if (!canUpdate) {
      return res.status(403).json({
        error: 'Chỉ Tình nguyện viên đã xác minh, Quản trị viên hoặc người tạo mới có thể cập nhật trạng thái',
      });
    }

    const updateData = { status };
    if ((status === 'accepted' || status === 'treating') && !existing.assignedVolunteerId) {
      if (req.user.role === 'volunteer' || req.user.role === 'admin') {
        updateData.assignedVolunteerId = req.user.id;
      }
    }

    const updated = await prisma.rescuePost.update({
      where: { id },
      data: {
        ...updateData,
        statusLogs: {
          create: {
            oldStatus: existing.status,
            newStatus: status,
            note: note || null,
            changedById: req.user.id,
          },
        },
      },
      include: {
        category: true,
        reporter: { select: USER_PUBLIC_SELECT },
        assignedVolunteer: { select: USER_PUBLIC_SELECT },
        images: true,
        statusLogs: {
          orderBy: { createdAt: 'asc' },
          include: { changedBy: { select: USER_PUBLIC_SELECT } },
        },
      },
    });

    res.json(formatPostForViewer(updated, req.user));
  } catch (err) {
    next(err);
  }
}

export async function deletePost(req, res, next) {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: 'ID không hợp lệ' });

    const existing = await prisma.rescuePost.findUnique({
      where: { id },
      include: {
        images: { select: { url: true } },
        comments: { include: { images: { select: { url: true } } } },
      },
    });
    if (!existing) return res.status(404).json({ error: 'Không tìm thấy điểm cứu trợ' });

    if (req.user.role !== 'admin' && existing.reporterId !== req.user.id) {
      return res.status(403).json({ error: 'Bạn không có quyền xóa điểm cứu trợ này' });
    }

    const fileUrls = [
      ...existing.images.map((i) => i.url),
      ...existing.comments.flatMap((c) => c.images.map((i) => i.url)),
    ];

    await prisma.rescuePost.delete({ where: { id } });
    await deleteUploadedFiles(fileUrls);
    res.json({ deleted: true, id });
  } catch (err) {
    next(err);
  }
}

export async function addComment(req, res, next) {
  try {
    const postId = parseId(req.params.id);
    if (!postId) return res.status(400).json({ error: 'ID không hợp lệ' });
    const { content } = commentSchema.parse(req.body);

    const post = await prisma.rescuePost.findUnique({ where: { id: postId } });
    if (!post || post.isHidden) {
      return res.status(404).json({ error: 'Không tìm thấy điểm cứu trợ' });
    }

    const imageUrls = await compressAndSaveImages(req.files);

    const comment = await prisma.comment.create({
      data: {
        content,
        postId,
        userId: req.user.id,
        images: {
          create: imageUrls.map((url) => ({ url })),
        },
      },
      include: {
        user: { select: USER_PUBLIC_SELECT },
        images: true,
      },
    });

    res.status(201).json(comment);
  } catch (err) {
    next(err);
  }
}
