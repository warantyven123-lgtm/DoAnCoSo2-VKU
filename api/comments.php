<?php
require_once __DIR__ . '/../config/db.php';
header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
  $pinId = (int)($_GET['pin_id'] ?? 0);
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

$imageUrl = null;
if (!empty($_FILES['image']['name']) && $_FILES['image']['error'] === UPLOAD_ERR_OK) {
  $ext = strtolower(pathinfo($_FILES['image']['name'], PATHINFO_EXTENSION));
  if (in_array($ext, ['jpg', 'jpeg', 'png', 'webp'], true)) {
    $fileName = 'cmt_' . time() . '_' . bin2hex(random_bytes(4)) . '.' . $ext;
    $uploadDir = __DIR__ . '/../uploads/';
    if (!is_dir($uploadDir)) mkdir($uploadDir, 0775, true);
    if (move_uploaded_file($_FILES['image']['tmp_name'], $uploadDir . $fileName)) {
      $imageUrl = 'uploads/' . $fileName;
    }
  }
}

$stmt = $pdo->prepare("INSERT INTO comments (pin_id, user_id, content, image_url) VALUES (?, ?, ?, ?)");
$stmt->execute([$pinId, $user['id'], $content, $imageUrl]);

// Cho phép rescuer/admin hoặc chủ bài cập nhật trạng thái vòng đời ca
$allowedStatus = ['waiting', 'accepted', 'treating', 'rescued'];
if (in_array($status, $allowedStatus, true)) {
  $pinStmt = $pdo->prepare("SELECT author_id FROM rescue_pins WHERE id = ?");
  $pinStmt->execute([$pinId]);
  $pin = $pinStmt->fetch();
  if ($pin && (is_verified_rescuer() || (int)$pin['author_id'] === $user['id'])) {
    $pdo->prepare("UPDATE rescue_pins SET lifecycle_status = ? WHERE id = ?")->execute([$status, $pinId]);
  }
}

echo json_encode(['ok' => true]);