# Tài Liệu Ôn Vấn Đáp Bảo Vệ Đồ Án Cơ Sở 2 (Đọc 15 Phút Là Nắm Chắc)

## 1. Hiểu nhanh toàn bộ dự án trong 8 file code

| File | Làm nhiệm vụ gì? (Trả lời thầy 1 câu) |
| :--- | :--- |
| **`db.js`** | Kết nối file `pawmap.db` (SQLite), chạy câu lệnh `CREATE TABLE` tạo 6 bảng và chèn sẵn 8 ca cứu trợ mẫu tại Đà Nẵng. |
| **`helpers.js`** | Chứa các hàm dùng chung: tạo/kiểm tra **JWT**, phân quyền **RBAC**, tính khoảng cách **Haversine**, làm mờ tọa độ **Geo-Blurring (HMAC-SHA256)** và cấu hình **Multer** lưu ảnh. |
| **`server.js`** | Máy chủ **Express**: vừa phục vụ giao diện trong `public/`, vừa cung cấp các RESTful API (`/api/auth`, `/api/posts`, `/api/admin`). |
| **`public/index.html`** | Khung HTML trang bản đồ chính, nhúng thư viện Leaflet & MarkerCluster qua CDN. |
| **`public/style.css`** | Toàn bộ giao diện Responsive (Desktop + Mobile) và hiệu ứng pin khẩn cấp nhấp nháy. |
| **`public/map.js`** | Gọi API bằng `fetch()`, vẽ bản đồ Leaflet, xử lý lọc, chấm tọa độ, mở chi tiết ca, bình luận và đăng nhập. |
| **`public/admin.html` & `admin.js`** | Trang quản trị Admin: vẽ 3 biểu đồ **Chart.js**, kiểm duyệt ẩn/xóa ca & bình luận, cấp huy hiệu TNV và khóa tài khoản. |
| **`test.js`** | Chạy `npm test` kiểm thử tự động 8 kịch bản API quan trọng. |

---

## 2. 10 câu hỏi thầy hay hỏi nhất & Cách trả lời gọn, trúng ý

1. **Hỏi: Em dùng kiến trúc và cơ sở dữ liệu gì?**
   - *Đáp:* Dạ em dùng kiến trúc **Client – Server (RESTful API)**: Frontend là HTML/CSS/JS thuần gọi API bằng `fetch()`, Backend là **Node.js + Express**, CSDL là **SQLite** viết câu lệnh **SQL thuần** (`SELECT`, `INSERT`, `UPDATE`, `DELETE`) qua module `node:sqlite` có sẵn của Node.js.
2. **Hỏi: Cơ sở dữ liệu có mấy bảng? Quan hệ ra sao?**
   - *Đáp:* Có **6 bảng** trong `db.js`: `users`, `categories`, `rescue_posts`, `images`, `comments`, `rescue_status_logs`. Bảng trung tâm là `rescue_posts` liên kết khóa ngoại với `users`, `categories` và có `ON DELETE CASCADE` sang `images`, `comments`, `rescue_status_logs`.
3. **Hỏi: Phân quyền (RBAC) hoạt động thế nào?**
   - *Đáp:* Hệ thống có **4 vai trò**: Khách vãng lai (chỉ xem), Thành viên `user` (tạo bài & bình luận), Tình nguyện viên xác minh `volunteer` có `is_verified = 1` (xem được vị trí ca nhạy cảm & cập nhật vòng đời 4 bước), và `admin` (kiểm duyệt, cấp huy hiệu, xem biểu đồ thống kê). Kiểm tra bằng JWT middleware trong `helpers.js`.
4. **Hỏi: Tại sao không dùng mật khẩu gốc mà phải mã hóa?**
   - *Đáp:* Em dùng `bcryptjs` băm mật khẩu (salt rounds = 10) trước khi lưu vào cột `password_hash`, để nếu lộ file `pawmap.db` cũng không ai đọc được mật khẩu thật.
5. **Hỏi: Geo-Blurring (làm mờ tọa độ) hoạt động như thế nào?**
   - *Đáp:* Khi bài đăng bật `is_sensitive = 1` và người xem không phải Admin, TNV xác minh hay chủ bài, hàm `formatPostForViewer()` trong `helpers.js` dùng **HMAC-SHA256** với khóa bí mật trên server để dịch chuyển tọa độ lệch khoảng **220–350m** (giữ nguyên vị trí cố định khi F5 nhưng không thể giải ngược), đồng thời ẩn số điện thoại và địa chỉ chi tiết.
6. **Hỏi: Lọc ca cứu trợ trong bán kính 2 / 5 / 10 km tính bằng công thức nào?**
   - *Đáp:* Em dùng công thức **Haversine** (`haversineKm` trong `helpers.js`) tính khoảng cách đường chim bay (km) trên mặt cầu Trái Đất (R = 6,371 km) giữa tọa độ người dùng và từng ca cứu trợ, rồi lọc các ca có `distance_km <= radiusKm`.
7. **Hỏi: Nếu bản đồ có hàng trăm điểm gần nhau thì xử lý sao cho khỏi đè nhau và khỏi lag?**
   - *Đáp:* Em tích hợp plugin **Leaflet.markercluster** trong `public/map.js` để tự động gom các điểm gần nhau thành 1 cụm số khi thu nhỏ bản đồ, zoom vào sẽ tự tách ra.
8. **Hỏi: Vòng đời ca cứu trợ có mấy bước? Làm sao biết ai đã đổi trạng thái?**
   - *Đáp:* Có **4 bước**: `pending` (Đang chờ cứu trợ) → `accepted` (Đã tiếp nhận) → `treating` (Đang điều trị) → `rescued` (Hoàn thành). Mỗi lần đổi trạng thái, API `PATCH /api/posts/:id/status` tự động `INSERT` thêm 1 dòng lịch sử vào bảng `rescue_status_logs`.
9. **Hỏi: Nếu người dùng nhập mã HTML/JS độc hại vào tiêu đề bài viết (XSS) thì web có bị dính không?**
   - *Đáp:* Dạ không, vì ở Frontend em đã viết hàm `esc()` để chuyển các ký tự `<, >, &, "` thành ký tự an toàn, và tooltip bản đồ dùng `textContent` thay vì `innerHTML`.
10. **Hỏi: Tại sao khi chạy trên điện thoại ngoài thực tế cần HTTPS?**
    - *Đáp:* Vì trình duyệt trên điện thoại chỉ cho phép chạy **HTML5 Geolocation API** (`navigator.geolocation`) khi trang web chạy trên `localhost` hoặc có chứng chỉ **HTTPS**.
