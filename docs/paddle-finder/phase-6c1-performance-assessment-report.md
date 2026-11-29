# LuzzShop — Phase 6C.1 Performance Assessment

Đo tại HEAD `4cf72bcebc885a0cfbe60ed71c9c991992b4ddee`, ngày 29/11/2026. Frontend production build Vite 8.0.16. Backend và MariaDB 11.5.2 chạy loopback, với clone 21 bảng, 4 trigger, 22 sản phẩm, 84 biến thể, 1 Analytics run, 0 history. Chatbot chạy deterministic. Clone và hai listener đã được dọn.

## Baseline frontend

Build PASS (1,22 giây). Entry JS **546,12 kB / 157,47 kB gzip**, CSS **206,31 kB / 49,82 kB gzip**. Vite cảnh báo entry JS vượt 500 kB. Toàn bộ route khách và Admin dùng static imports. Font Awesome CSS toàn bộ được import từ Header. Một số icon SVG cũng được import riêng. Font phát hành gồm solid 114,74 kB, brands 110,08 kB và regular 18,92 kB. Brands không xuất hiện trong lần tải Finder lạnh đã quan sát.

Chrome desktop 1440×900, loopback, không throttling, một navigation đo mỗi route trong cùng context. Quan sát 1,3 giây sau navigation. Load từ Navigation Timing, LCP và CLS từ PerformanceObserver. Request tính document và resource entries. Một số tài nguyên đã cache/revalidate, nên cột request không biểu thị toàn bộ download lạnh. Home đo trong phiên đăng nhập kiểm thử.

| Trang | Load ms | LCP ms | CLS | Request (ảnh / API) | LCP element |
|---|---:|---:|---:|---|---|
| Home | 57 | 112 | 0,0019 | 32 (13 / 13) | banner2.jpg, 87.846 byte |
| Product Detail | 71 | 172 | 0,0454 | 13 (4 / 4) | Ảnh Perseus Pro IV, 65.350 byte |
| Paddle Finder | 35 | 168 | 0,0030 | 15 (6 / 3) | joola-perseus-red.webp, 73.744 byte |
| Admin Analytics | 42 | 156 | 0,0001 | 7 (1 / 1) | Đoạn giới thiệu |

Finder tải lạnh trong browser context riêng ghi nhận khoảng 156 kB transfer JS, 50 kB CSS, 134 kB hai font icon và 253 kB ba ảnh hero WebP. Home còn có banner1.jpg 136.340 byte. Home gọi `categories/parents` hai lần từ Header và CategorySection, cộng 8 request kiểm tra yêu thích riêng lẻ từ ProductCard. Product Detail có CLS lớn nhất trong bốn mẫu. Cần trace layout shift để xác định chính xác phần tử dịch chuyển trước khi chỉnh.

## Baseline Backend và database

9 request tuần tự mỗi endpoint, bỏ mẫu đầu, ghi p50 và max của 8 mẫu còn lại. Thời gian từ fetch tới đọc hết body. Tất cả HTTP 200, không có concurrency. Finder chạy payload sáu tiêu chí với ngân sách 8 triệu, không bật tracking. Chatbot dùng câu hỏi giá Perseus. History và Analytics dùng quyền tương ứng.

| Endpoint | p50 ms | Max ms | Body byte |
|---|---:|---:|---:|
| Product Listing | 8,06 | 9,36 | 12.459 |
| Product Detail ID 24 | 2,24 | 3,17 | 928 |
| Finder | 8,33 | 9,87 | 9.347 |
| Chatbot deterministic | 6,06 | 6,97 | 697 |
| History list | 4,45 | 5,34 | 49 |
| Admin Analytics | 3,80 | 4,04 | 2.329 |

EXPLAIN trên clone với truy vấn đại diện: History dùng `idx_history_recent` (ref), Analytics dùng `idx_recommendation_runs_started_source` (range), biến thể Finder dùng `product_id` (range). Listing duyệt primary index products với ước lượng 22 dòng và join variants theo `product_id` (ref). Đây là truy vấn đại diện cho đường truy cập, không phải trace toàn bộ SQL endpoint.

Product Listing gom tất cả sản phẩm đang bán, chưa phân trang. Product Detail dùng hai truy vấn cố định. Finder đọc sản phẩm/spec, biến thể và nguồn theo lô, tối đa ba truy vấn lấy snapshot, rồi chấm điểm trong process. Chatbot đọc catalog trước khi phân nhánh kể cả với lời chào. History có LIMIT/OFFSET và index theo chủ sở hữu. Analytics lấy toàn bộ run trong khoảng lọc, sau đó truy vấn results/clicks bằng danh sách ID và tổng hợp trong process. Đây là giới hạn khi dữ liệu tăng, chưa phải bottleneck đã quan sát trên clone hiện tại.

## Phase 6C.2 đề xuất

| Ưu tiên | Thay đổi | Tiêu chí đo lại |
|---|---|---|
| HIGH | Tách route theo nhu cầu, ưu tiên Admin/History và route ngoài landing. Giữ shell/navigation và kiểm tra route sâu. Rủi ro trung bình từ request chunk và loading state. | Giảm ít nhất 20% JS gzip tải ở Home so với entry 157,47 kB. Tính tổng chunk trước khi UI sẵn sàng, không chỉ tên entry. |
| HIGH | Dùng chung request danh mục cha và lấy trạng thái yêu thích theo lô hoặc từ dữ liệu wishlist sẵn có. Cần kiểm tra login/logout, toggle và invalidation. | Home chỉ gọi 1 request danh mục cha và tối đa 1 request tải wishlist ban đầu. |
| MEDIUM | Giảm payload icon theo usage, tối ưu 3 ảnh hero Finder theo viewport và ưu tiên ảnh LCP. Đo trace Product Detail trước khi cố định khung ảnh hoặc skeleton. | Giảm tổng byte tải lạnh của Finder ít nhất 15%, không tăng CLS. Giữ chất lượng ảnh và bố cục. |
| MEDIUM | Chỉ tải catalog trong nhánh Chatbot cần dữ liệu. Rủi ro thấp nếu giữ regression intent và ranking. | Greeting không truy vấn catalog. Các nhánh giá/tồn kho và Finder giữ cùng kết quả. |
| LOW | Chỉ xem xét pagination listing, history sâu hoặc SQL aggregation Analytics khi có tập dữ liệu lớn hơn và query profile cho thấy chi phí đáng kể. | Đo trên clone với phân bố dữ liệu đại diện trước khi đổi query, index hoặc API. |

Đo lại cùng HEAD đối chiếu, dataset, route, viewport, điều kiện cache và bộ endpoint. Chạy ít nhất 5 navigation lạnh/route kèm một nhóm ấm riêng và báo median/range. Đối chiếu LCP/CLS, transfer, số request và API cùng payload. Có thể bổ sung run throttled có cấu hình cố định để đánh giá tác động với mạng chậm.

## Giới hạn

Mẫu desktop loopback nhỏ, thiếu field metrics, mobile và mạng chậm. LCP/CLS là quan sát ngắn hạn trong phòng lab. History trống và Analytics gần trống nên các latency này không đại diện cho dữ liệu tích lũy. Không suy ra p95, throughput hay ảnh hưởng ở production từ mẫu này. Database chính chỉ được đọc để tạo clone. Không sửa source, migration, commit, push hoặc deploy. Báo cáo Phase 6B.3B được giữ lại.
