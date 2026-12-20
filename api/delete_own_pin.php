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

$user = current_user();
if (!$user) {
  respond(401, ['ok' => false, 'message' => 'Vui lòng đăng nhập để xóa pin.']);
}

$pinId = (int)($_POST['pin_id'] ?? 0);
if ($pinId <= 0) {
  respond(400, ['ok' => false, 'message' => 'Mã pin không hợp lệ.']);
}

try {
  $pdo->beginTransaction();
  $stmt = $pdo->prepare('SELECT id, author_id, image_url FROM rescue_pins WHERE id = ? FOR UPDATE');
  $stmt->execute([$pinId]);
  $pin = $stmt->fetch();

  if (!$pin) {
    $pdo->rollBack();
    respond(404, ['ok' => false, 'message' => 'Pin không tồn tại hoặc đã bị xóa.']);
  }
  if ((int)$pin['author_id'] !== (int)$user['id']) {
    $pdo->rollBack();
    respond(403, ['ok' => false, 'message' => 'Bạn chỉ có thể xóa pin do chính mình tạo.']);
  }

  $cImgs = $pdo->prepare('SELECT image_url FROM comments WHERE pin_id = ? AND image_url IS NOT NULL');
  $cImgs->execute([$pinId]);
  $filesToDelete = array_merge([$pin['image_url']], $cImgs->fetchAll(PDO::FETCH_COLUMN));

  $pdo->prepare('DELETE FROM comments WHERE pin_id = ?')->execute([$pinId]);
  $pdo->prepare('DELETE FROM content_reports WHERE pin_id = ?')->execute([$pinId]);
  $pdo->prepare('DELETE FROM rescue_pins WHERE id = ? AND author_id = ?')->execute([$pinId, $user['id']]);
  $pdo->commit();

  foreach ($filesToDelete as $img) delete_upload_file($img);

  respond(200, ['ok' => true, 'message' => 'Đã xóa pin của bạn.']);
} catch (Throwable $e) {
  if ($pdo->inTransaction()) $pdo->rollBack();
  error_log('Owner delete_pin failed for pin ' . $pinId . ': ' . $e->getMessage());
  respond(500, ['ok' => false, 'message' => 'Không thể xóa pin do lỗi máy chủ.']);
}
