<?php
require_once __DIR__ . '/../config/db.php';
header('Content-Type: application/json; charset=utf-8');

$user = current_user();
if (!$user) {
  http_response_code(401);
  echo json_encode(['ok' => false, 'message' => 'Vui lòng đăng nhập để báo cáo.']);
  exit;
}

$pinId  = (int)($_POST['pin_id'] ?? 0);
$reason = trim($_POST['reason'] ?? 'Sai lệch thông tin / tin rác');

if ($pinId <= 0) {
  http_response_code(400);
  echo json_encode(['ok' => false, 'message' => 'Thiếu mã ghim.']);
  exit;
}

$stmt = $pdo->prepare("SELECT id, author_id FROM rescue_pins WHERE id = ? AND moderation_status = 'published' AND pin_kind != 'personal_pin'");
$stmt->execute([$pinId]);
$pin = $stmt->fetch();
if (!$pin) {
  http_response_code(404);
  echo json_encode(['ok' => false, 'message' => 'Pin không tồn tại hoặc không còn hiển thị.']);
  exit;
}
if ($pin['author_id'] !== null && (int)$pin['author_id'] === (int)$user['id']) {
  http_response_code(403);
  echo json_encode(['ok' => false, 'message' => 'Bạn không thể báo cáo pin do chính mình tạo.']);
  exit;
}

if ($reason === '') $reason = 'Sai lệch thông tin / tin rác';
if (function_exists('mb_substr')) $reason = mb_substr($reason, 0, 255, 'UTF-8');

$stmt = $pdo->prepare("SELECT id FROM content_reports WHERE reporter_id = ? AND pin_id = ? AND status = 'open' LIMIT 1");
$stmt->execute([$user['id'], $pinId]);
if ($stmt->fetch()) {
  http_response_code(409);
  echo json_encode(['ok' => false, 'message' => 'Bạn đã báo cáo pin này, Admin đang xem xét.']);
  exit;
}

$stmt = $pdo->prepare("INSERT INTO content_reports (reporter_id, pin_id, reason) VALUES (?, ?, ?)");
$stmt->execute([$user['id'], $pinId, $reason]);

echo json_encode(['ok' => true, 'message' => 'Đã gửi báo cáo cho Admin kiểm duyệt.']);