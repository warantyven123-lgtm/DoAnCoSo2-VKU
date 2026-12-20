<?php
require_once __DIR__ . '/../config/db.php';
header('Content-Type: application/json; charset=utf-8');

$kind = $_GET['kind'] ?? 'all';
$urgency = $_GET['urgency'] ?? 'all';
$regionId = isset($_GET['region_id']) ? (int)$_GET['region_id'] : 0;
$user = current_user();

$sql = "SELECT p.*, r.name AS region_name, u.full_name AS author_name
        FROM rescue_pins p
        JOIN regions r ON r.id = p.region_id
  LEFT JOIN users u ON u.id = p.author_id
        WHERE p.moderation_status = 'published'";
$params = [];

// Ghim cá nhân chỉ hiện cho chính chủ
if ($user) {
  $sql .= " AND (p.pin_kind != 'personal_pin' OR p.author_id = :uid)";
  $params[':uid'] = $user['id'];
} else {
  $sql .= " AND p.pin_kind != 'personal_pin'";
}

if ($kind !== 'all') {
  $sql .= " AND p.pin_kind = :kind";
  $params[':kind'] = $kind;
}
if ($urgency !== 'all') {
  $sql .= " AND p.urgency = :urgency";
  $params[':urgency'] = $urgency;
}
if ($regionId > 1) { // id = 1 là "Toàn Đà Nẵng"
  $sql .= " AND p.region_id = :region_id";
  $params[':region_id'] = $regionId;
}

$sql .= " ORDER BY p.created_at DESC";
$stmt = $pdo->prepare($sql);
$stmt->execute($params);
$pins = $stmt->fetchAll();

// Làm mờ tọa độ nếu ca nhạy cảm & người xem không phải rescuer/admin
foreach ($pins as &$pin) {
  $pin['can_edit'] = $user && (int)$pin['author_id'] === (int)$user['id'];
  if ((int)$pin['is_blurred'] === 1 && !is_verified_rescuer()) {
    $pin['lat'] = round((float)$pin['lat'], 3);
    $pin['lng'] = round((float)$pin['lng'], 3);
    $pin['location_blurred'] = true;
  } else {
    $pin['location_blurred'] = false;
  }
}

echo json_encode(['ok' => true, 'data' => $pins]);