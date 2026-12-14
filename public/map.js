// ==================== BIẾN TOÀN CỤC & HÀM HỖ TRỢ ====================
const DANANG_CENTER = [16.0544, 108.2022];
const STATUS_LABELS = {
  pending: 'Đang chờ cứu trợ',
  accepted: 'Đã tiếp nhận',
  treating: 'Đang điều trị',
  rescued: 'Hoàn thành',
};
const STATUS_COLORS = {
  pending: '#dc2626',
  accepted: '#d97706',
  treating: '#0284c7',
  rescued: '#059669',
};
const STATUS_ORDER = ['pending', 'accepted', 'treating', 'rescued'];

let currentUser = null;
let allPosts = [];
let selectedPostId = null;
let userLocation = null;
let pickMode = false;
let authMode = 'login';

const $ = (id) => document.getElementById(id);

// Chống XSS khi chèn chữ người dùng nhập vào HTML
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
  el._timer = setTimeout(() => el.classList.add('hidden'), 3200);
}

async function api(url, options = {}) {
  const token = localStorage.getItem('pawmap_token');
  const headers = { ...(options.headers || {}) };
  const isForm = options.body instanceof FormData;
  if (!isForm && options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`/api${url}`, {
    ...options,
    headers,
    body: isForm || typeof options.body === 'string'
      ? options.body
      : options.body ? JSON.stringify(options.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Lỗi máy chủ (${res.status})`);
  return data;
}

// ==================== KHỞI TẠO BẢN ĐỒ LEAFLET ====================
const map = L.map('map', { center: DANANG_CENTER, zoom: 13 });
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  attribution: '&copy; OpenStreetMap contributors',
  maxZoom: 19,
}).addTo(map);

const markerCluster = L.markerClusterGroup({ showCoverageOnHover: false, maxClusterRadius: 48 });
map.addLayer(markerCluster);
const userLayer = L.layerGroup().addTo(map);

// Chế độ chấm tọa độ trực tiếp trên bản đồ (không làm mất chữ đã nhập trong form!)
map.on('click', (e) => {
  if (!pickMode) return;
  const lat = Number(e.latlng.lat.toFixed(6));
  const lng = Number(e.latlng.lng.toFixed(6));
  $('input-lat').value = lat;
  $('input-lng').value = lng;
  $('coords-display').textContent = `${lat}, ${lng}`;
  pickMode = false;
  $('pick-banner').classList.add('hidden');
  map.getContainer().style.cursor = '';
  $('create-modal').classList.remove('hidden');
  showToast('Đã chọn tọa độ trên bản đồ');
});

// ==================== ĐĂNG NHẬP & PHÂN QUYỀN ====================
async function checkAuth() {
  const token = localStorage.getItem('pawmap_token');
  if (!token) {
    currentUser = null;
    renderAuthUI();
    return;
  }
  try {
    const res = await api('/auth/me');
    currentUser = res.user;
  } catch {
    localStorage.removeItem('pawmap_token');
    currentUser = null;
  }
  renderAuthUI();
}

function renderAuthUI() {
  if (currentUser) {
    $('btn-open-auth').classList.add('hidden');
    $('user-box').classList.remove('hidden');
    $('user-name').textContent = currentUser.name + (currentUser.is_verified ? ' ✓' : '');
    $('btn-admin').classList.toggle('hidden', currentUser.role !== 'admin');
  } else {
    $('btn-open-auth').classList.remove('hidden');
    $('user-box').classList.add('hidden');
    $('btn-admin').classList.add('hidden');
  }
}

// ==================== TẢI DANH MỤC & CA CỨU TRỢ ====================
async function loadCategories() {
  const cats = await api('/categories');
  const filterSel = $('filter-category');
  const createSel = $('create-category');
  filterSel.innerHTML = '<option value="all">Tất cả loài vật</option>';
  createSel.innerHTML = '';
  for (const c of cats) {
    filterSel.innerHTML += `<option value="${c.id}">${esc(c.name)}</option>`;
    createSel.innerHTML += `<option value="${c.id}">${esc(c.name)}</option>`;
  }
}

async function loadPosts() {
  const params = new URLSearchParams();
  const status = $('filter-status').value;
  const urgency = $('filter-urgency').value;
  const cat = $('filter-category').value;
  const search = $('filter-search').value.trim();
  const radius = $('filter-radius').value;

  if (status !== 'all') params.set('status', status);
  if (urgency !== 'all') params.set('urgency', urgency);
  if (cat !== 'all') params.set('categoryId', cat);
  if (search) params.set('search', search);
  if (userLocation) {
    params.set('lat', userLocation.lat);
    params.set('lng', userLocation.lng);
    if (radius) params.set('radiusKm', radius);
  }

  allPosts = await api(`/posts?${params.toString()}`);
  renderPostList();
  renderMarkers();
}

function renderPostList() {
  const list = $('post-list');
  const urgentWaiting = allPosts.filter((p) => p.urgency === 'urgent' && p.status === 'pending').length;
  $('post-count').textContent = `Hiển thị ${allPosts.length} điểm cứu trợ`;
  $('urgent-count').textContent = urgentWaiting > 0 ? `${urgentWaiting} ca khẩn cấp` : '';
  $('mob-list').textContent = `Danh sách (${allPosts.length})`;

  if (allPosts.length === 0) {
    list.innerHTML = '<div style="padding:28px;text-align:center;font-size:13px;color:var(--muted);">Không có ca cứu trợ nào khớp bộ lọc.</div>';
    return;
  }

  list.innerHTML = allPosts
    .map((p) => {
      const active = p.id === selectedPostId ? 'active' : '';
      const dist = p.distance_km !== undefined ? ` · ${p.distance_km} km` : '';
      return `
        <button type="button" class="post-card ${active}" data-id="${p.id}">
          <div class="badges">
            <span class="badge ${p.urgency === 'urgent' ? 'badge-urgent' : 'badge-normal'}">
              ${p.urgency === 'urgent' ? 'Khẩn cấp' : 'Thông thường'}
            </span>
            <span class="badge badge-${p.status}">${STATUS_LABELS[p.status] || p.status}</span>
            ${p.is_blurred ? '<span class="badge badge-blur">Đã làm mờ</span>' : ''}
          </div>
          <div class="post-card-title">${esc(p.title)}</div>
          <div class="post-card-meta">
            <span>${esc(p.category_name)} · Q.${esc(p.district)}${dist}</span>
            <span>${p.comment_count || 0} bình luận</span>
          </div>
        </button>
      `;
    })
    .join('');

  list.querySelectorAll('.post-card').forEach((btn) => {
    btn.addEventListener('click', () => {
      openDetail(Number(btn.dataset.id));
      setMobileView('map');
    });
  });
}

function renderMarkers() {
  markerCluster.clearLayers();
  for (const p of allPosts) {
    const isUrgentActive = p.urgency === 'urgent' && p.status === 'pending';
    const bg = isUrgentActive ? '#dc2626' : (STATUS_COLORS[p.status] || '#0f766e');
    const letter = p.is_blurred ? '?' : (p.category_slug === 'dog' ? 'C' : p.category_slug === 'cat' ? 'M' : 'K');

    const icon = L.divIcon({
      className: 'rescue-pin-wrap',
      iconSize: [32, 32],
      iconAnchor: [16, 32],
      html: `<div class="rescue-pin ${isUrgentActive ? 'urgent-pulse' : ''}" style="background:${bg}"><span>${letter}</span></div>`,
    });

    const marker = L.marker([p.latitude, p.longitude], { icon });
    marker.on('click', () => openDetail(p.id));

    // Dùng textContent chống XSS tuyệt đối
    const tip = document.createElement('div');
    tip.style.cssText = 'font-size:12px;font-weight:700;max-width:200px;white-space:normal;';
    tip.textContent = p.title;
    marker.bindTooltip(tip, { direction: 'top', offset: [0, -30] });

    markerCluster.addLayer(marker);
  }
}

// ==================== CHI TIẾT CA CỨU TRỢ & BÌNH LUẬN ====================
async function openDetail(id) {
  selectedPostId = id;
  renderPostList();
  $('detail-drawer').classList.remove('hidden');
  $('detail-heading').textContent = `Chi tiết ca cứu trợ #${id}`;
  $('detail-body').innerHTML = '<div style="text-align:center;padding:30px;color:var(--muted);">Đang tải...</div>';

  try {
    const p = await api(`/posts/${id}`);
    map.flyTo([p.latitude, p.longitude], Math.max(map.getZoom(), 15), { duration: 0.5 });

    const canDelete = currentUser && (currentUser.role === 'admin' || currentUser.id === p.reporter_id);
    $('btn-delete-post').classList.toggle('hidden', !canDelete);

    const canUpdateStatus =
      currentUser &&
      (currentUser.role === 'admin' ||
        (currentUser.role === 'volunteer' && currentUser.is_verified) ||
        currentUser.id === p.reporter_id);

    const stepIdx = STATUS_ORDER.indexOf(p.status);
    const gmapUrl = `https://www.google.com/maps/dir/?api=1&destination=${p.latitude},${p.longitude}`;

    $('detail-body').innerHTML = `
      <div class="badges">
        <span class="badge ${p.urgency === 'urgent' ? 'badge-urgent' : 'badge-normal'}">${p.urgency === 'urgent' ? 'Khẩn cấp' : 'Thông thường'}</span>
        <span class="badge badge-${p.status}">${STATUS_LABELS[p.status]}</span>
        <span class="badge badge-normal">${esc(p.category_name)}</span>
      </div>

      <h2 style="font-size:17px;line-height:1.35;">${esc(p.title)}</h2>
      <div style="font-size:12px;color:var(--muted);">
        Đăng bởi <strong>${esc(p.reporter_name)}${p.reporter_verified ? ' ✓' : ''}</strong>
        ${p.volunteer_name ? ` · Phụ trách: <strong style="color:var(--teal)">${esc(p.volunteer_name)}</strong>` : ''}
      </div>

      ${p.is_blurred ? '<div class="alert-warn"><strong>Vị trí đã làm mờ (Geo-Blurring).</strong> Chỉ Tình nguyện viên đã xác minh hoặc Admin mới xem được tọa độ & SĐT thật.</div>' : ''}

      ${p.images.length > 0 ? `<div class="photo-grid">${p.images.map((img) => `<a href="${esc(img.url)}" target="_blank"><img src="${esc(img.url)}" alt="Ảnh hiện trường" /></a>`).join('')}</div>` : ''}

      <p style="font-size:13.5px;line-height:1.6;color:var(--slate);white-space:pre-line;">${esc(p.description)}</p>

      <div class="box">
        <div style="font-size:13px;font-weight:700;">${esc(p.address)}</div>
        <div style="font-size:12px;color:var(--muted);margin-bottom:10px;">Quận ${esc(p.district)}, Đà Nẵng</div>
        <div class="filter-row">
          <a href="${gmapUrl}" target="_blank" class="btn btn-primary btn-sm" style="flex:1">Chỉ đường Google Maps</a>
          ${p.contact_phone ? `<a href="tel:${esc(p.contact_phone)}" class="btn btn-outline btn-sm">Gọi ${esc(p.contact_phone)}</a>` : ''}
        </div>
      </div>

      <div class="box">
        <div style="font-size:12px;font-weight:700;text-transform:uppercase;color:var(--muted);">Vòng đời 4 trạng thái</div>
        <div class="steps-bar">
          ${STATUS_ORDER.map((st, idx) => `<div class="step-item ${idx <= stepIdx ? 'done' : ''}"><div></div><span>${STATUS_LABELS[st]}</span></div>`).join('')}
        </div>
        ${canUpdateStatus ? `
          <div class="filter-row" style="margin-top:8px;flex-wrap:wrap;">
            ${STATUS_ORDER.map((st) => `<button type="button" class="btn btn-sm ${p.status === st ? 'btn-primary' : 'btn-outline'}" data-next-status="${st}" ${p.status === st ? 'disabled' : ''}>${STATUS_LABELS[st]}</button>`).join('')}
          </div>
        ` : ''}
        <div style="margin-top:10px;font-size:11.5px;color:var(--muted);display:flex;flex-direction:column;gap:4px;">
          ${p.status_logs.map((l) => `<div>• <strong>${STATUS_LABELS[l.new_status]}</strong> (${esc(l.changed_by_name)})${l.note ? ` — ${esc(l.note)}` : ''}</div>`).join('')}
        </div>
      </div>

      <div>
        <div style="font-size:12px;font-weight:700;text-transform:uppercase;color:var(--muted);margin-bottom:8px;">
          Bình luận phối hợp (${p.comments.length})
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;">
          ${p.comments.length === 0
            ? '<div style="font-size:12px;color:var(--muted);">Chưa có bình luận nào.</div>'
            : p.comments.map((c) => `
              <div class="comment-item">
                <div style="font-weight:700;margin-bottom:3px;">${esc(c.user_name)}${c.user_verified ? ' ✓' : ''}</div>
                <div>${esc(c.content)}</div>
              </div>
            `).join('')}
        </div>
      </div>
    `;

    $('detail-body').querySelectorAll('[data-next-status]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          await api(`/posts/${id}/status`, { method: 'PATCH', body: { status: btn.dataset.nextStatus } });
          showToast(`Đã cập nhật: ${STATUS_LABELS[btn.dataset.nextStatus]}`);
          await loadPosts();
          await openDetail(id);
        } catch (err) {
          showToast(err.message, true);
        }
      });
    });
  } catch (err) {
    showToast(err.message, true);
  }
}

// ==================== SỰ KIỆN GIAO DIỆN ====================
function locateUser() {
  if (!navigator.geolocation) {
    showToast('Trình duyệt không hỗ trợ GPS', true);
    return;
  }
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      userLocation = { lat: Number(pos.coords.latitude.toFixed(6)), lng: Number(pos.coords.longitude.toFixed(6)) };
      drawUserCircle();
      loadPosts();
      showToast('Đã định vị vị trí của bạn');
    },
    () => {
      userLocation = { lat: DANANG_CENTER[0], lng: DANANG_CENTER[1] };
      drawUserCircle();
      loadPosts();
      showToast('Không lấy được GPS — tạm dùng trung tâm Đà Nẵng');
    },
    { enableHighAccuracy: true, timeout: 6000 }
  );
}

function drawUserCircle() {
  userLayer.clearLayers();
  if (!userLocation) return;
  L.circleMarker([userLocation.lat, userLocation.lng], {
    radius: 8, fillColor: '#0f766e', color: '#fff', weight: 3, fillOpacity: 1,
  }).addTo(userLayer);

  const radiusKm = Number($('filter-radius').value);
  if (radiusKm > 0) {
    L.circle([userLocation.lat, userLocation.lng], {
      radius: radiusKm * 1000, color: '#0f766e', weight: 1.5, fillColor: '#14b8a6', fillOpacity: 0.08, dashArray: '6 6',
    }).addTo(userLayer);
  }
  map.flyTo([userLocation.lat, userLocation.lng], 13, { duration: 0.5 });
}

function setMobileView(view) {
  const showMap = view === 'map';
  $('map-wrap').classList.toggle('mobile-hidden', !showMap);
  $('sidebar').classList.toggle('mobile-hidden', showMap);
  $('mob-map').classList.toggle('active', showMap);
  $('mob-list').classList.toggle('active', !showMap);
  if (showMap) setTimeout(() => map.invalidateSize(), 100);
}

// Gắn sự kiện nút
['filter-status', 'filter-urgency', 'filter-category'].forEach((id) => $(id).addEventListener('change', loadPosts));
$('filter-search').addEventListener('input', loadPosts);
$('filter-radius').addEventListener('change', () => {
  if ($('filter-radius').value && !userLocation) locateUser();
  else { drawUserCircle(); loadPosts(); }
});
$('btn-locate').addEventListener('click', locateUser);
$('mob-map').addEventListener('click', () => setMobileView('map'));
$('mob-list').addEventListener('click', () => setMobileView('list'));

$('btn-close-detail').addEventListener('click', () => {
  $('detail-drawer').classList.add('hidden');
  selectedPostId = null;
  renderPostList();
});

$('btn-delete-post').addEventListener('click', async () => {
  if (!selectedPostId || !confirm('Xóa điểm cứu trợ này?')) return;
  try {
    await api(`/posts/${selectedPostId}`, { method: 'DELETE' });
    showToast('Đã xóa điểm cứu trợ');
    $('detail-drawer').classList.add('hidden');
    selectedPostId = null;
    loadPosts();
  } catch (err) {
    showToast(err.message, true);
  }
});

$('comment-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!currentUser) { openAuthModal('login'); return; }
  const content = $('comment-input').value.trim();
  if (!content || !selectedPostId) return;
  try {
    const fd = new FormData();
    fd.append('content', content);
    await api(`/posts/${selectedPostId}/comments`, { method: 'POST', body: fd });
    $('comment-input').value = '';
    showToast('Đã gửi bình luận');
    await openDetail(selectedPostId);
    loadPosts();
  } catch (err) {
    showToast(err.message, true);
  }
});

// Modal Tạo ca cứu trợ
$('btn-open-create').addEventListener('click', () => {
  if (!currentUser) {
    showToast('Vui lòng đăng nhập để báo cáo ca cứu trợ');
    openAuthModal('login');
    return;
  }
  $('create-modal').classList.remove('hidden');
});
['btn-close-create', 'btn-cancel-create'].forEach((id) => {
  $(id).addEventListener('click', () => $('create-modal').classList.add('hidden'));
});
$('btn-form-gps').addEventListener('click', () => {
  if (!navigator.geolocation) return showToast('Trình duyệt không hỗ trợ GPS', true);
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const lat = Number(pos.coords.latitude.toFixed(6));
      const lng = Number(pos.coords.longitude.toFixed(6));
      $('input-lat').value = lat;
      $('input-lng').value = lng;
      $('coords-display').textContent = `${lat}, ${lng}`;
      showToast('Đã lấy tọa độ GPS thành công');
    },
    () => showToast('Không lấy được GPS — hãy bấm "Chấm trên bản đồ"', true)
  );
});
$('btn-pick-map').addEventListener('click', () => {
  pickMode = true;
  $('create-modal').classList.add('hidden');
  $('pick-banner').classList.remove('hidden');
  setMobileView('map');
  map.getContainer().style.cursor = 'crosshair';
});

function refreshAfterAuth() {
  renderAuthUI();
  loadPosts();
  if (selectedPostId && !$('detail-drawer').classList.contains('hidden')) {
    openDetail(selectedPostId);
  }
}

$('create-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const fd = new FormData(e.target);
  fd.set('isSensitive', e.target.isSensitive.checked ? 'true' : 'false');
  try {
    const created = await api('/posts', { method: 'POST', body: fd });
    e.target.reset();
    $('input-lat').value = DANANG_CENTER[0];
    $('input-lng').value = DANANG_CENTER[1];
    $('coords-display').textContent = `${DANANG_CENTER[0]}, ${DANANG_CENTER[1]}`;
    $('create-modal').classList.add('hidden');
    showToast('Đã tạo điểm báo cáo cứu trợ!');
    await loadPosts();
    openDetail(created.id);
  } catch (err) {
    showToast(err.message, true);
  }
});

// Modal Đăng nhập / Đăng ký
function setAuthMode(mode) {
  authMode = mode;
  const isReg = authMode === 'register';
  $('auth-title').textContent = isReg ? 'Đăng ký tài khoản' : 'Đăng nhập PawMap';
  $('auth-submit').textContent = isReg ? 'Đăng ký' : 'Đăng nhập';
  $('register-fields').classList.toggle('hidden', !isReg);
  $('demo-login-box').classList.toggle('hidden', isReg);
  $('auth-switch-text').textContent = isReg ? 'Đã có tài khoản?' : 'Chưa có tài khoản?';
  $('btn-switch-auth').textContent = isReg ? 'Đăng nhập' : 'Đăng ký ngay';
}

function openAuthModal(mode = 'login') {
  setAuthMode(mode);
  $('auth-form').reset();
  $('auth-modal').classList.remove('hidden');
}

$('btn-open-auth').addEventListener('click', () => openAuthModal('login'));
$('btn-close-auth').addEventListener('click', () => $('auth-modal').classList.add('hidden'));
$('btn-logout').addEventListener('click', () => {
  localStorage.removeItem('pawmap_token');
  currentUser = null;
  refreshAfterAuth();
  showToast('Đã đăng xuất');
});

$('btn-switch-auth').addEventListener('click', () => {
  setAuthMode(authMode === 'login' ? 'register' : 'login');
});

$('auth-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const body = Object.fromEntries(new FormData(e.target).entries());
  try {
    const res = await api(authMode === 'login' ? '/auth/login' : '/auth/register', { method: 'POST', body });
    localStorage.setItem('pawmap_token', res.token);
    currentUser = res.user;
    $('auth-modal').classList.add('hidden');
    e.target.reset();
    refreshAfterAuth();
    showToast(`Xin chào ${currentUser.name}!`);
  } catch (err) {
    showToast(err.message, true);
  }
});

document.querySelectorAll('[data-demo]').forEach((btn) => {
  btn.addEventListener('click', async () => {
    try {
      const res = await api('/auth/login', {
        method: 'POST',
        body: { email: btn.dataset.demo, password: '123456' },
      });
      localStorage.setItem('pawmap_token', res.token);
      currentUser = res.user;
      $('auth-modal').classList.add('hidden');
      refreshAfterAuth();
      showToast(`Đã đăng nhập: ${currentUser.name}`);
    } catch (err) {
      showToast(err.message, true);
    }
  });
});

// Phím Esc đóng nhanh Drawer / Modal
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    $('detail-drawer').classList.add('hidden');
    selectedPostId = null;
    $('auth-modal').classList.add('hidden');
    if (!pickMode) $('create-modal').classList.add('hidden');
  }
});

// Chạy khi mở trang
(async function init() {
  await checkAuth();
  await loadCategories();
  await loadPosts();
})();
