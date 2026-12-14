import { CategoryModel } from '../models/category.model.js';
import { CommentModel } from '../models/comment.model.js';
import { PostModel } from '../models/post.model.js';
import { deleteUploadedFiles } from '../middlewares/upload.middleware.js';
import { formatPostForViewer, haversineKm, parseId } from '../utils/geo.util.js';

export function getCategories(_req, res) {
  res.json(CategoryModel.findAll());
}

export function listPosts(req, res) {
  const { status, urgency, categoryId, search, lat, lng, radiusKm } = req.query;

  const userLat = lat !== undefined && String(lat).trim() !== '' ? Number(lat) : null;
  const userLng = lng !== undefined && String(lng).trim() !== '' ? Number(lng) : null;
  const maxRadius = radiusKm !== undefined && String(radiusKm).trim() !== '' ? Number(radiusKm) : null;
  const hasCoords = Number.isFinite(userLat) && Number.isFinite(userLng);
  const hasRadius = hasCoords && Number.isFinite(maxRadius) && maxRadius > 0;

  const rows = PostModel.findPublic({
    status,
    urgency,
    categoryId,
    search,
    viewer: req.user,
    applyLimit: !hasRadius,
  });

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
}

export function getPostById(req, res) {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: 'ID không hợp lệ' });

  const post = PostModel.findDetailById(id);
  if (!post || (post.is_hidden && req.user?.role !== 'admin')) {
    return res.status(404).json({ error: 'Không tìm thấy điểm cứu trợ' });
  }

  const images = PostModel.findImagesByPostId(id);
  const comments = CommentModel.findVisibleByPostId(id);
  const status_logs = PostModel.findStatusLogs(id);

  res.json({ ...formatPostForViewer(post, req.user), images, comments, status_logs });
}

export function createPost(req, res, next) {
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
  if (!categoryId || !CategoryModel.exists(categoryId)) {
    return fail(400, 'Danh mục loài vật không hợp lệ');
  }

  try {
    const { post, images } = PostModel.createWithImagesAndLog(
      {
        title, description, categoryId, urgency, latitude, longitude,
        address, district, contactPhone, isSensitive, reporterId: req.user.id,
      },
      uploadedUrls,
      new Date().toISOString()
    );
    res.status(201).json({ ...formatPostForViewer(post, req.user), images });
  } catch (err) {
    deleteUploadedFiles(uploadedUrls);
    next(err);
  }
}

export function updatePostStatus(req, res, next) {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: 'ID không hợp lệ' });

  const validStatuses = ['pending', 'accepted', 'treating', 'rescued'];
  const status = String(req.body.status || '');
  const note = String(req.body.note || '').trim() || null;
  if (!validStatuses.includes(status)) {
    return res.status(400).json({ error: 'Trạng thái không hợp lệ' });
  }

  const post = PostModel.findVisibleById(id);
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

  try {
    PostModel.updateStatusWithLog(id, {
      oldStatus: post.status,
      newStatus: status,
      volunteerId,
      note,
      changedById: req.user.id,
    });
    res.json({ ok: true, id, status });
  } catch (err) {
    next(err);
  }
}

export function deletePost(req, res) {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: 'ID không hợp lệ' });

  const post = PostModel.findById(id);
  if (!post) return res.status(404).json({ error: 'Không tìm thấy điểm cứu trợ' });

  if (req.user.role !== 'admin' && post.reporter_id !== req.user.id) {
    return res.status(403).json({ error: 'Bạn không có quyền xóa điểm cứu trợ này' });
  }

  const urls = PostModel.findAllImageUrlsForPost(id);
  PostModel.deleteById(id);
  deleteUploadedFiles(urls);

  res.json({ deleted: true, id });
}

export function addComment(req, res, next) {
  const uploadedUrls = (req.files || []).map((f) => `/uploads/${f.filename}`);
  const fail = (status, error) => {
    deleteUploadedFiles(uploadedUrls);
    return res.status(status).json({ error });
  };

  const postId = parseId(req.params.id);
  if (!postId) return fail(400, 'ID không hợp lệ');

  const content = String(req.body.content || '').trim();
  if (!content) return fail(400, 'Nội dung bình luận không được trống');

  if (!PostModel.findVisibleById(postId)) {
    return fail(404, 'Không tìm thấy điểm cứu trợ');
  }

  try {
    const { id, images } = CommentModel.createWithImages(
      { content, postId, userId: req.user.id },
      uploadedUrls
    );
    res.status(201).json({
      id,
      content,
      user_name: req.user.name,
      user_verified: req.user.is_verified,
      images,
    });
  } catch (err) {
    deleteUploadedFiles(uploadedUrls);
    next(err);
  }
}
