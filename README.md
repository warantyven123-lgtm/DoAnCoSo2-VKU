# Bản Đồ Cứu Trợ Động Vật Đà Nẵng (PHP + MySQL / XAMPP)

Đồ án Cơ sở 2 — Trường ĐH CNTT & TT Việt - Hàn (VKU).

## Công nghệ sử dụng
- **Backend:** PHP (PDO, `$_SESSION`, `password_hash`, `finfo`, CSRF token)
- **Cơ sở dữ liệu:** MySQL (`animal_rescue_danang`, 6 bảng trong `database.sql`)
- **Frontend:** HTML5, CSS3, JavaScript thuần + Leaflet.js + Leaflet.markercluster + OpenStreetMap

## Hướng dẫn chạy trên XAMPP
1. Mở **XAMPP Control Panel** → bật **Apache** và **MySQL**.
2. Truy cập `http://localhost/phpmyadmin` → **Import** file `database.sql` để tạo CSDL `animal_rescue_danang` kèm dữ liệu mẫu.
3. Đặt thư mục dự án vào `htdocs/DoAnCoSo2-VKU` (hoặc cấu hình VirtualHost trỏ về thư mục dự án).
4. Mở trình duyệt:
   - Trang bản đồ: `http://localhost/DoAnCoSo2-VKU/index.php`
   - Trang Quản trị Admin: `http://localhost/DoAnCoSo2-VKU/admin/index.php`

## Tài khoản mẫu (Mật khẩu chung: `123456`)
- **Admin:** `admin@vku.udn.vn`
- **Rescuer (đã xác minh):** `rescuer@vku.udn.vn`
- **Thành viên:** `user@vku.udn.vn`
