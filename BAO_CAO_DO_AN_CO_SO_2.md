# BÁO CÁO ĐỒ ÁN CƠ SỞ 2

<div align="center">

**TRƯỜNG ĐẠI HỌC CÔNG NGHỆ THÔNG TIN & TRUYỀN THÔNG VIỆT - HÀN**  
**KHOA KHOA HỌC MÁY TÍNH**

---

## ĐỒ ÁN CƠ SỞ 2

# XÂY DỰNG HỆ THỐNG BẢN ĐỒ TƯƠNG TÁC HỖ TRỢ CỨU TRỢ VÀ BẢO VỆ ĐỘNG VẬT THỜI GIAN THỰC
*(Animal Rescue Map Platform)*

**Sinh viên thực hiện:**
- **Lê Bảo Khanh** — MSSV: `25IT075` (Lớp `25IT1`)
- **Nguyễn Văn Tuấn Tài** — MSSV: `25IT173` (Lớp `25IT1`)

**Giảng viên hướng dẫn:** **TS. Nguyễn Văn Lợi** *(Dr. Nguyen Van Loi)*

*Đà Nẵng, tháng 12 năm 2026*

</div>

---

## LỜI CẢM ƠN

Chúng em xin gửi lời cảm ơn chân thành đến Ban Giám hiệu, Khoa Khoa học Máy tính, Trường Đại học Công nghệ Thông tin và Truyền thông Việt - Hàn đã tạo mọi điều kiện thuận lợi về môi trường học tập và nghiên cứu để chúng em hoàn thành Đồ án cơ sở 2 này.

Đặc biệt, chúng em xin bày tỏ lòng biết ơn sâu sắc đến **TS. Nguyễn Văn Lợi** — người thầy đã tận tình hướng dẫn, định hướng đề tài, góp ý chuyên môn và theo sát chúng em trong suốt quá trình khảo sát, phân tích, thiết kế và xây dựng hệ thống.

Chúng em đã nỗ lực vận dụng tối đa những kiến thức đã học để hoàn thiện hệ thống bản đồ tương tác hỗ trợ cứu trợ động vật. Tuy nhiên, do kiến thức và kinh nghiệm thực tiễn còn hạn chế, báo cáo khó tránh khỏi những thiếu sót nhất định. Chúng em rất mong nhận được sự đóng góp ý kiến của quý thầy cô để đồ án được hoàn thiện hơn nữa.

Chúng em xin trân trọng cảm ơn!

---

## MỞ ĐẦU

### 1. Giới thiệu
Trong những năm gần đây, sự phát triển mạnh mẽ của công nghệ thông tin, đặc biệt là các ứng dụng web kết hợp Hệ thống Thông tin Địa lý (GIS), đã mở ra nhiều hướng tiếp cận hiệu quả cho các bài toán cộng đồng và xã hội. Tại Việt Nam nói chung và thành phố Đà Nẵng nói riêng, tình trạng động vật nuôi (chó, mèo và các vật nuôi khác) bị bỏ rơi, đi lạc, gặp tai nạn giao thông hoặc bị bạo hành vẫn diễn ra thường xuyên.

Hiện nay, phần lớn các hoạt động kêu gọi và phối hợp cứu trợ động vật chủ yếu diễn ra rải rác trên các hội nhóm mạng xã hội như Facebook hoặc Zalo. Cách tiếp cận truyền thống này bộc lộ nhiều hạn chế nghiêm trọng: địa chỉ thường mô tả mơ hồ khó xác định vị trí chính xác trên bản đồ; bài đăng dễ bị trôi nhanh theo thuật toán hiển thị; thông tin tình trạng ca bệnh thiếu cập nhật liên tục dẫn đến việc chồng chéo nhân lực cứu hộ hoặc bỏ sót các ca nguy cấp trong "giờ vàng".

Xuất phát từ thực tế đó, nhóm thực hiện đề tài **"Xây dựng hệ thống bản đồ tương tác hỗ trợ cứu trợ và bảo vệ động vật thời gian thực (Animal Rescue Map Platform)"** nhằm cung cấp một nền tảng web trực quan trên bản đồ số khu vực Đà Nẵng, giúp kết nối nhanh chóng giữa người phát hiện, cộng đồng tình nguyện viên và các trạm cứu hộ/phòng khám thú y.

### 2. Mục tiêu của đề tài
- **Mục tiêu kỹ thuật & sản phẩm:**
  - Tích hợp bản đồ số tương tác khu vực Đà Nẵng (Leaflet.js + OpenStreetMap + Leaflet.markercluster), phân loại theo mức độ khẩn cấp và trạng thái ca.
  - Hỗ trợ đóng góp dữ liệu nhanh (Crowdsourcing): lấy GPS tự động qua HTML5 Geolocation API hoặc ghim thủ công trên bản đồ kèm tải ảnh hiện trường, bình luận phối hợp và chỉ đường Google Maps.
  - Giao diện Responsive Mobile-first / PWA (React 19 + Tailwind CSS v4) tối ưu thao tác tạo điểm ping trong 30–60 giây.
  - Cổng quản trị (Admin Dashboard) bảo vệ bằng JWT + RBAC: thống kê biểu đồ trực quan (Chart.js), kiểm duyệt ẩn/xóa tin rác và bình luận, xác minh cấp huy hiệu tình nguyện viên uy tín, khóa tài khoản vi phạm và làm mờ tọa độ (Geo-Blurring) cho các ca nhạy cảm.
- **Mục tiêu xã hội & ứng dụng:**
  - Rút ngắn thời gian tiếp cận hiện trường ("Giờ vàng cứu trợ").
  - Minh bạch hóa vòng đời 4 bước của ca cứu trợ: `Đang chờ cứu trợ` → `Đã có người tiếp nhận` → `Đang điều trị` → `Đã tìm được chủ / về trạm`.

### 3. Nội dung và kế hoạch thực hiện
Đề tài thực hiện qua 5 giai đoạn trong 10 tuần (từ 12/10/2026 đến 20/12/2026):

| Thời gian | Nội dung thực hiện chính |
| :--- | :--- |
| Tuần 1 (12/10 – 18/10/2026) | Khảo sát thực trạng cứu trợ động vật qua mạng xã hội; xác định bài toán và đặc tả yêu cầu hệ thống (SRS). |
| Tuần 2 (19/10 – 25/10/2026) | Nghiên cứu công nghệ bản đồ số (Leaflet/OSM), RESTful API với Node.js/Express, ORM Sequelize và SQLite. |
| Tuần 3 (26/10 – 01/11/2026) | Phân tích thiết kế UML (Use Case, Class, Activity, Sequence) và thiết kế cơ sở dữ liệu quan hệ (ERD). |
| Tuần 4 (02/11 – 08/11/2026) | Thiết kế giao diện UI/UX chuẩn Responsive Mobile-first; khởi tạo project Backend, CSDL và dữ liệu mẫu (Seed). |
| Tuần 5 (09/11 – 15/11/2026) | Lập trình Backend: Auth/JWT, phân quyền, CRUD điểm cứu trợ (`Pins`), upload ảnh với Multer và Geo-Blurring. |
| Tuần 6 (16/11 – 22/11/2026) | Lập trình Frontend bản đồ tương tác: hiển thị Marker theo màu trạng thái/khẩn cấp, HTML5 GPS và bộ lọc. |
| Tuần 7 (23/11 – 29/11/2026) | Hoàn thiện Offcanvas chi tiết, bình luận, chỉ đường Google Maps và cổng Quản trị (Admin Dashboard). |
| Tuần 8 (30/11 – 06/12/2026) | Áp dụng `Leaflet.markercluster` tối ưu hiệu năng; kiểm thử chức năng, kiểm thử giao diện đa thiết bị và sửa lỗi. |
| Tuần 9 (07/12 – 13/12/2026) | Đóng gói, kiểm tra vận hành thực tế và cấu hình môi trường chạy ổn định. |
| Tuần 10 (14/12 – 20/12/2026) | Hoàn thiện báo cáo tổng kết đồ án, slide thuyết trình và chuẩn bị bảo vệ trước hội đồng. |

### 4. Bố cục báo cáo
Báo cáo gồm 3 chương chính: **Chương 1. Tổng quan về đề tài nghiên cứu**, **Chương 2. Phân tích và thiết kế hệ thống**, **Chương 3. Xây dựng giao diện và triển khai chức năng**, cùng phần **Kết luận**, **Tài liệu tham khảo** và **Phụ lục**.

---

## Chương 1. TỔNG QUAN VỀ ĐỀ TÀI NGHIÊN CỨU

### 1. Khảo sát hiện trạng và giải pháp đề xuất
| Tiêu chí | Mạng xã hội (Facebook / Zalo) | Hệ thống Animal Rescue Map |
| :--- | :--- | :--- |
| Định vị vị trí | Mô tả bằng chữ, dễ sai lệch địa chỉ hoặc hẻm nhỏ. | Tọa độ GPS tự động hoặc chọn trực tiếp trên bản đồ; tích hợp chỉ đường Google Maps. |
| Khả năng tìm kiếm / lọc | Tin bị trôi nhanh theo thuật toán hiển thị. | Hiển thị trực quan tất cả ca trên bản đồ; lọc tức thời theo trạng thái xử lý. |
| Cập nhật tiến độ | Phải đọc hàng chục bình luận để biết tình trạng. | Vòng đời 4 bước rõ ràng (`pending` → `accepted` → `treating` → `rescued`) kèm nhật ký chuyển đổi (`RescueStatusLog`). |
| Bảo mật ca nhạy cảm | Công khai địa chỉ dễ bị kẻ xấu trộm/hại động vật. | Cơ chế làm mờ tọa độ (Geo-Blurring ~260m) ẩn địa chỉ & SĐT với người lạ; chỉ TNV xác minh & Admin thấy tọa độ thật. |
| Quản lý & kiểm duyệt | Khó thống kê số liệu, dễ bị spam tin giả. | Admin Dashboard có biểu đồ Chart.js, ẩn/xóa tin rác & bình luận vi phạm, cấp huy hiệu TNV uy tín. |

### 2. Giới thiệu về công cụ và thư viện
- **Node.js (v24) & Express.js (`v4.21`)**: Xây dựng máy chủ RESTful API theo mô hình MVC (`Routes → Middleware → Controllers → Prisma`), xử lý CORS, validate dữ liệu đầu vào bằng **Zod**, phục vụ file tĩnh `/uploads` và đóng gói production phục vụ đồng thời Frontend.
- **Prisma ORM (`v6.19`) & SQLite**: Định nghĩa 6 bảng quan hệ chặt chẽ trong duy nhất tệp `server/prisma/schema.prisma`, dễ dàng chuyển đổi sang PostgreSQL khi mở rộng mà không cần sửa logic truy vấn.
- **React (`v19`), Vite (`v6`) & Tailwind CSS (`v4`)**: Xây dựng giao diện SPA hiện đại, phản hồi mượt mà theo chuẩn Mobile-first / PWA, kết hợp biểu tượng `lucide-react` và biểu đồ `Chart.js` (`react-chartjs-2`).
- **Leaflet.js (`v1.9.4`), Leaflet.markercluster (`v1.5.3`) & OpenStreetMap**: Hiển thị bản đồ số Đà Nẵng miễn phí, nhẹ và tự động gom cụm điểm (`maxClusterRadius: 48`).
- **Bảo mật & xử lý tệp**: `jsonwebtoken` (JWT 7 ngày), `bcryptjs` (hash mật khẩu), `multer` + **`sharp`** (tự động xoay, thu nhỏ chiều ngang tối đa 1280px và nén ảnh hiện trường sang định dạng `.webp`).

### 3. Giới thiệu ngôn ngữ và mô hình kiến trúc
- **JavaScript (ES Modules — `import/export`)**: Sử dụng đồng nhất ở cả Backend và Frontend.
- **HTML5, CSS3 & HTML5 Geolocation API**: Hỗ trợ PWA (`manifest.json`), định vị GPS tự động và thiết kế Responsive trên mọi kích thước màn hình.
- **Mô hình kiến trúc**: Client – Server 3 tầng (SPA + RESTful API + SQLite), kết hợp MVC bên trong Backend và phân quyền RBAC + JWT.

---

## Chương 2. PHÂN TÍCH VÀ THIẾT KẾ HỆ THỐNG

### 1. Đặc tả yêu cầu hệ thống (SRS)
- **Khách vãng lai (Guest)**: Xem bản đồ toàn cảnh, lọc theo trạng thái/khẩn cấp/loài vật/bán kính km (Haversine), xem chi tiết ca và chỉ đường Google Maps (tọa độ ca nhạy cảm được làm mờ).
- **Người dùng đã xác thực (`user`)**: Tạo điểm báo cáo nhanh kèm ảnh hiện trường và tùy chọn Geo-Blurring, tham gia bình luận phối hợp kèm ảnh, quản lý ca do mình đăng.
- **Tình nguyện viên / Trạm cứu hộ (`volunteer`)**: Được Admin xét cấp huy hiệu *Đã xác minh* (`isVerified`), xem được tọa độ & SĐT chính xác của ca nhạy cảm, tiếp nhận và cập nhật vòng đời 4 trạng thái ca cứu trợ.
- **Quản trị viên (`admin`)**: Truy cập Admin Dashboard xem biểu đồ thống kê (theo trạng thái, quận/huyện, xu hướng 7 ngày), kiểm duyệt ẩn/hiện/xóa ca cứu trợ và bình luận, cấp huy hiệu TNV và khóa/mở khóa tài khoản.

### 2. Biểu đồ ca sử dụng & Biểu đồ lớp
- **Use Case tổng quát**: Gồm 4 tác nhân (`Khách vãng lai`, `Người dùng đã xác thực`, `Tình nguyện viên / Trạm cứu hộ`, `Quản trị viên`) với đầy đủ các luồng nghiệp vụ cứu trợ và kiểm duyệt.
- **Biểu đồ lớp**: Mô tả 6 lớp thực thể `User`, `Category`, `RescuePost`, `Image`, `Comment`, `RescueStatusLog`.

### 3. Thiết kế cơ sở dữ liệu (6 bảng — `server/prisma/schema.prisma`)
1. **Bảng `User`**: `id` (PK), `name`, `email` (UNIQUE), `passwordHash`, `phone`, `role` (`user` | `volunteer` | `admin`), `isVerified`, `isLocked`, `createdAt`.
2. **Bảng `Category`**: `id` (PK), `name` (Chó, Mèo, Động vật khác), `slug` (UNIQUE: `dog`, `cat`, `other`), `icon`.
3. **Bảng `RescuePost`**: `id` (PK), `title`, `description`, `urgency` (`urgent` | `normal`), `status` (`pending` | `accepted` | `treating` | `rescued`), `latitude`, `longitude`, `address`, `district`, `contactPhone`, `isSensitive`, `isHidden`, `categoryId` (FK), `reporterId` (FK), `assignedVolunteerId` (FK), `createdAt`, `updatedAt`.
4. **Bảng `Image`**: `id` (PK), `url`, `postId` (FK → `RescuePost` CASCADE), `commentId` (FK → `Comment` CASCADE), `createdAt`.
5. **Bảng `Comment`**: `id` (PK), `content`, `isHidden`, `postId` (FK → `RescuePost` CASCADE), `userId` (FK → `User`), `createdAt`.
6. **Bảng `RescueStatusLog`**: `id` (PK), `oldStatus`, `newStatus`, `note`, `postId` (FK → `RescuePost` CASCADE), `changedById` (FK → `User`), `createdAt`.

### 4. Thiết kế RESTful API, Haversine & Cơ chế Geo-Blurring
- **Auth (`/api/auth`)**: `POST /register`, `POST /login`, `GET /me`.
- **Categories & Posts (`/api`)**: `GET /categories`, `GET /posts` (lọc `status`, `urgency`, `categoryId`, `district`, `search`, `lat`, `lng`, `radiusKm`), `GET /posts/:id`, `POST /posts` (Multer + Sharp), `PATCH /posts/:id/status`, `DELETE /posts/:id`, `POST /posts/:id/comments`.
- **Admin (`/api/admin`, yêu cầu `requireAuth` + `requireRole('admin')`)**: `GET /stats`, `GET /posts`, `PATCH /posts/:id/moderate`, `GET /users`, `PATCH /users/:id`, `GET /comments`, `PATCH /comments/:id/toggle`.
- **Cơ chế Geo-Blurring & Haversine (`server/src/utils/geo.js`)**:
  - Hàm `haversineKm(lat1, lon1, lat2, lon2)` tính chính xác khoảng cách theo km để lọc các ca trong bán kính 2 / 5 / 10 km quanh vị trí người dùng.
  - Khi `isSensitive = true` và người xem không phải Admin, Tình nguyện viên đã xác minh hoặc chính người đăng, hàm `blurCoordinates(lat, lng, postId)` dịch chuyển tọa độ nhất quán ~260m, thay địa chỉ bằng tên quận và ẩn số điện thoại liên hệ.

---

## Chương 3. XÂY DỰNG GIAO DIỆN, KIỂM THỬ VÀ TRIỂN KHAI

### 1. Giao diện chính của hệ thống
- **Trang Bản đồ tương tác (`MapPage.jsx`, `RescueMap.jsx`)**: Bản đồ toàn màn hình trung tâm Đà Nẵng (`[16.0544, 108.2022]`) tích hợp gom cụm `Leaflet.markercluster`, pin khẩn cấp nhấp nháy đỏ, thanh tìm kiếm & bộ lọc trạng thái/khẩn cấp/loài vật/bán kính, định vị GPS và thanh chuyển đổi nhanh `Bản đồ / Danh sách` trên di động.
- **Modal Báo cáo nhanh 30–60 giây (`CreatePinModal.jsx`)**: Hỗ trợ lấy GPS tự động 1 chạm hoặc chấm tọa độ trực tiếp trên bản đồ, tải tối đa 4 ảnh (tự nén `.webp`), bật công tắc làm mờ tọa độ (Geo-Blurring).
- **Drawer Chi tiết ca cứu trợ (`PinDetailDrawer.jsx`)**: Hiển thị thanh tiến độ vòng đời 4 bước, nhật ký lịch sử trạng thái, nút chỉ đường **Google Maps Navigation**, nút gọi điện trực tiếp và luồng bình luận phối hợp có đính kèm ảnh.
- **Modal Xác thực (`AuthModal.jsx`)**: Đăng nhập / Đăng ký kèm nút đăng nhập nhanh tài khoản Demo (Admin, Tình nguyện viên xác minh, Thành viên) hỗ trợ kiểm thử nhanh.
- **Cổng Quản trị (`AdminDashboard.jsx`)**: Gồm 3 tab — **Thống kê** (4 thẻ KPI + 3 biểu đồ Chart.js: Doughnut theo trạng thái, Bar theo quận Đà Nẵng, Line xu hướng 7 ngày), **Kiểm duyệt** (ẩn/hiện/xóa ca cứu trợ, bật/tắt làm mờ tọa độ, ẩn bình luận vi phạm) và **Người dùng** (cấp/thu hồi huy hiệu TNV xác minh, đổi vai trò, khóa/mở khóa tài khoản).

### 2. Kiểm thử hệ thống và đóng gói triển khai
- **Kiểm thử tích hợp API tự động (`server/test/api.test.js` — `node --test`)**: Đạt **9/9 ca kiểm thử PASS** (Health & Categories, Auth JWT & từ chối sai mật khẩu, RBAC chặn User vào Admin, Geo-Blurring Khách vs TNV xác minh, lọc bán kính Haversine, upload & nén ảnh `.webp` qua Sharp, cập nhật vòng đời 4 trạng thái & `RescueStatusLog`, bình luận, thống kê & kiểm duyệt Admin).
- **Kiểm thử giao diện thực tế (Desktop `1280×800` & Mobile `390×844`)**: Xác nhận không lỗi console, không tràn ngang trên thiết bị di động, hiển thị chuẩn biểu đồ Chart.js, Drawer chi tiết và bảng quản trị.
- **Đóng gói & Triển khai**: Cung cấp sẵn `Dockerfile` (multi-stage build) và `render.yaml` cho phép triển khai toàn bộ Frontend + Backend trên một dịch vụ duy nhất với chứng chỉ **HTTPS** tự động (đáp ứng yêu cầu trình duyệt cho GPS).

---

## KẾT LUẬN & HƯỚNG PHÁT TRIỂN

### 1. Kết quả đạt được
Hệ thống đã hiện thực hóa đầy đủ các mục tiêu trong đề cương: bản đồ số cứu trợ thời gian thực tại Đà Nẵng, luồng báo cáo nhanh 30–60 giây trên di động, quản lý vòng đời 4 bước minh bạch, hệ thống bình luận kèm ảnh và chỉ đường Google Maps, cùng cổng quản trị kiểm duyệt, biểu đồ thống kê và bảo vệ tọa độ ca nhạy cảm.

### 2. Hướng phát triển trong tương lai
- Tích hợp **Web Push Notification** cảnh báo tự động cho tình nguyện viên trong bán kính 2–5 km.
- Bổ sung phân hệ **Lost & Found** (tìm thú cưng thất lạc).
- Nâng cấp lưu trữ ảnh lên **Cloud Storage (Cloudinary / S3)** và chuyển đổi `provider` trong `schema.prisma` sang **PostgreSQL + PostGIS** cho quy mô lớn.

---

## TÀI LIỆU THAM KHẢO
1. React Documentation — https://react.dev/
2. Vite & Tailwind CSS v4 Documentation — https://tailwindcss.com/
3. Express.js Documentation — https://expressjs.com/
4. Prisma ORM Documentation — https://www.prisma.io/docs
5. Leaflet.js & Leaflet.markercluster — https://leafletjs.com/
6. OpenStreetMap — https://www.openstreetmap.org/
7. Chart.js Documentation — https://www.chartjs.org/
8. MDN Web Docs (Geolocation API, Fetch API) — https://developer.mozilla.org/
9. JSON Web Tokens (JWT) — https://jwt.io/
