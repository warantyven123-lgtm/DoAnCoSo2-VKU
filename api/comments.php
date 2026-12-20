<?php
require_once __DIR__ . '/../config/db.php';
header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
  $pinId = (int)($_GET['pin_id'] ?? 0);
  $user = current_user();
  $pinStmt = $pdo->prepare("SELECT id, author_id, pin_kind, moderation_status FROM rescue_pins WHERE id = ? LIMIT 1");
  $pinStmt->execute([$pinId]);
  $pin = $pinStmt->fetch();
  if (!$pin || ($pin['moderation_status'] !== 'published' && !is_admin())) {
    http_response_code(404);
    echo json_encode(['ok' => false, 'message' => 'Không tìm thấy ghim.']);
    exit;
  }
  if ($pin['pin_kind'] === 'personal_pin' && (!$user || ((int)$pin['author_id'] !== (int)$user['id'] && !is_admin()))) {
    http_response_code(403);
    echo json_encode(['ok' => false, 'message' => 'Không có quyền xem bình luận của ghim cá nhân này.']);
    exit;
  }

  $stmt = $pdo->prepare("SELECT c.id, c.content, c.image_url, c.created_at, u.full_name, u.role, u.is_verified_badge
                         FROM comments c JOIN users u ON u.id = c.user_id
                         WHERE c.pin_id = ? ORDER BY c.created_at ASC");
  $stmt->execute([$pinId]);
  echo json_encode(['ok' => true, 'data' => $stmt->fetchAll()]);
  exit;
}

$user = current_user();
if (!$user) {
  http_response_code(401);
  echo json_encode(['ok' => false, 'message' => 'Cần đăng nhập để bình luận.']);
  exit;
}

$pinId   = (int)($_POST['pin_id'] ?? 0);
$content = trim($_POST['content'] ?? '');
$status  = $_POST['lifecycle_status'] ?? '';

if ($pinId <= 0 || $content === '') {
  http_response_code(400);
  echo json_encode(['ok' => false, 'message' => 'Thiếu nội dung bình luận.']);
  exit;
}

$pinStmt = $pdo->prepare("SELECT id, author_id, pin_kind, moderation_status FROM rescue_pins WHERE id = ? LIMIT 1");
$pinStmt->execute([$pinId]);
$pin = $pinStmt->fetch();
if (!$pin || ($pin['moderation_status'] !== 'published' && !is_admin())) {
  http_response_code(404);
  echo json_encode(['ok' => false, 'message' => 'Ghim không tồn tại hoặc đã bị ẩn.']);
  exit;
}
if ($pin['pin_kind'] === 'personal_pin' && (int)$pin['author_id'] !== (int)$user['id'] && !is_admin()) {
  http_response_code(403);
  echo json_encode(['ok' => false, 'message' => 'Không có quyền bình luận trên ghim cá nhân của người khác.']);
  exit;
}

$imageUrl = null;
if (!empty($_FILES['image'])) {
  [$ok, $savedUrl, $uploadErr] = save_uploaded_image($_FILES['image'], 'cmt');
  if (!$ok) {
    http_response_code(400);
    echo json_encode(['ok' => false, 'message' => $uploadErr]);
    exit;
  }
  $imageUrl = $savedUrl;
}

$stmt = $pdo->prepare("INSERT INTO comments (pin_id, user_id, content, image_url) VALUES (?, ?, ?, ?)");
$stmt->execute([$pinId, $user['id'], $content, $imageUrl]);

// Cho phép rescuer/admin hoặc chủ bài cập nhật trạng thái vòng đời ca
$allowedStatus = ['waiting', 'accepted', 'treating', 'rescued'];
if (in_array($status, $allowedStatus, true)) {
  if (is_verified_rescuer() || (int)$pin['author_id'] === (int)$user['id']) {
    $pdo->prepare("UPDATE rescue_pins SET lifecycle_status = ? WHERE id = ?")->execute([$status, $pinId]);
  }
}

echo json_encode(['ok' => true]);