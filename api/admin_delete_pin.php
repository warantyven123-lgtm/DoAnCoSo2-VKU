<?php
require_once __DIR__ . '/../config/db.php';
header('Content-Type: application/json; charset=utf-8');

function respond($status, $payload) {
  http_response_code($status);
  echo json_encode($payload, JSON_UNESCAPED_UNICODE);
  exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
  header('Allow: POST');
  respond(405, ['ok' => false, 'message' => 'Chỉ hỗ trợ yêu cầu POST.']);
}

if (!is_admin()) {
  respond(403, ['ok' => false, 'message' => 'Chỉ Admin mới có quyền xóa ghim.']);
}

$pinId = (int)($_POST['pin_id'] ?? 0);
$reason = trim($_POST['reason'] ?? 'Admin xóa ghim không phù hợp');
if ($reason === '') $reason = 'Admin xóa ghim không phù hợp';
if (function_exists('mb_substr')) {
  $reason = mb_substr($reason, 0, 80, 'UTF-8');
}

if ($pinId <= 0) {
  respond(400, ['ok' => false, 'message' => 'Mã ghim không hợp lệ.']);
}

try {
  $pdo->beginTransaction();
  $stmt = $pdo->prepare('SELECT id, title, image_url FROM rescue_pins WHERE id = ? FOR UPDATE');
  $stmt->execute([$pinId]);
  $pin = $stmt->fetch();

  if (!$pin) {
    $pdo->rollBack();
    respond(404, ['ok' => false, 'message' => 'Ghim không tồn tại hoặc đã bị xóa.']);
  }

  $cImgs = $pdo->prepare('SELECT image_url FROM comments WHERE pin_id = ? AND image_url IS NOT NULL');
  $cImgs->execute([$pinId]);
  $filesToDelete = array_merge([$pin['image_url']], $cImgs->fetchAll(PDO::FETCH_COLUMN));

  $pdo->prepare("INSERT INTO moderation_logs (admin_id, target_type, target_id, action, reason) VALUES (?, 'pin', ?, 'delete', ?)")
      ->execute([current_user()['id'], $pinId, $reason . ' | ' . $pin['title']]);
  $pdo->prepare('DELETE FROM comments WHERE pin_id = ?')->execute([$pinId]);
  $pdo->prepare('DELETE FROM content_reports WHERE pin_id = ?')->execute([$pinId]);
  $pdo->prepare('DELETE FROM rescue_pins WHERE id = ?')->execute([$pinId]);
  $pdo->commit();

  foreach ($filesToDelete as $img) delete_upload_file($img);

  respond(200, ['ok' => true, 'message' => 'Đã xóa ghim.']);
} catch (Throwable $e) {
  if ($pdo->inTransaction()) $pdo->rollBack();
  error_log('Admin API delete_pin failed for pin ' . $pinId . ': ' . $e->getMessage());
  respond(500, ['ok' => false, 'message' => 'Không thể xóa ghim do lỗi máy chủ.']);
}
