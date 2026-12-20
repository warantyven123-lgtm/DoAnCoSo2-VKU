<?php
require_once __DIR__ . '/config/db.php';
$user = current_user();
$regions = $pdo->query("SELECT * FROM regions ORDER BY id ASC")->fetchAll();
?>
<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Bản Đồ Cứu Trợ Động Vật — Đà Nẵng</title>
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
  <link rel="stylesheet" href="https://unpkg.com/leaflet.markercluster@1.5.3/dist/MarkerCluster.css">
  <link rel="stylesheet" href="https://unpkg.com/leaflet.markercluster@1.5.3/dist/MarkerCluster.Default.css">
  <link rel="stylesheet" href="assets/css/style.css">
</head>
<body>
<div class="app-shell">
  <!-- SIDEBAR TRÁI (phong cách interactive map) -->
  <aside class="sidebar">
    <div class="region-header">
      <div>
        <h2 id="activeRegionName">Toàn Đà Nẵng</h2>
        <span class="sub">Bản đồ cứu trợ động vật</span>
      </div>
      <button class="btn-switch" id="toggleRegionDrawer">⇄ Chuyển</button>
    </div>

    <!-- Bộ chuyển khu vực (giống ảnh tham chiếu) -->
    <div class="region-list hidden" id="regionList">
      <?php foreach ($regions as $r): ?>
        <button class="region-item"
                data-id="<?= $r['id'] ?>"
                data-name="<?= htmlspecialchars($r['name']) ?>"
                data-lat="<?= $r['center_lat'] ?>"
                data-lng="<?= $r['center_lng'] ?>"
                data-zoom="<?= $r['default_zoom'] ?>">
          <strong><?= htmlspecialchars($r['name']) ?></strong>
          <span>Xem khu vực</span>
        </button>
      <?php endforeach; ?>
    </div>

    <div class="search-section">
      <form id="placeSearchForm" class="place-search" autocomplete="off">
        <input id="placeSearchInput" type="text" placeholder="Tìm địa điểm..." aria-label="Tìm địa điểm">
        <button type="submit" title="Tìm kiếm" aria-label="Tìm kiếm">⌕</button>
      </form>
      <div id="placeSuggestions" class="place-suggestions hidden"></div>
    </div>

    <div class="filter-section">
      <h3>Loại ghim</h3>
      <div class="chip-grid" id="kindFilters">
        <button class="chip active" data-kind="all">Tất cả</button>
        <button class="chip" data-kind="rescue_case">🐾 Ca cứu trợ</button>
        <button class="chip" data-kind="fixed_clinic">🏥 Bệnh viện thú y</button>
        <button class="chip" data-kind="fixed_shelter">🏠 Trạm cứu hộ</button>
        <?php if ($user): ?>
          <button class="chip" data-kind="personal_pin">⭐ Ghim cá nhân</button>
        <?php endif; ?>
      </div>
    </div>

    <div class="filter-section">
      <h3>Mức độ khẩn cấp</h3>
      <div class="chip-grid" id="urgencyFilters">
        <button class="chip active" data-urgency="all">🌐 Tất cả</button>
        <button class="chip urgent" data-urgency="critical">🚨 Nguy cấp</button>
        <button class="chip warning" data-urgency="urgent">⚠️ Khẩn cấp</button>
        <button class="chip" data-urgency="normal">🟢 Thông thường</button>
      </div>
    </div>

    <div class="sidebar-actions">
      <button class="btn-gold" id="btnAddPin">+ Tạo Ping / Báo cứu trợ</button>
      <button class="btn-outline" id="btnLocate">Lấy GPS của tôi</button>
    </div>

    <div class="auth-bar">
      <?php if ($user): ?>
        <span><?= htmlspecialchars($user['full_name']) ?> (<?= $user['role'] ?>)</span>
        <div>
          <?php if (is_admin()): ?><a href="admin/index.php">Admin</a> · <?php endif; ?>
          <a href="auth/logout.php">Đăng xuất</a>
        </div>
      <?php else: ?>
        <a href="auth/login.php">Đăng nhập</a> · <a href="auth/register.php">Đăng ký</a>
      <?php endif; ?>
    </div>
  </aside>

  <!-- BẢN ĐỒ -->
  <main id="map"></main>

  <!-- CARD CHI TIẾT GHIM (như ảnh tham chiếu) -->
  <div class="pin-card hidden" id="pinCard">
    <div class="pin-card-head">
      <span id="cardKind">Ca cứu trợ</span>
      <button id="closePinCard">✕</button>
    </div>
    <h3 id="cardTitle"></h3>
    <p class="card-author" id="cardAuthor"></p>
    <div class="card-badge" id="cardBadge"></div>
    <img id="cardImage" class="card-img hidden" src="" alt="Ảnh hiện trường">
    <p id="cardDesc"></p>
    <p class="card-time" id="cardTime"></p>
    <section class="comments-panel" aria-label="Bình luận và cập nhật">
      <div class="comments-header">
        <div>
          <h4>Bình luận &amp; cập nhật</h4>
          <span class="comment-count" id="commentCount">Đang tải...</span>
        </div>
        <div class="comment-scroll-controls" aria-label="Điều khiển cuộn bình luận">
          <button type="button" class="comment-scroll-btn" id="scrollCommentsBottom" title="Cuộn đến bình luận mới nhất" aria-label="Cuộn đến bình luận mới nhất">↓ Mới nhất</button>
        </div>
      </div>
      <div id="commentList" class="comment-list" role="log" aria-live="polite"></div>
      <form id="commentForm" class="comment-form" enctype="multipart/form-data">
        <input type="hidden" name="pin_id" id="commentPinId">
        <input type="text" name="content" placeholder="Viết bình luận hoặc cập nhật tình trạng..." aria-label="Nội dung bình luận">
        <select name="lifecycle_status" aria-label="Cập nhật trạng thái ca">
          <option value="">Giữ nguyên trạng thái</option>
          <option value="waiting">Đang chờ cứu trợ</option>
          <option value="accepted">Đã có người tiếp nhận</option>
          <option value="treating">Đang điều trị</option>
          <option value="rescued">Đã hoàn thành</option>
        </select>
        <button class="btn-outline" type="submit">Gửi cập nhật</button>
      </form>
    </section>
    <div class="card-actions">
      <a id="cardDirection" target="_blank" class="btn-outline">Chỉ đường</a>
      <?php if ($user): ?>
        <button class="btn-gold" id="cardReportBtn" type="button">Báo sai lệch</button>
      <?php endif; ?>
      <?php if ($user): ?>
        <button class="btn-outline hidden" id="editPinBtn" type="button">✏️ Sửa pin của tôi</button>
      <?php endif; ?>
      <?php if ($user && !is_admin()): ?>
        <button class="btn-danger hidden" id="deleteOwnPinBtn" type="button">🗑 Xóa pin của tôi</button>
      <?php endif; ?>
      <?php if (is_admin()): ?>
        <button class="btn-danger" id="adminDeletePinBtn" type="button">🗑 Xóa ghim</button>
      <?php endif; ?>
    </div>
  </div>

  <div class="modal-backdrop hidden" id="editPinModal">
    <form class="pin-modal" id="editPinForm">
      <h3>Chỉnh sửa pin của tôi</h3>
      <input type="hidden" name="pin_id" id="editPinId">
      <label>Tiêu đề</label>
      <input type="text" name="title" id="editPinTitle" maxlength="160" required>
      <label>Loài vật</label>
      <select name="animal_type" id="editPinAnimalType">
        <option value="dog">Chó</option>
        <option value="cat">Mèo</option>
        <option value="other">Khác</option>
      </select>
      <label>Mức độ khẩn cấp</label>
      <select name="urgency" id="editPinUrgency">
        <option value="normal">Thông thường</option>
        <option value="urgent">Khẩn cấp</option>
        <option value="critical">Nguy cấp</option>
      </select>
      <label>Mô tả tình trạng</label>
      <textarea name="description" id="editPinDescription" rows="4"></textarea>
      <p class="hint">Vị trí ghim được giữ nguyên khi cập nhật nội dung.</p>
      <div class="modal-btns">
        <button type="button" class="btn-outline" id="cancelEditPin">Hủy</button>
        <button type="submit" class="btn-gold" id="saveEditPin">Cập nhật pin</button>
      </div>
    </form>
  </div>

  <!-- MODAL TẠO PING MỚI -->
  <div class="modal-backdrop hidden" id="pinModal">
    <form class="pin-modal" id="createPinForm" enctype="multipart/form-data">
      <h3>Tạo Ping / Báo Cáo Cứu Trợ</h3>
      <label>Tiêu đề</label>
      <input type="text" name="title" required placeholder="VD: Mèo con bị thương gần cầu Sông Hàn">
      <label>Loại ghim</label>
      <select name="pin_kind">
        <option value="rescue_case">Ca cứu trợ công khai</option>
        <option value="personal_pin">Ghim cá nhân (chỉ mình thấy)</option>
      </select>
      <div class="row-2">
        <div>
          <label>Loài vật</label>
          <select name="animal_type">
            <option value="dog">Chó</option>
            <option value="cat">Mèo</option>
            <option value="other">Khác</option>
          </select>
        </div>
        <div>
          <label>Độ khẩn cấp</label>
          <select name="urgency">
            <option value="normal">Thông thường</option>
            <option value="urgent">Khẩn cấp</option>
            <option value="critical">Nguy cấp</option>
          </select>
        </div>
      </div>
      <label>Khu vực</label>
      <select name="region_id">
        <?php foreach ($regions as $r): if ($r['id'] == 1) continue; ?>
          <option value="<?= $r['id'] ?>"><?= htmlspecialchars($r['name']) ?></option>
        <?php endforeach; ?>
      </select>
      <label>Mô tả tình trạng</label>
      <textarea name="description" rows="2" placeholder="Đặc điểm nhận dạng, tình trạng hiện tại..."></textarea>
      <label>Ảnh hiện trường</label>
      <input type="file" name="image" accept="image/*">
      <label class="checkbox-line">
        <input type="checkbox" name="is_blurred" value="1"> Làm mờ tọa độ (ca nhạy cảm)
      </label>
      <input type="hidden" name="lat" id="inputLat">
      <input type="hidden" name="lng" id="inputLng">
      <p class="hint" id="coordHint">Nhấn trực tiếp lên bản đồ để chọn tọa độ hoặc dùng GPS.</p>
      <div class="modal-btns">
        <button type="button" class="btn-outline" id="cancelPinModal">Hủy</button>
        <button type="submit" class="btn-gold">Lưu Ghim</button>
      </div>
    </form>
  </div>
</div>

<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script src="https://unpkg.com/leaflet.markercluster@1.5.3/dist/leaflet.markercluster.js"></script>
<script src="assets/js/map.js"></script>
</body>
</html>