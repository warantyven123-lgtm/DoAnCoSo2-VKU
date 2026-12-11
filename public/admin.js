const $ = (id) => document.getElementById(id);
const STATUS_LABELS = {
  pending: 'Chờ cứu trợ',
  accepted: 'Đã tiếp nhận',
  treating: 'Đang điều trị',
  rescued: 'Hoàn thành',
};

let charts = {};

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showToast(msg, isError = false) {
  const el = $('toast');
  el.textContent = msg;
  el.className = isError ? 'toast error' : 'toast';
  clearTimeout(el._timer);
  el._timer = setTimeout(() => el.classList.add('hidden'), 3000);
}

async function api(url, options = {}) {
  const token = localStorage.getItem('pawmap_token');
  const headers = { ...(options.headers || {}) };
  if (options.body) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`/api${url}`, {
    ...options,
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Lỗi (${res.status})`);
  return data;
}

// Chuyển tab
document.querySelectorAll('[data-tab]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const target = btn.dataset.tab;
    document.querySelectorAll('[data-tab]').forEach((b) => {
      b.className = b === btn ? 'btn btn-primary' : 'btn btn-outline';
    });
    ['stats', 'posts', 'users'].forEach((t) => {
      $(`tab-${t}`).classList.toggle('hidden', t !== target);
    });
  });
});

$('btn-logout').addEventListener('click', () => {
  localStorage.removeItem('pawmap_token');
  location.href = '/';
});

function renderCharts(stats) {
  Object.values(charts).forEach((c) => c.destroy());

  charts.status = new Chart($('chart-status'), {
    type: 'doughnut',
    data: {
      labels: ['Chờ cứu trợ', 'Đã tiếp nhận', 'Đang điều trị', 'Hoàn thành'],
      datasets: [{
        data: [stats.byStatus.pending, stats.byStatus.accepted, stats.byStatus.treating, stats.byStatus.rescued],
        backgroundColor: ['#dc2626', '#d97706', '#0284c7', '#059669'],
      }],
    },
    options: { plugins: { legend: { position: 'bottom' } } },
  });

  charts.district = new Chart($('chart-district'), {
    type: 'bar',
    data: {
      labels: Object.keys(stats.byDistrict),
      datasets: [{ label: 'Số ca', data: Object.values(stats.byDistrict), backgroundColor: '#0f766e', borderRadius: 6 }],
    },
    options: { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } } },
  });

  charts.days = new Chart($('chart-days'), {
    type: 'line',
    data: {
      labels: stats.byDay.map((d) => d.label),
      datasets: [{
        label: 'Ca mới',
        data: stats.byDay.map((d) => d.count),
        borderColor: '#0f766e',
        backgroundColor: 'rgba(15,118,110,0.12)',
        fill: true,
        tension: 0.35,
      }],
    },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } } },
  });
}

async function loadAll() {
  try {
    const [stats, posts, comments, users] = await Promise.all([
      api('/admin/stats'),
      api('/admin/posts'),
      api('/admin/comments'),
      api('/admin/users'),
    ]);

    // 1. KPI & Biểu đồ
    $('kpi-grid').innerHTML = `
      <div class="kpi-card"><div class="kpi-label">Tổng ca hiển thị</div><div class="kpi-val">${stats.summary.totalPosts}</div></div>
      <div class="kpi-card"><div class="kpi-label">Ca khẩn cấp</div><div class="kpi-val" style="color:var(--red)">${stats.summary.urgentCount}</div></div>
      <div class="kpi-card"><div class="kpi-label">Cứu hộ thành công</div><div class="kpi-val" style="color:var(--green)">${stats.summary.rescuedCount}</div></div>
      <div class="kpi-card"><div class="kpi-label">TNV đã xác minh</div><div class="kpi-val" style="color:var(--teal)">${stats.summary.verifiedVolunteers} / ${stats.summary.totalUsers}</div></div>
    `;
    renderCharts(stats);

    // 2. Bảng kiểm duyệt ca cứu trợ
    $('admin-posts-body').innerHTML = posts
      .map((p) => `
        <tr style="${p.is_hidden ? 'opacity:0.55;background:#fef2f2;' : ''}">
          <td><strong>#${p.id} ${esc(p.title)}</strong><div style="font-size:11.5px;color:var(--muted);">${esc(p.reporter_name)}</div></td>
          <td>Q.${esc(p.district)}</td>
          <td><span class="badge badge-${p.status}">${STATUS_LABELS[p.status]}</span></td>
          <td>
            <button class="btn btn-sm ${p.is_sensitive ? 'btn-primary' : 'btn-outline'}" onclick="moderatePost(${p.id}, { is_sensitive: ${!p.is_sensitive} })">
              ${p.is_sensitive ? 'Đang làm mờ' : 'Công khai'}
            </button>
          </td>
          <td style="display:flex;gap:6px;">
            <button class="btn btn-outline btn-sm" onclick="moderatePost(${p.id}, { is_hidden: ${!p.is_hidden} })">${p.is_hidden ? 'Hiện' : 'Ẩn'}</button>
            <button class="btn btn-danger btn-sm" onclick="deletePost(${p.id})">Xóa</button>
          </td>
        </tr>
      `)
      .join('');

    // 3. Bảng kiểm duyệt bình luận
    $('admin-comments-body').innerHTML = comments
      .map((c) => `
        <tr style="${c.is_hidden ? 'opacity:0.55;' : ''}">
          <td><strong>${esc(c.user_name)}</strong></td>
          <td>${esc(c.content)}</td>
          <td>#${c.post_id} ${esc(c.post_title)}</td>
          <td><button class="btn btn-outline btn-sm" onclick="toggleComment(${c.id})">${c.is_hidden ? 'Hiện lại' : 'Ẩn'}</button></td>
        </tr>
      `)
      .join('');

    // 4. Bảng quản lý người dùng
    $('admin-users-body').innerHTML = users
      .map((u) => `
        <tr style="${u.is_locked ? 'background:#fef2f2;' : ''}">
          <td><strong>${esc(u.name)}${u.is_verified ? ' ✓' : ''}</strong><div style="font-size:11.5px;color:var(--muted);">${esc(u.email)}</div></td>
          <td>
            <select style="width:auto;" onchange="updateUser(${u.id}, { role: this.value })">
              <option value="user" ${u.role === 'user' ? 'selected' : ''}>Thành viên</option>
              <option value="volunteer" ${u.role === 'volunteer' ? 'selected' : ''}>Tình nguyện viên</option>
              <option value="admin" ${u.role === 'admin' ? 'selected' : ''}>Admin</option>
            </select>
          </td>
          <td>
            <button class="btn btn-sm ${u.is_verified ? 'btn-primary' : 'btn-outline'}" onclick="updateUser(${u.id}, { is_verified: ${!u.is_verified} })">
              ${u.is_verified ? 'Đã xác minh ✓' : 'Cấp huy hiệu'}
            </button>
          </td>
          <td>${u.post_count}</td>
          <td>
            <button class="btn btn-sm ${u.is_locked ? 'btn-danger' : 'btn-outline'}" onclick="updateUser(${u.id}, { is_locked: ${!u.is_locked} })">
              ${u.is_locked ? 'Mở khóa' : 'Khóa'}
            </button>
          </td>
        </tr>
      `)
      .join('');
  } catch (err) {
    showToast(err.message + ' — Hãy đăng nhập tài khoản Admin trước!', true);
    setTimeout(() => { location.href = '/'; }, 1600);
  }
}

window.moderatePost = async (id, body) => {
  try {
    await api(`/admin/posts/${id}/moderate`, { method: 'PATCH', body });
    showToast('Đã cập nhật kiểm duyệt');
    loadAll();
  } catch (err) {
    showToast(err.message, true);
  }
};

window.deletePost = async (id) => {
  if (!confirm('Xóa vĩnh viễn ca cứu trợ này?')) return;
  try {
    await api(`/posts/${id}`, { method: 'DELETE' });
    showToast('Đã xóa ca cứu trợ');
    loadAll();
  } catch (err) {
    showToast(err.message, true);
  }
};

window.toggleComment = async (id) => {
  try {
    await api(`/admin/comments/${id}/toggle`, { method: 'PATCH' });
    showToast('Đã cập nhật trạng thái bình luận');
    loadAll();
  } catch (err) {
    showToast(err.message, true);
  }
};

window.updateUser = async (id, body) => {
  try {
    await api(`/admin/users/${id}`, { method: 'PATCH', body });
    showToast('Đã cập nhật tài khoản');
    loadAll();
  } catch (err) {
    showToast(err.message, true);
  }
};

loadAll();
