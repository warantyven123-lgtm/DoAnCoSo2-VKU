import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { db } from './db.js';

const BASE = 'http://localhost:5000/api';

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
});
