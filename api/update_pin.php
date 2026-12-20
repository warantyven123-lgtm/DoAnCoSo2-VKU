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
  respond(401, ['ok' => false, 'message' => 'Vui lòng đăng nhập để sửa pin.']);
}

$pinId = (int)($_POST['pin_id'] ?? 0);
$title = trim($_POST['title'] ?? '');
$description = trim($_POST['description'] ?? '');
$animalType = $_POST['animal_type'] ?? '';
$urgency = $_POST['urgency'] ?? '';

if ($pinId <= 0 || $title === '') {
  respond(400, ['ok' => false, 'message' => 'Thiếu mã pin hoặc tiêu đề.']);
}
if (!in_array($animalType, ['dog', 'cat', 'other'], true)) {
  respond(400, ['ok' => false, 'message' => 'Loài vật không hợp lệ.']);
}
if (!in_array($urgency, ['normal', 'urgent', 'critical'], true)) {
  respond(400, ['ok' => false, 'message' => 'Mức độ khẩn cấp không hợp lệ.']);
}
if (function_exists('mb_strlen') && mb_strlen($title, 'UTF-8') > 160) {
  respond(400, ['ok' => false, 'message' => 'Tiêu đề tối đa 160 ký tự.']);
}

try {
  $pdo->beginTransaction();
  $stmt = $pdo->prepare('SELECT id, author_id FROM rescue_pins WHERE id = ? FOR UPDATE');
  $stmt->execute([$pinId]);
  $existingPin = $stmt->fetch();

  if (!$existingPin) {
    $pdo->rollBack();
    respond(404, ['ok' => false, 'message' => 'Pin không tồn tại hoặc đã bị xóa.']);
  }
  if ((int)$existingPin['author_id'] !== (int)$user['id']) {
    $pdo->rollBack();
    respond(403, ['ok' => false, 'message' => 'Bạn chỉ có thể chỉnh sửa pin do chính mình tạo.']);
  }

  $pdo->prepare('UPDATE rescue_pins SET title = ?, description = ?, animal_type = ?, urgency = ? WHERE id = ? AND author_id = ?')
      ->execute([$title, $description, $animalType, $urgency, $pinId, $user['id']]);
  $pdo->commit();

  $stmt = $pdo->prepare('SELECT p.*, r.name AS region_name, u.full_name AS author_name FROM rescue_pins p JOIN regions r ON r.id = p.region_id LEFT JOIN users u ON u.id = p.author_id WHERE p.id = ?');
  $stmt->execute([$pinId]);
  $pin = $stmt->fetch();
  $pin['can_edit'] = true;
  if ((int)$pin['is_blurred'] === 1 && !is_verified_rescuer()) {
    $pin['lat'] = round((float)$pin['lat'], 3);
    $pin['lng'] = round((float)$pin['lng'], 3);
    $pin['location_blurred'] = true;
  } else {
    $pin['location_blurred'] = false;
  }

  respond(200, ['ok' => true, 'pin' => $pin]);
} catch (Throwable $e) {
  if ($pdo->inTransaction()) $pdo->rollBack();
  error_log('Update pin failed for pin ' . $pinId . ': ' . $e->getMessage());
  respond(500, ['ok' => false, 'message' => 'Không thể cập nhật pin do lỗi máy chủ.']);
}
