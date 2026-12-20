<?php
require_once __DIR__ . '/../config/db.php';
$error = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
  $fullName = trim($_POST['full_name'] ?? '');
  $email    = trim($_POST['email'] ?? '');
  $phone    = trim($_POST['phone'] ?? '');
  $password = $_POST['password'] ?? '';

  if ($fullName === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($password) < 6) {
    $error = 'Vui lòng nhập họ tên, email hợp lệ và mật khẩu tối thiểu 6 ký tự.';
  } else {
    $stmt = $pdo->prepare("SELECT id FROM users WHERE email = ?");
    $stmt->execute([$email]);
    if ($stmt->fetch()) {
      $error = 'Email này đã được đăng ký.';
    } else {
      $phoneExists = false;
      if ($phone !== '') {
        $pStmt = $pdo->prepare("SELECT id FROM users WHERE phone = ?");
        $pStmt->execute([$phone]);
        $phoneExists = (bool)$pStmt->fetch();
      }
      if ($phoneExists) {
        $error = 'Số điện thoại này đã được đăng ký.';
      } else {
        $hash = password_hash($password, PASSWORD_DEFAULT);
        $stmt = $pdo->prepare("INSERT INTO users (email, phone, password_hash, full_name, role) VALUES (?, ?, ?, ?, 'user')");
        $stmt->execute([$email, $phone ?: null, $hash, $fullName]);
        header('Location: login.php?registered=1');
        exit;
      }
    }
  }
}
?>
<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8"><title>Đăng ký — Bản Đồ Cứu Trợ Đà Nẵng</title>
  <link rel="stylesheet" href="../assets/css/style.css">
  <style>body{display:flex;align-items:center;justify-content:center;height:100vh}.auth-box{width:360px;background:#262e3d;padding:22px;border-radius:12px;border:1px solid #4c5973;display:flex;flex-direction:column;gap:10px}.auth-box input{padding:9px;border-radius:6px;border:1px solid #4c5973;background:#1e2430;color:#fff}.err{color:#ff7b72;font-size:13px}</style>
</head>
<body>
  <form class="auth-box" method="post">
    <h2>Đăng ký tài khoản</h2>
    <?php if ($error): ?><p class="err"><?= htmlspecialchars($error) ?></p><?php endif; ?>
    <input type="text" name="full_name" required placeholder="Họ và tên">
    <input type="email" name="email" required placeholder="Email">
    <input type="text" name="phone" placeholder="Số điện thoại (tùy chọn)">
    <input type="password" name="password" required placeholder="Mật khẩu (>= 6 ký tự)">
    <button class="btn-gold" type="submit">Đăng ký</button>
    <a class="btn-outline" href="login.php">Đã có tài khoản? Đăng nhập</a>
  </form>
</body>
</html>