<?php
require_once __DIR__ . '/../config/db.php';
header('Content-Type: application/json; charset=utf-8');

$user = current_user();
if (!$user) {
  http_response_code(401);
  echo json_encode(['ok' => false, 'message' => 'Vui lòng đăng nhập để tạo ghim.']);
  exit;
}

$title = trim($_POST['title'] ?? '');
$description = trim($_POST['description'] ?? '');
$pinKind = in_array($_POST['pin_kind'] ?? '', ['rescue_case', 'personal_pin'], true) ? $_POST['pin_kind'] : 'rescue_case';
$animalType = in_array($_POST['animal_type'] ?? '', ['dog', 'cat', 'other'], true) ? $_POST['animal_type'] : 'dog';
$urgency = in_array($_POST['urgency'] ?? '', ['normal', 'urgent', 'critical'], true) ? $_POST['urgency'] : 'normal';
$regionId = (int)($_POST['region_id'] ?? 2);
$lat = (float)($_POST['lat'] ?? 0);
$lng = (float)($_POST['lng'] ?? 0);
$isBlurred = isset($_POST['is_blurred']) ? 1 : 0;

if ($title === '' || $lat == 0.0 || $lng == 0.0) {
  http_response_code(400);
  echo json_encode(['ok' => false, 'message' => 'Thiếu tiêu đề hoặc tọa độ trên bản đồ.']);
  exit;
}

$imageUrl = null;
if (!empty($_FILES['image']['name']) && $_FILES['image']['error'] === UPLOAD_ERR_OK) {
  $ext = strtolower(pathinfo($_FILES['image']['name'], PATHINFO_EXTENSION));
  if (in_array($ext, ['jpg', 'jpeg', 'png', 'webp'], true)) {
    $fileName = 'pin_' . time() . '_' . bin2hex(random_bytes(4)) . '.' . $ext;
    $uploadDir = __DIR__ . '/../uploads/';
    if (!is_dir($uploadDir)) mkdir($uploadDir, 0775, true);
    if (move_uploaded_file($_FILES['image']['tmp_name'], $uploadDir . $fileName)) {
      $imageUrl = 'uploads/' . $fileName;
    }
  }
}

$stmt = $pdo->prepare("INSERT INTO rescue_pins
  (author_id, region_id, pin_kind, title, description, animal_type, urgency, lat, lng, is_blurred, image_url)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
$stmt->execute([$user['id'], $regionId, $pinKind, $title, $description, $animalType, $urgency, $lat, $lng, $isBlurred, $imageUrl]);

echo json_encode(['ok' => true, 'id' => $pdo->lastInsertId()]);