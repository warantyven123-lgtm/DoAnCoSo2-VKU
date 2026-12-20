const map = L.map('map').setView([16.0544, 108.2022], 12);

L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution: '&copy; OpenStreetMap contributors'
}).addTo(map);

const markersLayer = L.markerClusterGroup().addTo(map);
let state = { kind: 'all', urgency: 'all', region_id: 1 };
let draftMarker = null;
let activePinId = null;

function getPinMeta(pin) {
  // Ghim cố định vẫn giữ nhận diện riêng
  if (pin.pin_kind === 'fixed_clinic') {
    return {
      color: '#2ecc71',
      border: '#e8d8b5',
      symbol: '🏥',
      badge: '🏥 Bệnh viện thú y',
      pulse: false
    };
  }
  if (pin.pin_kind === 'fixed_shelter') {
    return {
      color: '#3498db',
      border: '#e8d8b5',
      symbol: '🏠',
      badge: '🏠 Trạm cứu hộ',
      pulse: false
    };
  }
  if (pin.pin_kind === 'personal_pin') {
    return {
      color: '#9b59b6',
      border: '#e9d5ff',
      symbol: '⭐',
      badge: '⭐ Ghim cá nhân',
      pulse: false
    };
  }

  // Các ca cứu trợ / pin động: icon nổi bật theo mức độ khẩn cấp
  if (pin.urgency === 'critical') {
    return {
      color: '#e74c3c',
      border: '#ffe2de',
      symbol: '🚨',
      badge: '🚨 Nguy cấp',
      pulse: true
    };
  }
  if (pin.urgency === 'urgent') {
    return {
      color: '#f39c12',
      border: '#fff0c2',
      symbol: '⚠️',
      badge: '⚠️ Khẩn cấp',
      pulse: false
    };
  }
  return {
    color: '#27ae60',
    border: '#dcfce7',
    symbol: '🟢',
    badge: '🟢 Thông thường',
    pulse: false
  };
}

function makeIcon(pin) {
  const m = getPinMeta(pin);
  return L.divIcon({
    className: 'custom-pin-wrap',
    html: `
      <div class="map-pin ${m.pulse ? 'pin-pulse' : ''}"
           style="background:${m.color}; border-color:${m.border};">
        <span>${m.symbol}</span>
      </div>
    `,
    iconSize: [36, 36],
    iconAnchor: [18, 18]
  });
}

async function loadPins() {
  const qs = new URLSearchParams(state).toString();
  const res = await fetch(`api/pins.php?${qs}`);
  const json = await res.json();
  markersLayer.clearLayers();
  if (!json.ok) return [];

  json.data.forEach(pin => {
    const marker = L.marker([pin.lat, pin.lng], { icon: makeIcon(pin) });
    marker.on('click', () => openPinCard(pin));
    markersLayer.addLayer(marker);
  });
  return json.data;
}

function openPinCard(pin) {
  const commentPinId = document.getElementById('commentPinId');
  if (commentPinId) commentPinId.value = String(pin.id);
  document.getElementById('pinCard').classList.remove('hidden');
  const labels = {
    fixed_clinic: 'Bệnh viện thú y',
    fixed_shelter: 'Trạm cứu hộ',
    rescue_case: 'Ca cứu trợ',
    personal_pin: 'Ghim cá nhân'
  };
  const meta = getPinMeta(pin);
  document.getElementById('cardBadge').textContent =
    `${pin.region_name} · ${meta.badge}${pin.location_blurred ? ' · Tọa độ đã làm mờ' : ''}`;
  document.getElementById('cardKind').textContent = labels[pin.pin_kind] || 'Điểm ghim';
  document.getElementById('cardTitle').textContent = pin.title;
  document.getElementById('cardAuthor').textContent = `Người tạo: ${pin.author_name || (pin.author_id ? 'Tài khoản không còn tồn tại' : 'Hệ thống')}`;
  document.getElementById('cardDesc').textContent = pin.description || 'Chưa có mô tả chi tiết.';
  document.getElementById('cardTime').textContent = `Thời gian cập nhật: ${pin.updated_at}`;

  const img = document.getElementById('cardImage');
  if (pin.image_url) { img.src = pin.image_url; img.classList.remove('hidden'); }
  else { img.classList.add('hidden'); }

  document.getElementById('cardDirection').href =
    `https://www.google.com/maps/dir/?api=1&destination=${pin.lat},${pin.lng}`;
  loadPinComments(pin.id);

  const editPinBtn = document.getElementById('editPinBtn');
  if (editPinBtn) {
    editPinBtn.classList.toggle('hidden', !pin.can_edit);
    editPinBtn.onclick = () => {
      document.getElementById('editPinId').value = pin.id;
      document.getElementById('editPinTitle').value = pin.title || '';
      document.getElementById('editPinDescription').value = pin.description || '';
      document.getElementById('editPinAnimalType').value = pin.animal_type || 'other';
      document.getElementById('editPinUrgency').value = pin.urgency || 'normal';
      document.getElementById('editPinModal').classList.remove('hidden');
    };
  }

  const deleteOwnPinBtn = document.getElementById('deleteOwnPinBtn');
  if (deleteOwnPinBtn) {
    deleteOwnPinBtn.classList.toggle('hidden', !pin.can_edit);
  }

  const reportPinBtn = document.getElementById('cardReportBtn');
  if (reportPinBtn) reportPinBtn.classList.toggle('hidden', !!pin.can_edit);
}

async function loadPinComments(pinId) {
  const commentList = document.getElementById('commentList');
  const commentCount = document.getElementById('commentCount');
  if (!commentList) return;
  commentList.textContent = 'Đang tải bình luận...';
  if (commentCount) commentCount.textContent = 'Đang tải...';

  try {
    const response = await fetch(`api/comments.php?pin_id=${encodeURIComponent(pinId)}`);
    const result = await response.json();
    if (!response.ok || !result.ok) throw new Error('Comments request failed');
    if (activePinId !== Number(pinId)) return;

    commentList.replaceChildren();
    if (!result.data.length) {
      commentList.textContent = 'Chưa có bình luận nào.';
      if (commentCount) commentCount.textContent = '0 bình luận';
      return;
    }

    result.data.forEach(comment => {
      const item = document.createElement('div');
      item.className = 'comment-item';

      const meta = document.createElement('div');
      meta.className = 'comment-meta';
      const author = document.createElement('strong');
      author.textContent = comment.full_name || 'Người dùng';
      meta.appendChild(author);
      if (Number(comment.is_verified_badge) === 1) {
        const badge = document.createElement('span');
        badge.className = 'comment-rescuer-badge';
        badge.textContent = ' ✓ Rescuer';
        meta.appendChild(badge);
      }
      const date = document.createElement('span');
      date.className = 'comment-date';
      date.textContent = comment.created_at || '';
      meta.appendChild(date);

      const content = document.createElement('p');
      content.className = 'comment-content';
      content.textContent = comment.content || '';
      item.append(meta, content);

      if (comment.image_url) {
        const image = document.createElement('img');
        image.className = 'comment-image';
        image.src = comment.image_url;
        image.alt = 'Ảnh đính kèm bình luận';
        item.appendChild(image);
      }
      commentList.appendChild(item);
    });
    if (commentCount) commentCount.textContent = `${result.data.length} bình luận`;
    commentList.scrollTo({ top: commentList.scrollHeight, behavior: 'smooth' });
  } catch (error) {
    if (activePinId === Number(pinId)) {
      commentList.textContent = 'Không thể tải bình luận.';
      if (commentCount) commentCount.textContent = 'Lỗi tải';
    }
  }
}

document.getElementById('closePinCard').onclick = () =>
  document.getElementById('pinCard').classList.add('hidden');

const reportPinBtn = document.getElementById('cardReportBtn');
if (reportPinBtn) {
  reportPinBtn.onclick = async () => {
    if (!activePinId) return;
    const reason = prompt('Vì sao bạn muốn báo cáo pin này?', 'Thông tin sai lệch hoặc không phù hợp');
    if (reason === null) return;

    const formData = new FormData();
    formData.append('pin_id', String(activePinId));
    formData.append('reason', reason.trim().slice(0, 255));
    reportPinBtn.disabled = true;

    try {
      const response = await fetch('api/report_pin.php', { method: 'POST', body: formData });
      const result = await response.json();
      if (!response.ok || !result.ok) {
        alert(result.message || 'Không thể gửi báo cáo.');
        return;
      }
      alert(result.message || 'Đã gửi báo cáo cho Admin xem xét.');
    } catch (error) {
      alert('Không thể kết nối để gửi báo cáo. Vui lòng thử lại.');
    } finally {
      reportPinBtn.disabled = false;
    }
  };
}

const commentForm = document.getElementById('commentForm');
const commentList = document.getElementById('commentList');
document.getElementById('scrollCommentsBottom').onclick = () =>
  commentList.scrollTo({ top: commentList.scrollHeight, behavior: 'smooth' });

if (commentForm) {
  commentForm.onsubmit = async event => {
    event.preventDefault();
    if (!activePinId) return;

    const pinId = activePinId;
    const center = map.getCenter();
    const zoom = map.getZoom();
    const submitButton = commentForm.querySelector('button[type="submit"]');
    const pinIdField = document.getElementById('commentPinId');
    pinIdField.value = String(pinId);
    submitButton.disabled = true;

    try {
      const response = await fetch('api/comments.php', {
        method: 'POST',
        body: new FormData(commentForm)
      });
      const result = await response.json();
      if (!response.ok || !result.ok) {
        alert(result.message || 'Không thể gửi cập nhật.');
        return;
      }

      commentForm.elements.content.value = '';
      commentForm.elements.lifecycle_status.value = '';
      const pins = await loadPins();
      map.setView(center, zoom, { animate: false });
      const refreshedPin = pins.find(pin => Number(pin.id) === pinId);
      if (refreshedPin) openPinCard(refreshedPin);
      alert('Đã gửi cập nhật.');
    } catch (error) {
      alert('Không thể kết nối để gửi cập nhật. Vui lòng thử lại.');
    } finally {
      submitButton.disabled = false;
    }
  };
}

const editPinModal = document.getElementById('editPinModal');
const editPinForm = document.getElementById('editPinForm');
if (editPinModal && editPinForm) {
  document.getElementById('cancelEditPin').onclick = () => editPinModal.classList.add('hidden');
  editPinForm.onsubmit = async event => {
    event.preventDefault();
    const saveButton = document.getElementById('saveEditPin');
    const center = map.getCenter();
    const zoom = map.getZoom();
    saveButton.disabled = true;

    try {
      const response = await fetch('api/update_pin.php', {
        method: 'POST',
        body: new FormData(editPinForm)
      });
      const result = await response.json();
      if (!response.ok || !result.ok) {
        alert(result.message || 'Không thể cập nhật pin.');
        return;
      }

      editPinModal.classList.add('hidden');
      await loadPins();
      map.setView(center, zoom, { animate: false });
      openPinCard(result.pin);
      alert('Đã cập nhật pin.');
    } catch (error) {
      alert('Không thể kết nối để cập nhật pin. Vui lòng thử lại.');
    } finally {
      saveButton.disabled = false;
    }
  };
}

const adminDeletePinBtn = document.getElementById('adminDeletePinBtn');
if (adminDeletePinBtn) {
  adminDeletePinBtn.onclick = async () => {
    if (!activePinId || !confirm('Bạn có chắc muốn xóa ghim này không?')) return;
    const reasonInput = prompt('Lý do xóa ghim:', 'Nội dung không phù hợp');
    if (reasonInput === null) return;

    const formData = new FormData();
    formData.append('pin_id', String(activePinId));
    formData.append('reason', Array.from(reasonInput.trim()).slice(0, 80).join(''));
    adminDeletePinBtn.disabled = true;

    try {
      const response = await fetch('api/admin_delete_pin.php', { method: 'POST', body: formData });
      const result = await response.json();
      if (!response.ok || !result.ok) {
        alert(result.message || 'Không thể xóa ghim.');
        return;
      }

      document.getElementById('pinCard').classList.add('hidden');
      activePinId = null;
      await loadPins();
      alert('Đã xóa ghim.');
    } catch (error) {
      alert('Không thể kết nối để xóa ghim. Vui lòng thử lại.');
    } finally {
      adminDeletePinBtn.disabled = false;
    }
  };
}

const deleteOwnPinBtn = document.getElementById('deleteOwnPinBtn');
if (deleteOwnPinBtn) {
  deleteOwnPinBtn.onclick = async () => {
    if (!activePinId || !confirm('Bạn có chắc muốn xóa pin do mình tạo không? Thao tác này không thể hoàn tác.')) return;

    const formData = new FormData();
    formData.append('pin_id', String(activePinId));
    deleteOwnPinBtn.disabled = true;

    try {
      const response = await fetch('api/delete_own_pin.php', { method: 'POST', body: formData });
      const result = await response.json();
      if (!response.ok || !result.ok) {
        alert(result.message || 'Không thể xóa pin.');
        return;
      }

      document.getElementById('pinCard').classList.add('hidden');
      activePinId = null;
      await loadPins();
      alert('Đã xóa pin của bạn.');
    } catch (error) {
      alert('Không thể kết nối để xóa pin. Vui lòng thử lại.');
    } finally {
      deleteOwnPinBtn.disabled = false;
    }
  };
}

document.getElementById('toggleRegionDrawer').onclick = () =>
  document.getElementById('regionList').classList.toggle('hidden');

document.querySelectorAll('.region-item').forEach(btn => {
  btn.onclick = () => {
    const { id, name, lat, lng, zoom } = btn.dataset;
    state.region_id = Number(id);
    document.getElementById('activeRegionName').textContent = name;
    document.querySelectorAll('.region-item').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    map.flyTo([Number(lat), Number(lng)], Number(zoom), { duration: 0.9 });
    document.getElementById('regionList').classList.add('hidden');
    loadPins();
  };
});

document.querySelectorAll('#kindFilters .chip').forEach(btn => {
  btn.onclick = () => {
    state.kind = btn.dataset.kind;
    document.querySelectorAll('#kindFilters .chip').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    loadPins();
  };
});

document.querySelectorAll('#urgencyFilters .chip').forEach(btn => {
  btn.onclick = () => {
    state.urgency = btn.dataset.urgency;
    document.querySelectorAll('#urgencyFilters .chip').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    loadPins();
  };
});

map.on('click', e => {
  const { lat, lng } = e.latlng;
  document.getElementById('inputLat').value = lat.toFixed(6);
  document.getElementById('inputLng').value = lng.toFixed(6);
  document.getElementById('coordHint').textContent = `Đã chọn: ${lat.toFixed(5)}, ${lng.toFixed(5)}`;
  if (draftMarker) map.removeLayer(draftMarker);
  draftMarker = L.marker([lat, lng]).addTo(map);
});

document.getElementById('btnLocate').onclick = () => {
  if (!navigator.geolocation) return alert('Trình duyệt không hỗ trợ GPS.');
  navigator.geolocation.getCurrentPosition(pos => {
    const { latitude, longitude } = pos.coords;
    map.flyTo([latitude, longitude], 15);
  });
};

document.getElementById('btnAddPin').onclick = () =>
  document.getElementById('pinModal').classList.remove('hidden');
document.getElementById('cancelPinModal').onclick = () =>
  document.getElementById('pinModal').classList.add('hidden');

document.getElementById('createPinForm').onsubmit = async e => {
  e.preventDefault();
  const fd = new FormData(e.target);
  const res = await fetch('api/create_pin.php', { method: 'POST', body: fd });
  const json = await res.json();
  if (!json.ok) return alert(json.message || 'Không thể lưu ghim.');
  document.getElementById('pinModal').classList.add('hidden');
  e.target.reset();
  if (draftMarker) { map.removeLayer(draftMarker); draftMarker = null; }
};

async function geocodePlace(query) {
  const normalized = /đà nẵng|da nang|việt nam|vietnam/i.test(query)
    ? query
    : `${query}, Đà Nẵng, Việt Nam`;
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&countrycodes=vn&q=${encodeURIComponent(normalized)}`;
  const response = await fetch(url, { headers: { 'Accept-Language': 'vi' } });
  if (!response.ok) throw new Error('Không thể tìm địa điểm');
  return response.json();
}

function showPlaceSuggestions(results) {
  const box = document.getElementById('placeSuggestions');
  box.replaceChildren();
  if (!results.length) {
    box.classList.add('hidden');
    return;
  }
  results.forEach(result => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'place-suggestion';
    button.textContent = result.display_name;
    button.onclick = () => {
      const lat = Number(result.lat);
      const lng = Number(result.lon);
      map.flyTo([lat, lng], 16, { duration: 0.8 });
      box.classList.add('hidden');
      document.getElementById('placeSearchInput').value = result.display_name;
    };
    box.appendChild(button);
  });
  box.classList.remove('hidden');
}

const placeSearchForm = document.getElementById('placeSearchForm');
placeSearchForm.onsubmit = async event => {
  event.preventDefault();
  const input = document.getElementById('placeSearchInput');
  const query = input.value.trim();
  if (!query) return;
  try {
    const results = await geocodePlace(query);
    showPlaceSuggestions(results);
  } catch (error) {
    alert(error.message || 'Không thể tìm địa điểm.');
  }
};

let searchDebounce = null;
document.getElementById('placeSearchInput').addEventListener('input', event => {
  clearTimeout(searchDebounce);
  const query = event.target.value.trim();
  if (query.length < 3) {
    document.getElementById('placeSuggestions').classList.add('hidden');
    return;
  }
  searchDebounce = setTimeout(async () => {
    try { showPlaceSuggestions(await geocodePlace(query)); }
    catch (_) { /* bỏ qua lỗi gợi ý */ }
  }, 450);
});