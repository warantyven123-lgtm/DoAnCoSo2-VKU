<?php
require_once __DIR__ . '/../config/db.php';
header('Content-Type: application/json; charset=utf-8');

if (!is_admin()) {
  http_response_code(403);
  echo json_encode(['ok' => false, 'message' => 'Không có quyền xem thông báo Admin.']);
  exit;
}

$count = (int)$pdo->query("SELECT COUNT(*) FROM content_reports WHERE status = 'open'")->fetchColumn();
echo json_encode(['ok' => true, 'count' => $count]);
