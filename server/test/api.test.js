import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { prisma } from '../src/config/prisma.js';

const BASE = process.env.TEST_API_URL || 'http://localhost:5000/api';

async function api(path, { method = 'GET', token, body, isForm = false } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body && !isForm) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

describe('Animal Rescue Map Platform — Automated API Tests', () => {
  let adminToken;
  let volunteerToken;
  let userToken;
  let createdPostId;
  let tempUserEmail;

  before(async () => {
    const [a, v, u] = await Promise.all([
      api('/auth/login', {
        method: 'POST',
        body: { email: 'admin@vku.udn.vn', password: '123456' },
      }),
      api('/auth/login', {
        method: 'POST',
        body: { email: 'tnv@vku.udn.vn', password: '123456' },
      }),
      api('/auth/login', {
        method: 'POST',
        body: { email: 'user@vku.udn.vn', password: '123456' },
      }),
    ]);

    assert.equal(a.status, 200);
    assert.equal(v.status, 200);
    assert.equal(u.status, 200);
    adminToken = a.data.token;
    volunteerToken = v.data.token;
    userToken = u.data.token;
  });

  after(async () => {
    if (createdPostId && adminToken) {
      await api(`/posts/${createdPostId}`, { method: 'DELETE', token: adminToken });
    }
    if (tempUserEmail) {
      await prisma.user.deleteMany({ where: { email: tempUserEmail } });
    }
    await prisma.$disconnect();
  });

  it('1. GET /health & /categories trả về dữ liệu chuẩn', async () => {
    const health = await api('/health');
    assert.equal(health.status, 200);
    assert.equal(health.data.ok, true);

    const cats = await api('/categories');
    assert.equal(cats.status, 200);
    assert.ok(Array.isArray(cats.data) && cats.data.length >= 3);
  });

  it('2. Auth bảo vệ endpoint cần đăng nhập và từ chối mật khẩu sai', async () => {
    const unauth = await api('/auth/me');
    assert.equal(unauth.status, 401);

    const badLogin = await api('/auth/login', {
      method: 'POST',
      body: { email: 'admin@vku.udn.vn', password: 'wrong-password' },
    });
    assert.equal(badLogin.status, 401);
  });

  it('3. RBAC chặn User thường truy cập Admin Portal', async () => {
    const res = await api('/admin/stats', { token: userToken });
    assert.equal(res.status, 403);
  });

  it('4. Geo-Blurring ẩn tọa độ chính xác & SĐT với Khách, hiện đầy đủ với TNV xác minh', async () => {
    const guestRes = await api('/posts');
    assert.equal(guestRes.status, 200);
    const sensitiveForGuest = guestRes.data.filter((p) => p.isSensitive);
    assert.ok(sensitiveForGuest.length >= 1);
    for (const p of sensitiveForGuest) {
      assert.equal(p.isBlurredForViewer, true);
      assert.equal(p.contactPhone, null);
    }

    const volRes = await api('/posts', { token: volunteerToken });
    const sensitiveForVol = volRes.data.filter((p) => p.isSensitive);
    for (const p of sensitiveForVol) {
      assert.equal(p.isBlurredForViewer, false);
    }
  });

  it('5. Lọc bán kính Haversine trả về đúng các điểm trong phạm vi km', async () => {
    const res = await api('/posts?lat=16.0611&lng=108.2275&radiusKm=3');
    assert.equal(res.status, 200);
    assert.ok(res.data.length >= 1);
    for (const p of res.data) {
      assert.ok(typeof p.distanceKm === 'number' && p.distanceKm <= 3);
    }
  });

  it('6. Tạo điểm cứu trợ mới kèm upload & nén ảnh sang WebP (Sharp)', async () => {
    // Generate a tiny 64x64 PNG buffer in memory
    const pngBuffer = await sharp({
      create: { width: 64, height: 64, channels: 3, background: { r: 15, g: 118, b: 110 } },
    })
      .png()
      .toBuffer();

    const fd = new FormData();
    fd.append('title', '[TEST] Chó con cần hỗ trợ gần biển Mỹ Khê');
    fd.append('description', 'Bài kiểm thử tự động tạo pin kèm nén ảnh WebP và kiểm tra vòng đời.');
    fd.append('categoryId', '1');
    fd.append('urgency', 'urgent');
    fd.append('latitude', '16.0595');
    fd.append('longitude', '108.2468');
    fd.append('address', 'Bãi biển Mỹ Khê, Sơn Trà');
    fd.append('district', 'Sơn Trà');
    fd.append('isSensitive', 'true');
    fd.append('images', new Blob([pngBuffer], { type: 'image/png' }), 'test.png');

    const res = await api('/posts', {
      method: 'POST',
      token: userToken,
      body: fd,
      isForm: true,
    });

    assert.equal(res.status, 201);
    assert.ok(res.data.id);
    assert.equal(res.data.images.length, 1);
    assert.ok(res.data.images[0].url.endsWith('.webp'));
    createdPostId = res.data.id;
  });

  it('7. Cập nhật vòng đời 4 trạng thái & ghi nhận RescueStatusLog', async () => {
    assert.ok(createdPostId);
    const accept = await api(`/posts/${createdPostId}/status`, {
      method: 'PATCH',
      token: volunteerToken,
      body: { status: 'accepted', note: 'TNV đang di chuyển tới hiện trường' },
    });
    assert.equal(accept.status, 200);
    assert.equal(accept.data.status, 'accepted');
    assert.ok(accept.data.statusLogs.length >= 2);
  });

  it('8. Đăng bình luận phối hợp hiện trường', async () => {
    assert.ok(createdPostId);
    const fd = new FormData();
    fd.append('content', 'Mình đang mang lồng tới hỗ trợ trong 5 phút.');
    const res = await api(`/posts/${createdPostId}/comments`, {
      method: 'POST',
      token: volunteerToken,
      body: fd,
      isForm: true,
    });
    assert.equal(res.status, 201);
    assert.equal(res.data.content, 'Mình đang mang lồng tới hỗ trợ trong 5 phút.');
  });

  it('9. Admin thống kê & kiểm duyệt ẩn/hiện bài đăng', async () => {
    assert.ok(createdPostId);
    const hide = await api(`/admin/posts/${createdPostId}/moderate`, {
      method: 'PATCH',
      token: adminToken,
      body: { isHidden: true },
    });
    assert.equal(hide.status, 200);
    assert.equal(hide.data.isHidden, true);

    const stats = await api('/admin/stats', { token: adminToken });
    assert.equal(stats.status, 200);
    assert.ok(stats.data.summary.hiddenPosts >= 1);
    assert.equal(stats.data.byDay.length, 7);
  });

  it('10. Đăng ký trùng email (409), chặn TNV chưa xác minh đổi trạng thái (403) & ID sai (400)', async () => {
    tempUserEmail = `unverified-${Date.now()}@vku.udn.vn`;
    const reg = await api('/auth/register', {
      method: 'POST',
      body: {
        name: 'TNV Chưa Xác Minh',
        email: tempUserEmail,
        password: 'password123',
        role: 'volunteer',
      },
    });
    assert.equal(reg.status, 201);
    assert.equal(reg.data.user.isVerified, false);

    // Duplicate email rejected
    const dup = await api('/auth/register', {
      method: 'POST',
      body: { name: 'Dup', email: tempUserEmail, password: 'password123' },
    });
    assert.equal(dup.status, 409);

    // Unverified volunteer cannot update another user's post status
    const unverifiedUpdate = await api('/posts/1/status', {
      method: 'PATCH',
      token: reg.data.token,
      body: { status: 'rescued' },
    });
    assert.equal(unverifiedUpdate.status, 403);

    // Non-numeric ID returns 400 (not 500)
    const badId = await api('/posts/not-a-number/status', {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'rescued' },
    });
    assert.equal(badId.status, 400);
  });
});
