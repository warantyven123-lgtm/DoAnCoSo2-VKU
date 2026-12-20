CREATE DATABASE IF NOT EXISTS animal_rescue_danang
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE animal_rescue_danang;

-- 1. Tài khoản dùng chung cho Người dùng, Tình nguyện viên/Trạm & Admin
CREATE TABLE users (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(255) NOT NULL UNIQUE,
  phone VARCHAR(20) UNIQUE NULL,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(120) NOT NULL,
  role ENUM('user', 'rescuer', 'admin') NOT NULL DEFAULT 'user',
  is_verified_badge TINYINT(1) NOT NULL DEFAULT 0,
  account_status ENUM('active', 'suspended', 'banned') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Các khu vực chuyển nhanh trên bản đồ Đà Nẵng
CREATE TABLE regions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(40) NOT NULL UNIQUE,
  name VARCHAR(100) NOT NULL,
  center_lat DOUBLE NOT NULL,
  center_lng DOUBLE NOT NULL,
  default_zoom INT NOT NULL DEFAULT 13
);

-- 3. Ghim cố định (bệnh viện thú y, trạm cứu hộ), ca cứu trợ công khai & ping cá nhân
CREATE TABLE rescue_pins (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  author_id BIGINT NULL,
  region_id INT NOT NULL,
  pin_kind ENUM('fixed_clinic', 'fixed_shelter', 'rescue_case', 'personal_pin') NOT NULL,
  title VARCHAR(160) NOT NULL,
  description TEXT NULL,
  animal_type ENUM('dog', 'cat', 'other', 'all') DEFAULT 'all',
  urgency ENUM('normal', 'urgent', 'critical') DEFAULT 'normal',
  lifecycle_status ENUM('waiting', 'accepted', 'treating', 'rescued') DEFAULT 'waiting',
  moderation_status ENUM('pending', 'published', 'hidden', 'spam') DEFAULT 'published',
  lat DOUBLE NOT NULL,
  lng DOUBLE NOT NULL,
  is_blurred TINYINT(1) NOT NULL DEFAULT 0,
  image_url VARCHAR(255) NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE SET NULL,
  FOREIGN KEY (region_id) REFERENCES regions(id)
);

-- 4. Bình luận & ảnh cập nhật hiện trường
CREATE TABLE comments (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  pin_id BIGINT NOT NULL,
  user_id BIGINT NOT NULL,
  content TEXT NOT NULL,
  image_url VARCHAR(255) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (pin_id) REFERENCES rescue_pins(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 5. Nhật ký kiểm duyệt của Admin
CREATE TABLE moderation_logs (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  admin_id BIGINT NOT NULL,
  target_type ENUM('pin', 'user', 'comment') NOT NULL,
  target_id BIGINT NOT NULL,
  action VARCHAR(50) NOT NULL,
  reason VARCHAR(255) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (admin_id) REFERENCES users(id)
);

-- 6. Báo cáo tin rác / sai tọa độ từ người dùng
CREATE TABLE content_reports (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  reporter_id BIGINT NOT NULL,
  pin_id BIGINT NOT NULL,
  reason VARCHAR(255) NOT NULL,
  status ENUM('open', 'resolved', 'dismissed') DEFAULT 'open',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (reporter_id) REFERENCES users(id),
  FOREIGN KEY (pin_id) REFERENCES rescue_pins(id) ON DELETE CASCADE
);

-- Dữ liệu mẫu tài khoản (Mật khẩu chung: 123456)
INSERT INTO users (email, phone, password_hash, full_name, role, is_verified_badge, account_status) VALUES
('admin@vku.udn.vn', '0905000001', '$2y$10$pXoQG7ZdUR61k3Ms8OHBmOCd2Tgt3iYW86PXd1JMZzbHntv.s.0Ta', 'Quản trị viên Hệ thống', 'admin', 1, 'active'),
('rescuer@vku.udn.vn', '0905111222', '$2y$10$pXoQG7ZdUR61k3Ms8OHBmOCd2Tgt3iYW86PXd1JMZzbHntv.s.0Ta', 'Trạm Cứu Hộ Đà Nẵng', 'rescuer', 1, 'active'),
('user@vku.udn.vn', '0947158505', '$2y$10$pXoQG7ZdUR61k3Ms8OHBmOCd2Tgt3iYW86PXd1JMZzbHntv.s.0Ta', 'Thành viên Mẫu', 'user', 0, 'active');

-- Dữ liệu mẫu khu vực Đà Nẵng & lân cận
INSERT INTO regions (code, name, center_lat, center_lng, default_zoom) VALUES
('danang', 'Toàn Đà Nẵng', 16.0544, 108.2022, 12),
('hai-chau', 'Hải Châu', 16.0471, 108.2197, 14),
('thanh-khe', 'Thanh Khê', 16.0663, 108.1872, 14),
('son-tra', 'Sơn Trà', 16.0867, 108.2398, 14),
('ngu-hanh-son', 'Ngũ Hành Sơn', 16.0173, 108.2507, 14),
('lien-chieu', 'Liên Chiểu', 16.0772, 108.1510, 14),
('cam-le', 'Cẩm Lệ', 16.0138, 108.1984, 14),
('dien-ban-dong', 'Điện Bàn Đông', 15.9325, 108.2738, 13);

-- Dữ liệu mẫu ghim cố định (chỉ liên quan đến cứu trợ động vật)
INSERT INTO rescue_pins (region_id, pin_kind, title, description, animal_type, urgency, lat, lng, image_url) VALUES
(2, 'fixed_clinic', 'Phòng khám Thú y Hải Châu (Mẫu)', 'Tiếp nhận cấp cứu chó mèo 24/7, có dịch vụ tiêm phòng và phẫu thuật.', 'all', 'normal', 16.0595, 108.2175, NULL),
(4, 'fixed_clinic', 'Bệnh viện Thú y Sơn Trà (Mẫu)', 'Hỗ trợ sơ cứu thú cưng bị tai nạn khu vực ven biển.', 'all', 'normal', 16.0742, 108.2345, NULL),
(5, 'fixed_shelter', 'Trạm Cứu Hộ Chó Mèo Đà Nẵng (Mẫu)', 'Tiếp nhận động vật vô gia cư và kết nối nhận nuôi.', 'all', 'normal', 16.0085, 108.2540, NULL),
(2, 'rescue_case', 'Mèo con bị thương gần cầu Rồng', 'Phát hiện mèo con đi khập khiễng ở lề đường phía Tây.', 'cat', 'urgent', 16.0611, 108.2219, NULL),
(6, 'rescue_case', 'Chó lạc có vòng cổ đỏ', 'Đang trú mưa gần khu vực Liên Chiểu, trông khá hoảng sợ.', 'dog', 'normal', 16.0750, 108.1540, NULL);