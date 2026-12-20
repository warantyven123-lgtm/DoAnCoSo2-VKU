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
if (!empty($_FILES['image'])) {
  [$ok, $savedUrl, $uploadErr] = save_uploaded_image($_FILES['image'], 'pin');
  if (!$ok) {
    http_response_code(400);
    echo json_encode(['ok' => false, 'message' => $uploadErr]);
    exit;
  }
  $imageUrl = $savedUrl;
}

$stmt = $pdo->prepare("INSERT INTO rescue_pins
  (author_id, region_id, pin_kind, title, description, animal_type, urgency, lat, lng, is_blurred, image_url)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
$stmt->execute([$user['id'], $regionId, $pinKind, $title, $description, $animalType, $urgency, $lat, $lng, $isBlurred, $imageUrl]);

echo json_encode(['ok' => true, 'id' => $pdo->lastInsertId()]);