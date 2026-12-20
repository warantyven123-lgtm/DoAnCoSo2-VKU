<?php
require_once __DIR__ . '/../config/db.php';
$error = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
  $email    = trim($_POST['email'] ?? '');
  $password = $_POST['password'] ?? '';

  $stmt = $pdo->prepare("SELECT * FROM users WHERE email = ? LIMIT 1");
  $stmt->execute([$email]);
  $user = $stmt->fetch();

  if (!$user || !password_verify($password, $user['password_hash'])) {
    $error = 'Sai email hoặc mật khẩu.';
  } elseif ($user['account_status'] !== 'active') {
    $error = 'Tài khoản đang bị khóa hoặc tạm ngưng.';
  } else {
    session_regenerate_id(true);
    $_SESSION['user'] = [
      'id'                => (int)$user['id'],
      'email'             => $user['email'],
      'full_name'         => $user['full_name'],
      'role'              => $user['role'],
      'is_verified_badge' => (int)$user['is_verified_badge'],
    ];
    header('Location: ../index.php');
    exit;
  }
}
?>
<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8"><title>Đăng nhập — Bản Đồ Cứu Trợ Đà Nẵng</title>
  <link rel="stylesheet" href="../assets/css/style.css">
  <style>body{display:flex;align-items:center;justify-content:center;height:100vh}.auth-box{width:360px;background:#262e3d;padding:22px;border-radius:12px;border:1px solid #4c5973;display:flex;flex-direction:column;gap:10px}.auth-box input{padding:9px;border-radius:6px;border:1px solid #4c5973;background:#1e2430;color:#fff}.err{color:#ff7b72;font-size:13px}.ok{color:#5eead4;font-size:13px}</style>
</head>
<body>
  <form class="auth-box" method="post">
    <h2>Đăng nhập</h2>
    <?php if (isset($_GET['registered'])): ?><p class="ok">Đăng ký thành công, hãy đăng nhập.</p><?php endif; ?>
    <?php if ($error): ?><p class="err"><?= htmlspecialchars($error) ?></p><?php endif; ?>
    <input type="email" name="email" required placeholder="Email">
    <input type="password" name="password" required placeholder="Mật khẩu">
    <button class="btn-gold" type="submit">Đăng nhập</button>
    <a class="btn-outline" href="register.php">Tạo tài khoản mới</a>
  </form>
</body>
</html>