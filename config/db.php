<?php
session_start();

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
  die('Lỗi kết nối CSDL: ' . $e->getMessage());
}

function current_user() {
  return $_SESSION['user'] ?? null;
}

function is_admin() {
  return isset($_SESSION['user']) && $_SESSION['user']['role'] === 'admin';
}

function is_verified_rescuer() {
  return isset($_SESSION['user']) && in_array($_SESSION['user']['role'], ['rescuer', 'admin'], true);
}