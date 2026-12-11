# PawMap Đà Nẵng — Animal Rescue Map Platform

Đồ án Cơ sở 2 (VKU) — Hệ thống bản đồ tương tác hỗ trợ cứu trợ và bảo vệ động vật thời gian thực.

## Công nghệ sử dụng
- **Frontend (`/client`):** React 19 (Vite) + Tailwind CSS v4 + Leaflet (`leaflet.markercluster`) + Chart.js + Lucide Icons
- **Backend (`/server`):** Node.js + Express + Prisma ORM + SQLite + JWT + Zod + Multer & Sharp (nén ảnh tự động)

## Cách chạy trên máy cục bộ

### 1. Khởi chạy Backend (Port 5000)
```bash
cd server
npm install
npm run db:push
npm run db:seed
npm run dev
```

### 2. Khởi chạy Frontend (Port 5173)
```bash
cd client
npm install
npm run dev
```

Mở trình duyệt tại: `http://localhost:5173`

## Tài khoản Demo (Mật khẩu chung: `123456`)
- **Admin:** `admin@vku.udn.vn`
- **Tình nguyện viên (đã xác minh):** `tnv@vku.udn.vn` hoặc `thuy@vku.udn.vn`
- **Thành viên:** `user@vku.udn.vn`
