<?php
require_once __DIR__ . '/../config/db.php';
if (!is_admin()) { header('Location: ../auth/login.php'); exit; }
$admin = current_user();
$csrfToken = csrf_token();

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
  if (!verify_csrf($_POST['csrf_token'] ?? '')) {
    http_response_code(403);
    die('Phiên thao tác không hợp lệ (CSRF). Vui lòng tải lại trang.');
  }
  $action = $_POST['action'] ?? '';
  if ($action === 'delete_pin') {
    $pinId = (int)($_POST['pin_id'] ?? 0);
    $reason = trim($_POST['reason'] ?? 'Admin xóa ghim vi phạm/sai lệch');
    $returnAnchor = ($_POST['return_to'] ?? '') === 'reports' ? '#reports' : '#pins';
    if ($reason === '') $reason = 'Admin xóa ghim vi phạm/sai lệch';

    if ($pinId > 0) {
      $filesToDelete = [];
      try {
        $pdo->beginTransaction();
        $stmt = $pdo->prepare('SELECT id, title, image_url FROM rescue_pins WHERE id = ?');
        $stmt->execute([$pinId]);
        $pin = $stmt->fetch();

        if ($pin) {
          $cImgs = $pdo->prepare('SELECT image_url FROM comments WHERE pin_id = ? AND image_url IS NOT NULL');
          $cImgs->execute([$pinId]);
          $filesToDelete = array_merge([$pin['image_url']], $cImgs->fetchAll(PDO::FETCH_COLUMN));

          $pdo->prepare("INSERT INTO moderation_logs (admin_id, target_type, target_id, action, reason) VALUES (?, 'pin', ?, 'delete', ?)")
              ->execute([$admin['id'], $pinId, $reason . ' | ' . $pin['title']]);
          $pdo->prepare('DELETE FROM comments WHERE pin_id = ?')->execute([$pinId]);
          $pdo->prepare('DELETE FROM content_reports WHERE pin_id = ?')->execute([$pinId]);
          $pdo->prepare('DELETE FROM rescue_pins WHERE id = ?')->execute([$pinId]);
        }

        $pdo->commit();
        foreach ($filesToDelete as $img) delete_upload_file($img);
      } catch (Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        error_log('Admin delete_pin failed for pin ' . $pinId . ': ' . $e->getMessage());
        header('Location: index.php?msg=pin_delete_error' . $returnAnchor);
        exit;
      }
    }
    header('Location: index.php?msg=pin_deleted' . $returnAnchor);
    exit;
  } elseif ($action === 'toggle_user_status') {
    $targetId = (int)($_POST['target_id'] ?? 0);
    if ($targetId > 0 && $targetId !== (int)$admin['id']) {
      $stmt = $pdo->prepare("SELECT account_status FROM users WHERE id = ? AND role != 'admin'");
      $stmt->execute([$targetId]);
      $targetUser = $stmt->fetch();
      if ($targetUser) {
        $newStatus = $targetUser['account_status'] === 'active' ? 'banned' : 'active';
        $pdo->prepare('UPDATE users SET account_status = ? WHERE id = ?')->execute([$newStatus, $targetId]);
        $pdo->prepare('INSERT INTO moderation_logs (admin_id, target_type, target_id, action, reason) VALUES (?, ?, ?, ?, ?)')
            ->execute([$admin['id'], 'user', $targetId, $newStatus === 'banned' ? 'ban' : 'unban', 'Admin cập nhật trạng thái tài khoản']);
      }
    }
  } elseif ($action === 'verify_rescuer') {
    $targetId = (int)($_POST['target_id'] ?? 0);
    if ($targetId > 0) {
      $pdo->prepare("UPDATE users SET role = 'rescuer', is_verified_badge = 1 WHERE id = ? AND role != 'admin'")->execute([$targetId]);
      $pdo->prepare('INSERT INTO moderation_logs (admin_id, target_type, target_id, action, reason) VALUES (?, ?, ?, ?, ?)')
          ->execute([$admin['id'], 'user', $targetId, 'verify_rescuer', 'Admin cấp huy hiệu Rescuer']);
    }
  }
  header('Location: index.php?msg=user_updated');
  exit;
}

// Danh sách tài khoản, không truy vấn password_hash.
$users = $pdo->query("
  SELECT id, full_name, email, role, is_verified_badge, account_status, created_at
  FROM users
  ORDER BY id DESC
")->fetchAll();

// Toàn bộ ghim, bao gồm cả tọa độ gốc để Admin kiểm duyệt.
$pins = $pdo->query("
  SELECT p.id, p.author_id AS user_id, p.region_id, p.pin_kind, p.title, p.animal_type,
      p.description, p.urgency, p.lifecycle_status, p.moderation_status, p.is_blurred, p.lat, p.lng,
         p.image_url, p.updated_at, u.full_name AS author_name, u.email AS author_email,
         r.name AS region_name
  FROM rescue_pins p
  LEFT JOIN users u ON u.id = p.author_id
  LEFT JOIN regions r ON r.id = p.region_id
  ORDER BY FIELD(p.urgency, 'critical', 'urgent', 'normal'), p.id DESC
")->fetchAll();

// Gộp nhiều báo cáo của cùng một pin để Admin xem xét theo từng pin.
$reports = $pdo->query("
  SELECT p.id AS pin_id, p.title AS pin_title, p.description AS pin_description,
         p.urgency, p.lat, p.lng, p.is_blurred, r.name AS region_name,
         COUNT(cr.id) AS report_count,
         GROUP_CONCAT(DISTINCT cr.reason ORDER BY cr.created_at DESC SEPARATOR ' | ') AS report_reasons,
         GROUP_CONCAT(DISTINCT u.full_name ORDER BY u.full_name SEPARATOR ', ') AS reporter_names,
         GROUP_CONCAT(DISTINCT cr.status ORDER BY cr.status SEPARATOR ', ') AS report_statuses,
         MAX(cr.created_at) AS latest_report_at,
         CASE WHEN SUM(cr.status = 'open') > 0 THEN 0
              WHEN SUM(cr.status = 'resolved') > 0 THEN 1 ELSE 2 END AS review_priority
  FROM content_reports cr
  JOIN rescue_pins p ON p.id = cr.pin_id
  LEFT JOIN users u ON u.id = cr.reporter_id
  LEFT JOIN regions r ON r.id = p.region_id
  GROUP BY p.id, p.title, p.description, p.urgency, p.lat, p.lng, p.is_blurred, r.name
  ORDER BY review_priority, FIELD(p.urgency, 'critical', 'urgent', 'normal'), latest_report_at DESC
")->fetchAll();
$openReportsCount = (int)$pdo->query("SELECT COUNT(*) FROM content_reports WHERE status = 'open'")->fetchColumn();

$h = function ($value) {
  return htmlspecialchars((string)$value, ENT_QUOTES, 'UTF-8');
};
$urgencyLabels = [
  'critical' => '🚨 Nguy cấp',
  'urgent' => '⚠️ Khẩn cấp',
  'normal' => '🟢 Thông thường',
];
$kindLabels = [
  'fixed_clinic' => '🏥 Bệnh viện thú y',
  'fixed_shelter' => '🏠 Trạm cứu hộ',
  'personal_pin' => '⭐ Ghim cá nhân',
  'rescue_case' => '🐾 Ca cứu trợ',
];
?>
<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8"><title>Admin — Bản Đồ Cứu Trợ Đà Nẵng</title>
  <style>
    *{box-sizing:border-box}body{font-family:system-ui,-apple-system,Segoe UI,sans-serif;background:#1e2430;color:#f0e8d5;padding:24px;margin:0}
    .page{max-width:1600px;margin:auto}.topbar{display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap}
    nav{display:flex;gap:10px;flex-wrap:wrap;margin:18px 0}nav a,.back-link{color:#e8d8b5;text-decoration:none}
    nav a{padding:9px 13px;background:#262e3d;border:1px solid #3c465a;border-radius:8px}
    section{margin:28px 0;padding:18px;background:#222a38;border:1px solid #3c465a;border-radius:12px}
    .table-wrap{overflow-x:auto}table{width:100%;border-collapse:collapse;margin:12px 0;background:#262e3d;min-width:800px}
    th,td{border:1px solid #3c465a;padding:9px;text-align:left;font-size:13px;vertical-align:top}th{white-space:nowrap;color:#e8d8b5}
    button{background:#e8d8b5;color:#1e2430;border:0;padding:7px 10px;border-radius:6px;cursor:pointer;font-weight:600;white-space:nowrap}
    button.danger{background:#e7867b}.muted{color:#b4bdcc;font-size:12px}.status{white-space:nowrap}.actions{display:flex;gap:7px;align-items:center;flex-wrap:wrap}
    input[type=text]{min-width:180px;max-width:240px;padding:7px;border:1px solid #59657b;border-radius:6px;background:#1e2430;color:#fff}
    .notice{padding:10px 13px;background:#283b33;border:1px solid #4d8067;border-radius:8px}.notice.error{background:#422f32;border-color:#a65b62}
    .report-alert{display:inline-flex;align-items:center;gap:7px;padding:9px 13px;border:1px solid #a65b62;border-radius:9px;background:#422f32;color:#ffe1dc;text-decoration:none;font-weight:700}
    .report-alert.clear{border-color:#4d8067;background:#283b33;color:#d5f5e5}
    @media(max-width:700px){body{padding:14px}section{padding:12px}}
  </style>
</head>
<body>
  <div class="page">
    <header class="topbar">
      <div><h1>Trang Quản Trị Admin</h1><a class="back-link" href="../index.php">← Quay lại bản đồ</a></div>
      <div class="actions">
        <a class="report-alert <?= $openReportsCount === 0 ? 'clear' : '' ?>" id="reportAlert" href="#reports">
          🔔 <span id="openReportsCount"><?= $openReportsCount ?></span> báo cáo chờ xử lý
        </a>
        <span class="muted">Quản lý <?= count($pins) ?> ghim · <?= count($users) ?> tài khoản</span>
      </div>
    </header>

    <?php if (($_GET['msg'] ?? '') === 'pin_deleted'): ?>
      <p class="notice">Đã xóa ghim và lưu nhật ký kiểm duyệt.</p>
    <?php elseif (($_GET['msg'] ?? '') === 'pin_delete_error'): ?>
      <p class="notice error">Không thể xóa ghim. Giao dịch đã được hoàn tác.</p>
    <?php elseif (($_GET['msg'] ?? '') === 'user_updated'): ?>
      <p class="notice">Đã cập nhật tài khoản.</p>
    <?php endif; ?>

    <nav aria-label="Điều hướng quản trị">
      <a href="#pins">Ca cứu trợ &amp; Ghim</a><a href="#reports">Báo cáo sai lệch</a><a href="#users">Tài khoản người dùng</a>
    </nav>

    <section id="pins">
      <h2>Ca cứu trợ &amp; Ghim</h2>
      <div class="table-wrap"><table>
        <thead><tr><th>ID</th><th>Mức độ</th><th>Loại</th><th>Tiêu đề</th><th>Mô tả</th><th>Người đăng</th><th>Khu vực</th><th>Tọa độ gốc</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
        <tbody>
        <?php foreach ($pins as $p): ?>
          <tr>
            <td><?= (int)$p['id'] ?></td>
            <td class="status"><?= $h($urgencyLabels[$p['urgency']] ?? $p['urgency']) ?></td>
            <td><?= $h($kindLabels[$p['pin_kind']] ?? $p['pin_kind']) ?></td>
            <td><?= $h($p['title']) ?></td>
            <td><?= nl2br($h($p['description'] ?: 'Chưa có mô tả.')) ?></td>
            <td><?= $h($p['author_name'] ?: 'Tài khoản đã xóa') ?><br><span class="muted"><?= $h($p['author_email'] ?? '') ?></span></td>
            <td><?= $h($p['region_name'] ?? 'Không rõ') ?></td>
            <td class="status"><?= $h($p['lat']) ?>, <?= $h($p['lng']) ?><br><span class="muted"><?= (int)$p['is_blurred'] === 1 ? 'Đang làm mờ với người dùng' : 'Không làm mờ' ?></span></td>
            <td class="status"><?= $h($p['moderation_status']) ?><br><span class="muted"><?= $h($p['lifecycle_status']) ?></span></td>
            <td>
              <form method="post" class="actions" onsubmit="return confirm('Xóa vĩnh viễn ghim này?');">
                <input type="hidden" name="csrf_token" value="<?= $h($csrfToken) ?>">
                <input type="hidden" name="action" value="delete_pin">
                <input type="hidden" name="pin_id" value="<?= (int)$p['id'] ?>">
                <input type="text" name="reason" maxlength="80" placeholder="Lý do xóa" aria-label="Lý do xóa ghim">
                <button class="danger" type="submit">Xóa ghim</button>
              </form>
            </td>
          </tr>
        <?php endforeach; ?>
        <?php if (!$pins): ?><tr><td colspan="10">Chưa có ghim nào.</td></tr><?php endif; ?>
        </tbody>
      </table></div>
    </section>

    <section id="reports">
      <h2>Báo cáo sai lệch</h2>
      <div class="table-wrap"><table>
        <thead><tr><th>Pin ID</th><th>Pin bị báo cáo</th><th>Số lượt</th><th>Mức độ</th><th>Khu vực / tọa độ</th><th>Mô tả ghim</th><th>Lý do báo cáo</th><th>Người báo cáo</th><th>Trạng thái / lần báo gần nhất</th><th>Xem xét</th></tr></thead>
        <tbody>
        <?php foreach ($reports as $report): ?>
          <tr>
            <td><?= (int)$report['pin_id'] ?></td>
            <td><?= $h($report['pin_title']) ?></td>
            <td><?= (int)$report['report_count'] ?></td>
            <td class="status"><?= $h($urgencyLabels[$report['urgency'] ?? ''] ?? '—') ?></td>
            <td class="status"><?= $h($report['region_name'] ?? 'Không rõ') ?><br><span class="muted"><?= $report['lat'] !== null ? $h($report['lat']) . ', ' . $h($report['lng']) : 'Không có tọa độ' ?><?= (int)($report['is_blurred'] ?? 0) === 1 ? ' · đã làm mờ với người dùng' : '' ?></span></td>
            <td><?= nl2br($h($report['pin_description'] ?: 'Chưa có mô tả.')) ?></td>
            <td><?= $h($report['report_reasons'] ?: 'Không có lý do') ?></td>
            <td><?= $h($report['reporter_names'] ?: 'Tài khoản không còn tồn tại') ?></td>
            <td class="status"><?= $h($report['report_statuses']) ?><br><span class="muted"><?= $h($report['latest_report_at']) ?></span></td>
            <td>
              <form method="post" class="actions" onsubmit="return confirm('Xóa pin bị báo cáo này cùng tất cả báo cáo liên quan?');">
                  <input type="hidden" name="csrf_token" value="<?= $h($csrfToken) ?>">
                  <input type="hidden" name="action" value="delete_pin">
                  <input type="hidden" name="pin_id" value="<?= (int)$report['pin_id'] ?>">
                  <input type="hidden" name="return_to" value="reports">
                  <input type="text" name="reason" maxlength="80" value="Xóa theo <?= (int)$report['report_count'] ?> lượt báo cáo" aria-label="Lý do xóa ghim">
                  <button class="danger" type="submit">Xóa pin</button>
              </form>
            </td>
          </tr>
        <?php endforeach; ?>
        <?php if (!$reports): ?><tr><td colspan="10">Chưa có pin nào bị báo cáo.</td></tr><?php endif; ?>
        </tbody>
      </table></div>
    </section>

    <section id="users">
      <h2>Tài khoản người dùng</h2>
      <div class="table-wrap"><table>
        <thead><tr><th>ID</th><th>Họ tên</th><th>Email</th><th>Vai trò</th><th>Huy hiệu Rescuer</th><th>Trạng thái khóa</th><th>Thao tác</th></tr></thead>
        <tbody>
        <?php foreach ($users as $u): ?>
          <tr>
            <td><?= (int)$u['id'] ?></td>
            <td><?= $h($u['full_name']) ?></td>
            <td><?= $h($u['email']) ?></td>
            <td><?= $h($u['role']) ?></td>
            <td><?= (int)$u['is_verified_badge'] === 1 ? '✅ Đã xác minh' : 'Chưa có' ?></td>
            <td><?= $u['account_status'] === 'active' ? 'Hoạt động' : 'Đã khóa (' . $h($u['account_status']) . ')' ?></td>
            <td><div class="actions">
              <?php if ((int)$u['is_verified_badge'] !== 1 && $u['role'] !== 'admin'): ?>
                <form method="post"><input type="hidden" name="csrf_token" value="<?= $h($csrfToken) ?>"><input type="hidden" name="target_id" value="<?= (int)$u['id'] ?>"><button name="action" value="verify_rescuer">Cấp huy hiệu</button></form>
              <?php endif; ?>
              <?php if ($u['role'] !== 'admin' && (int)$u['id'] !== (int)$admin['id']): ?>
                <form method="post" onsubmit="return confirm('<?= $u['account_status'] === 'active' ? 'Khóa' : 'Mở khóa' ?> tài khoản này?');">
                  <input type="hidden" name="csrf_token" value="<?= $h($csrfToken) ?>">
                  <input type="hidden" name="target_id" value="<?= (int)$u['id'] ?>">
                  <button class="<?= $u['account_status'] === 'active' ? 'danger' : '' ?>" name="action" value="toggle_user_status"><?= $u['account_status'] === 'active' ? 'Khóa tài khoản' : 'Mở khóa' ?></button>
                </form>
              <?php endif; ?>
            </div></td>
          </tr>
        <?php endforeach; ?>
        <?php if (!$users): ?><tr><td colspan="7">Chưa có tài khoản nào.</td></tr><?php endif; ?>
        </tbody>
      </table></div>
    </section>
  </div>
  <script>
    const reportAlert = document.getElementById('reportAlert');
    const openReportsCount = document.getElementById('openReportsCount');
    async function refreshReportAlert() {
      try {
        const response = await fetch('../api/admin_report_count.php', { cache: 'no-store' });
        const result = await response.json();
        if (!response.ok || !result.ok) return;
        openReportsCount.textContent = result.count;
        reportAlert.classList.toggle('clear', Number(result.count) === 0);
      } catch (error) {
        // Keep the last server-rendered count if the notification check fails.
      }
    }
    window.setInterval(refreshReportAlert, 20000);
  </script>
</body>
</html>