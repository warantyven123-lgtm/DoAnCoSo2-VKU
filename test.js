import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { db } from './src/config/db.js';
import { UPLOADS_DIR } from './src/middlewares/upload.middleware.js';

const BASE = process.env.BASE_URL || 'http://localhost:5000/api';

async function api(path, { method = 'GET', token, body, isForm = false } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body && !isForm) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
  });
  return { status: res.status, data: await res.json().catch(() => ({})) };
}

describe('PawMap Đà Nẵng — Bộ Test API tự động', () => {
  let adminToken, volunteerToken, userToken, createdPostId, tempEmail;

  before(async () => {
    const [a, v, u] = await Promise.all([
      api('/auth/login', { method: 'POST', body: { email: 'admin@vku.udn.vn', password: '123456' } }),
      api('/auth/login', { method: 'POST', body: { email: 'tnv@vku.udn.vn', password: '123456' } }),
      api('/auth/login', { method: 'POST', body: { email: 'user@vku.udn.vn', password: '123456' } }),
    ]);
    adminToken = a.data.token;
    volunteerToken = v.data.token;
    userToken = u.data.token;
  });

  after(async () => {
    if (createdPostId && adminToken) {
      await api(`/posts/${createdPostId}`, { method: 'DELETE', token: adminToken });
    }
    if (tempEmail) {
      db.prepare('DELETE FROM users WHERE email = ?').run(tempEmail);
    }
  });

  it('1. Health & Categories trả về dữ liệu chuẩn', async () => {
    const h = await api('/health');
    assert.equal(h.status, 200);
    assert.equal(h.data.ok, true);

    const c = await api('/categories');
    assert.equal(c.status, 200);
    assert.equal(c.data.length, 3);
  });

  it('2. Auth chặn 401 khi thiếu token và từ chối sai mật khẩu', async () => {
    assert.equal((await api('/auth/me')).status, 401);
    const bad = await api('/auth/login', { method: 'POST', body: { email: 'admin@vku.udn.vn', password: 'sai' } });
    assert.equal(bad.status, 401);
  });

  it('3. RBAC chặn User thường vào Admin Portal (403)', async () => {
    assert.equal((await api('/admin/stats', { token: userToken })).status, 403);
  });

  it('4. Geo-Blurring ẩn tọa độ & SĐT với Khách, hiện đúng với TNV xác minh', async () => {
    const guestPosts = (await api('/posts')).data;
    const blurred = guestPosts.filter((p) => p.is_sensitive);
    assert.ok(blurred.length >= 2);
    blurred.forEach((p) => {
      assert.equal(p.is_blurred, true);
      assert.equal(p.contact_phone, null);
    });

    const volPosts = (await api('/posts', { token: volunteerToken })).data;
    volPosts.filter((p) => p.is_sensitive).forEach((p) => assert.equal(p.is_blurred, false));
  });

  it('5. Lọc bán kính Haversine 3km quanh Cầu Rồng', async () => {
    const res = await api('/posts?lat=16.0611&lng=108.2275&radiusKm=3');
    assert.equal(res.status, 200);
    assert.ok(res.data.length >= 1);
    res.data.forEach((p) => assert.ok(p.distance_km <= 3));
  });

  it('6. Tạo ca cứu trợ mới, cập nhật trạng thái & bình luận', async () => {
    const fd = new FormData();
    fd.append('title', '[TEST] Chó con bị lạc gần biển Mỹ Khê');
    fd.append('description', 'Bài test tự động tạo ca cứu trợ và cập nhật trạng thái.');
    fd.append('categoryId', '1');
    fd.append('urgency', 'urgent');
    fd.append('latitude', '16.0595');
    fd.append('longitude', '108.2468');
    fd.append('address', 'Bãi biển Mỹ Khê, Sơn Trà');
    fd.append('district', 'Sơn Trà');
    fd.append('isSensitive', 'true');

    const created = await api('/posts', { method: 'POST', token: userToken, body: fd, isForm: true });
    assert.equal(created.status, 201);
    createdPostId = created.data.id;

    const st = await api(`/posts/${createdPostId}/status`, {
      method: 'PATCH', token: volunteerToken, body: { status: 'accepted', note: 'TNV đang qua' },
    });
    assert.equal(st.status, 200);

    const cfd = new FormData();
    cfd.append('content', 'Đã tiếp cận hiện trường.');
    const cm = await api(`/posts/${createdPostId}/comments`, {
      method: 'POST', token: volunteerToken, body: cfd, isForm: true,
    });
    assert.equal(cm.status, 201);
  });

  it('7. Admin kiểm duyệt ẩn bài & lấy thống kê 7 ngày', async () => {
    const mod = await api(`/admin/posts/${createdPostId}/moderate`, {
      method: 'PATCH', token: adminToken, body: { is_hidden: true },
    });
    assert.equal(mod.status, 200);
    const stats = await api('/admin/stats', { token: adminToken });
    assert.equal(stats.status, 200);
    assert.equal(stats.data.byDay.length, 7);
  });

  it('8. Đăng ký trùng email (409), chặn TNV chưa xác minh (403) & ID sai (400)', async () => {
    tempEmail = `test-${Date.now()}@vku.udn.vn`;
    const reg = await api('/auth/register', {
      method: 'POST',
      body: { name: 'TNV Mới', email: tempEmail, password: 'password123', role: 'volunteer' },
    });
    assert.equal(reg.status, 201);
    assert.equal(reg.data.user.is_verified, 0);

    const dup = await api('/auth/register', {
      method: 'POST', body: { name: 'Dup', email: tempEmail, password: 'password123' },
    });
    assert.equal(dup.status, 409);

    const blocked = await api('/posts/1/status', {
      method: 'PATCH', token: reg.data.token, body: { status: 'rescued' },
    });
    assert.equal(blocked.status, 403);

    const badId = await api('/posts/abc/status', {
      method: 'PATCH', token: adminToken, body: { status: 'rescued' },
    });
    assert.equal(badId.status, 400);
  });

  it('9. Bảo mật & Validation: chặn SVG/HTML, không lộ địa chỉ nhạy cảm, GPS/categoryId/self-demote', async () => {
    const beforeFiles = new Set(fs.readdirSync(UPLOADS_DIR));

    // Chặn upload SVG (400 thay vì 500)
    const svgFd = new FormData();
    svgFd.append('title', 'Test upload SVG XSS');
    svgFd.append('description', 'Kiểm tra chặn file SVG độc hại');
    svgFd.append('address', 'Đà Nẵng');
    svgFd.append('latitude', '16.0544');
    svgFd.append('longitude', '108.2022');
    svgFd.append('images', new Blob(['<svg><script>alert(1)</script></svg>'], { type: 'image/svg+xml' }), 'evil.svg');
    const svgRes = await api('/posts', { method: 'POST', token: userToken, body: svgFd, isForm: true });
    assert.equal(svgRes.status, 400);

    // Chặn GPS rỗng/ngoài biên & categoryId không tồn tại, đồng thời dọn file rác
    const badFd = new FormData();
    badFd.append('title', 'Test GPS sai và dọn ảnh');
    badFd.append('description', 'Kiểm tra xóa file rác khi validation fail');
    badFd.append('address', 'Đà Nẵng');
    badFd.append('latitude', '999');
    badFd.append('longitude', '108.2022');
    badFd.append('images', new Blob(['fake-png'], { type: 'image/png' }), 'evil.html');
    const badGps = await api('/posts', { method: 'POST', token: userToken, body: badFd, isForm: true });
    assert.equal(badGps.status, 400);

    const badCatFd = new FormData();
    badCatFd.append('title', 'Test categoryId sai');
    badCatFd.append('description', 'Kiểm tra categoryId không tồn tại');
    badCatFd.append('address', 'Đà Nẵng');
    badCatFd.append('categoryId', '999');
    badCatFd.append('latitude', '16.0544');
    badCatFd.append('longitude', '108.2022');
    const badCat = await api('/posts', { method: 'POST', token: userToken, body: badCatFd, isForm: true });
    assert.equal(badCat.status, 400);

    // Chờ unlink bất đồng bộ hoàn tất rồi kiểm tra không có file rác
    await new Promise((r) => setTimeout(r, 80));
    const afterFiles = fs.readdirSync(UPLOADS_DIR).filter((f) => !beforeFiles.has(f));
    assert.equal(afterFiles.length, 0);

    // Không lộ địa chỉ thật của ca nhạy cảm qua tìm kiếm
    const sensitive = db.prepare('SELECT id, address FROM rescue_posts WHERE is_sensitive = 1 AND is_hidden = 0 LIMIT 1').get();
    if (sensitive) {
      const q = encodeURIComponent(sensitive.address);
      const guestSearch = await api(`/posts?search=${q}`);
      assert.ok(!guestSearch.data.some((p) => p.id === sensitive.id));
      const volSearch = await api(`/posts?search=${q}`, { token: volunteerToken });
      assert.ok(volSearch.data.some((p) => p.id === sensitive.id));
    }

    // Lọc bán kính với lat không hợp lệ không trả mảng rỗng
    const badRadius = await api('/posts?lat=abc&lng=108.2&radiusKm=5');
    assert.equal(badRadius.status, 200);
    assert.ok(badRadius.data.length >= 1);

    // Chặn Admin tự hạ quyền chính mình
    const me = await api('/auth/me', { token: adminToken });
    const selfDemote = await api(`/admin/users/${me.data.user.id}`, {
      method: 'PATCH', token: adminToken, body: { role: 'user' },
    });
    assert.equal(selfDemote.status, 400);
  });
});
