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

$stmt = $pdo->prepare("INSERT INTO content_reports (reporter_id, pin_id, reason) VALUES (?, ?, ?)");
$stmt->execute([$user['id'], $pinId, $reason]);

echo json_encode(['ok' => true, 'message' => 'Đã gửi báo cáo cho Admin kiểm duyệt.']);