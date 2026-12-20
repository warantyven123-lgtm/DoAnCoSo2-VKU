<?php
if (session_status() === PHP_SESSION_NONE) {
  session_start();
}

$host = '127.0.0.1';
$db   = 'animal_rescue_danang';
$user = 'root';
$pass = ''; // Mặc định XAMPP
$charset = 'utf8mb4';

$dsn = "mysql:host=$host;dbname=$db;charset=$charset";
$options = [
  PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
  PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
  PDO::ATTR_EMULATE_PREPARES   => false,
];

try {
  $pdo = new PDO($dsn, $user, $pass, $options);
} catch (PDOException $e) {
  error_log('DB connection failed: ' . $e->getMessage());
  http_response_code(500);
  die('Không thể kết nối cơ sở dữ liệu. Vui lòng kiểm tra MySQL trên XAMPP.');
}

// Đồng bộ trạng thái user từ DB mỗi request (khóa tài khoản / cấp huy hiệu có hiệu lực ngay)
function current_user() {
  global $pdo;
  static $checked = false;
  static $cachedUser = null;
  if ($checked) return $cachedUser;
  $checked = true;

  if (empty($_SESSION['user']['id'])) return null;
  $stmt = $pdo->prepare('SELECT id, email, full_name, role, is_verified_badge, account_status FROM users WHERE id = ? LIMIT 1');
  $stmt->execute([(int)$_SESSION['user']['id']]);
  $row = $stmt->fetch();

  if (!$row || $row['account_status'] !== 'active') {
    unset($_SESSION['user']);
    return null;
  }

  $cachedUser = [
    'id'                => (int)$row['id'],
    'email'             => $row['email'],
    'full_name'         => $row['full_name'],
    'role'              => $row['role'],
    'is_verified_badge' => (int)$row['is_verified_badge'],
  ];
  $_SESSION['user'] = $cachedUser;
  return $cachedUser;
}

function is_admin() {
  $u = current_user();
  return $u !== null && $u['role'] === 'admin';
}

function is_verified_rescuer() {
  $u = current_user();
  if (!$u) return false;
  return $u['role'] === 'admin' || ($u['role'] === 'rescuer' && (int)$u['is_verified_badge'] === 1);
}

// Bảo vệ CSRF cho form Admin
function csrf_token() {
  if (empty($_SESSION['csrf_token'])) {
    $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
  }
  return $_SESSION['csrf_token'];
}

function verify_csrf($token) {
  return !empty($_SESSION['csrf_token']) && is_string($token) && hash_equals($_SESSION['csrf_token'], $token);
}

// Làm mờ tọa độ tất định ~220-350m bằng HMAC-SHA256 cho ca nhạy cảm
function blur_pin_coords(array &$pin, $viewer = null) {
  $isOwner = $viewer && isset($pin['author_id']) && (int)$pin['author_id'] === (int)$viewer['id'];
  if ((int)($pin['is_blurred'] ?? 0) === 1 && !is_verified_rescuer() && !$isOwner) {
    $secret = getenv('BLUR_SECRET') ?: 'vku-danang-rescue-blur-2026';
    $hash = hash_hmac('sha256', 'blur:' . ($pin['id'] ?? 0), $secret, true);
    $angle = (unpack('n', substr($hash, 0, 2))[1] / 65535) * 2 * M_PI;
    $radiusDeg = 0.002 + (unpack('n', substr($hash, 2, 2))[1] / 65535) * 0.0012;
    $pin['lat'] = round((float)$pin['lat'] + cos($angle) * $radiusDeg, 5);
    $pin['lng'] = round((float)$pin['lng'] + sin($angle) * $radiusDeg, 5);
    $pin['location_blurred'] = true;
  } else {
    $pin['location_blurred'] = false;
  }
}

// Kiểm tra MIME ảnh thật (finfo) + giới hạn 5MB + lưu file an toàn
function save_uploaded_image(array $file, string $prefix = 'img') {
  if (empty($file['name']) || $file['error'] === UPLOAD_ERR_NO_FILE) {
    return [true, null, null];
  }
  if ($file['error'] !== UPLOAD_ERR_OK) {
    return [false, null, 'Lỗi tải ảnh lên máy chủ.'];
  }
  if (($file['size'] ?? 0) > 5 * 1024 * 1024) {
    return [false, null, 'Ảnh vượt quá giới hạn 5MB.'];
  }

  $allowed = [
    'image/jpeg' => 'jpg',
    'image/png'  => 'png',
    'image/webp' => 'webp',
    'image/gif'  => 'gif',
  ];
  $finfo = new finfo(FILEINFO_MIME_TYPE);
  $mime = $finfo->file($file['tmp_name']);
  if (!isset($allowed[$mime])) {
    return [false, null, 'Chỉ chấp nhận ảnh thật định dạng JPG, PNG, WEBP hoặc GIF.'];
  }

  $uploadDir = __DIR__ . '/../uploads/';
  if (!is_dir($uploadDir)) mkdir($uploadDir, 0775, true);
  $fileName = $prefix . '_' . time() . '_' . bin2hex(random_bytes(4)) . '.' . $allowed[$mime];
  if (!move_uploaded_file($file['tmp_name'], $uploadDir . $fileName)) {
    return [false, null, 'Không thể lưu file ảnh.'];
  }
  return [true, 'uploads/' . $fileName, null];
}

// Xóa file ảnh cũ trong thư mục uploads/ (tránh rác ổ đĩa)
function delete_upload_file($imageUrl) {
  if (!$imageUrl || strpos($imageUrl, 'uploads/') !== 0) return;
  $path = __DIR__ . '/../uploads/' . basename($imageUrl);
  if (is_file($path)) @unlink($path);
}
