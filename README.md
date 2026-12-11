# PawMap Đà Nẵng — Bản đồ Cứu trợ Động vật Thời gian thực

Đồ án Cơ sở 2 (VKU) — Phiên bản tối giản, dễ đọc, dễ bảo trì cho sinh viên năm 2.

## Công nghệ sử dụng (chỉ 5 thư viện)
- **Frontend (`/public`):** HTML5 + CSS3 + JavaScript thuần + Leaflet & MarkerCluster (CDN) + Chart.js (CDN)
- **Backend:** Node.js (v24) + Express + SQLite thuần (`node:sqlite`, viết trực tiếp câu lệnh SQL)
- **Bảo mật & Upload:** `jsonwebtoken` (JWT), `bcryptjs`, `multer`

## Cách chạy (chỉ 1 lệnh duy nhất!)
```bash
npm install
npm start
```
Mở trình duyệt tại: **http://localhost:5000**

Chạy bộ test tự động:
```bash
npm test
```

## Tài khoản Demo (Mật khẩu chung: `123456`)
- **Admin:** `admin@vku.udn.vn`
- **Tình nguyện viên (đã xác minh):** `tnv@vku.udn.vn` hoặc `thuy@vku.udn.vn`
- **Thành viên:** `user@vku.udn.vn`
