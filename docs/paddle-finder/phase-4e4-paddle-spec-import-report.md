# LuzzShop — Phase 4E.4 Paddle Specification Import Report

Ngày nhập: 25/11/2026 (Asia/Saigon)
Kết quả: **IMPORT SUCCESS — chờ Admin xác minh nguồn và xác nhận thông số**

## 1. Kết quả kiểm tra product 24

Production trước import có đúng **2 Paddle Specs**, thuộc products **7 và 24**.

Product 24 (`JOO-010`, JOOLA Perseus Pro IV) vẫn tồn tại và khớp baseline migration 004:

- `paddle_spec_id = 1`.
- Trạng thái DRAFT, completeness 0%.
- Tất cả technical fields, average, advanced metrics và Radar đều NULL.
- Không có nguồn liên quan.
- `created_at` và `updated_at` vẫn là 18/11/2026 16:32:09 UTC.

Báo cáo Import Plan trước đó nói production “chỉ có product 7” vì script inventory khi đó giới hạn danh sách ID và không bao gồm 24. Đây là lỗi diễn đạt/phạm vi truy vấn, không phải product 24 bị mất. Product 24 không được khôi phục, tạo lại hay chỉnh sửa.

## 2. Tổng quan import

| Chỉ số | Trước | Sau |
|---|---:|---:|
| `paddle_specs` | 2 | 5 |
| `paddle_spec_sources` | 1 | 4 |
| Hồ sơ mới | — | 3 |
| Nguồn mới | — | 3 |

Import thực hiện qua Admin API bằng đúng payload đã dry-run PASS, SHA-256 plan `70175690BBBC322DD974D5AECBA1AFED8AA1A1181033904BF8FAD5E495D709A9`.

- Products 18/20/21: tạo đúng mỗi sản phẩm một DRAFT và một MANUFACTURER source PENDING.
- Product 7: không ghi lại hoặc ghi đè.
- Product 24: không thay đổi.
- Products 10/11/13 và các sản phẩm khác: không thay đổi.
- Không verify source, không confirm spec, không tạo Radar.
- Không sửa schema, Backend, Frontend hoặc eligibility policy.

## 3. Hồ sơ mới và trạng thái thực tế

| Product | Spec ID | Source ID | Technical status | Completeness | Evidence | Eligible | Finder-ready | Radar |
|---:|---:|---:|---|---:|---:|---|---|---|
| 18 | 3 | 2 | DRAFT | 85% | 0% | Không | Không | UNSCORED |
| 20 | 4 | 3 | DRAFT | 85% | 0% | Không | Không | UNSCORED |
| 21 | 5 | 4 | DRAFT | 85% | 0% | Không | Không | UNSCORED |

Evidence coverage hiện bằng 0% là đúng thiết kế vì nguồn mới vẫn PENDING. Các source hỗ trợ đúng technical fields đã nhập nhưng chỉ được tính coverage sau khi Admin chuyển nguồn sang VERIFIED.

Product 7 thực tế vẫn DRAFT, technical completeness 77,5%, evidence coverage 100%, chưa recommendation eligible/Finder-ready vì chưa được Admin xác nhận. Radar của cả bốn sản phẩm là UNSCORED.

## 4. Dữ liệu đã nhập

### Product 18 — JOOLA Scorpeus Pro V Collin Johns Club Green 16mm

- Average: 232,47 g từ 8,2 oz average.
- Core: 16 mm.
- Kích thước: 406,40 × 203,20 mm.
- Cán: 133,35 mm; chu vi 107,95 mm.
- Mặt: Textured Carbon Fiber.
- Lõi: PP core + CF + EVA foam.
- Construction: KineticFrame.
- Shape: STANDARD.
- Nguồn: <https://joola.com/products/scorpeus-pro-v-pickleball-paddle>

### Product 20 — JOOLA Graf Pro V Steffi Graf Seaside Green 16mm

- Average: 229,63 g từ 8,1 oz average.
- Core: 16 mm.
- Kích thước: 419,10 × 190,50 mm.
- Cán: 139,70 mm; chu vi 104,78 mm.
- Mặt: Textured Carbon Fiber.
- Lõi: PP core + CF + EVA foam.
- Construction: KineticFrame.
- Shape: ELONGATED.
- Nguồn: <https://joola.com/collections/all/products/joola-graf-pro-v-pickleball-paddle-1>

### Product 21 — JOOLA Perseus Pro V Simone Jardim Breeze Blue 16mm

- Average: 229,63 g từ 8,1 oz average.
- Core: 16 mm.
- Kích thước: 419,10 × 190,50 mm.
- Cán: 139,70 mm; chu vi 104,78 mm.
- Mặt: Textured Carbon Fiber.
- Lõi: PP core + CF + EVA foam.
- Construction: KineticFrame.
- Shape: ELONGATED.
- Nguồn: <https://joola.com/collections/holiday-deals/products/joola-perseus-pro-v-pickleball-paddle-1>

## 5. Dữ liệu giữ NULL

Products 18/20/21:

- `static_weight_min_g`, `static_weight_max_g`: hãng chỉ công bố average; không tạo range giả.
- `balance_point_mm`, `swing_weight`, `twist_weight`: không có bằng chứng đạt yêu cầu.
- Sáu điểm Radar, `score_rationale`, `rubric_version`: không tạo.

Product 7 tiếp tục giữ average, construction, advanced metrics và Radar là NULL theo hồ sơ hiện hữu. Product 24 giữ toàn bộ dữ liệu NULL.

## 6. Trạng thái dự kiến sau Admin xác nhận

Kết quả này đã được mô phỏng trên clone, không phải trạng thái production hiện tại:

| Product | Completeness sau confirm | Evidence | Technical verified | Eligible | Finder-ready | Radar |
|---:|---:|---:|---|---|---|---|
| 7 | 82,5% | 100% | Có | Có | Có | UNSCORED |
| 18 | 90% | 100% | Có | Có | Có | UNSCORED |
| 20 | 90% | 100% | Có | Có | Có | UNSCORED |
| 21 | 90% | 100% | Có | Có | Có | UNSCORED |

Năm điểm tăng thêm là review metadata sau confirm, không phải technical fact mới.

## 7. Hướng dẫn Admin xác minh

Ứng dụng Admin local hiện tại: `http://localhost:5173`.

### Product 7 — Sypik Triton 5 Pro Ultimate 16mm

- Admin: <http://localhost:5173/admin/paddle-specs/7>
- Nguồn: <https://sypik.com/product/vot-sypik-triton-5-pro-ultimate-bac>
- Đối chiếu range 223,96–235,30 g; core 16 mm; 417,83 × 189,99 mm; cán 144,78 mm; grip 104,78 mm; T700; PP Honeycomb; ELONGATED.
- Nguồn đã VERIFIED. Nếu toàn bộ dữ liệu vẫn khớp, mở tab **Kiểm duyệt** và bấm **Xác nhận thông số**.

### Product 18 — JOOLA Scorpeus Pro V Collin Johns 16mm

- Admin: <http://localhost:5173/admin/paddle-specs/18>
- Nguồn: <https://joola.com/products/scorpeus-pro-v-pickleball-paddle>
- Đối chiếu các giá trị trong mục 4, đặc biệt đúng bản Collin Johns 16 mm và trọng lượng là average.
- Trong tab **Nguồn kiểm chứng**, mở nguồn JOOLA, kiểm tra supported fields rồi chọn **Xác minh nguồn**.
- Reload dữ liệu; kiểm tra evidence coverage đạt 100%.
- Sang tab **Kiểm duyệt**, bấm **Xác nhận thông số**.

### Product 20 — JOOLA Graf Pro V Steffi Graf 16mm

- Admin: <http://localhost:5173/admin/paddle-specs/20>
- Nguồn: <https://joola.com/collections/all/products/joola-graf-pro-v-pickleball-paddle-1>
- Kiểm tra đúng Steffi Graf, 16 mm, average 8,1 oz và các kích thước/material trong mục 4.
- Xác minh nguồn → reload → kiểm tra evidence 100% → **Xác nhận thông số**.

### Product 21 — JOOLA Perseus Pro V Simone Jardim 16mm

- Admin: <http://localhost:5173/admin/paddle-specs/21>
- Nguồn: <https://joola.com/collections/holiday-deals/products/joola-perseus-pro-v-pickleball-paddle-1>
- Kiểm tra đúng Simone Jardim Breeze Blue 16 mm, không dùng thông số của athlete/thickness khác.
- Xác minh nguồn → reload → kiểm tra evidence 100% → **Xác nhận thông số**.

Nếu UI báo xung đột, evidence dưới 100%, model/thickness không khớp hoặc nguồn không còn thể hiện field đã chọn: không bấm xác nhận; giữ DRAFT/PENDING và báo lại.

## 8. Điểm còn lại

- Products 11/13 tạm hoãn theo phê duyệt; không import ShopVNB.
- Product 10 tiếp tục `BLOCKED_CONFLICT`.
- Recommendation Engine, AI Advisor và Radar không nằm trong phase này.
- Không commit hoặc push.

Import đã hoàn thành. Bước tiếp theo thuộc về Admin: xác minh từng nguồn và chủ động xác nhận thông số trên giao diện.
