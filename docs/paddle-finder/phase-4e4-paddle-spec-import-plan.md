# LuzzShop — Phase 4E.4 Paddle Specification Import Plan

Ngày lập: 25/11/2026 (Asia/Saigon)
Trạng thái: **CHỜ ADMIN PHÊ DUYỆT — chưa ghi production**

## 1. Kết luận

Đợt đầu đề xuất xử lý bốn sản phẩm 7, 18, 20 và 21:

- Product 7: **giữ nguyên hoàn toàn** hồ sơ và nguồn hiện hữu; chỉ trình Admin đối chiếu rồi chủ động xác nhận.
- Products 18, 20, 21: tạo hồ sơ DRAFT, nhập technical facts có nguồn JOOLA chính thức và tạo nguồn MANUFACTURER ở trạng thái PENDING.
- Không tự xác minh nguồn, không tự xác nhận spec, không tạo Radar.
- Không ghi min/max giả cho dữ liệu average; advanced metrics tiếp tục NULL.
- Products 11 và 13 chỉ là candidate evidence chờ Admin duyệt độ tin cậy của ShopVNB.
- Product 10 tiếp tục `BLOCKED_CONFLICT`.

Dry-run qua Admin API trên clone độc lập: **PASS**. Production không bị ghi.

## 2. Trạng thái production read-only

| ID | Sản phẩm | Giá | Stock | Spec | Nguồn |
|---:|---|---:|---:|---|---|
| 7 | Sypik Triton 5 Pro Ultimate 16mm | 3.590.000đ | 28 | DRAFT, completeness 77,5% | 1 VERIFIED |
| 18 | JOOLA Scorpeus Pro V Collin Johns Club Green 16mm | 7.890.000đ | 10 | Chưa có | Chưa có |
| 20 | JOOLA Graf Pro V Steffi Graf Seaside Green 16mm | 7.890.000đ | 10 | Chưa có | Chưa có |
| 21 | JOOLA Perseus Pro V Simone Jardim Breeze Blue 16mm | 7.890.000đ | 10 | Chưa có | Chưa có |

Tất cả đang active, giá dương và còn tồn kho. Giá/tồn kho tiếp tục lấy từ luồng commerce hiện hữu, không sao chép vào Paddle Specs.

## 3. Product 7 — giữ nguyên dữ liệu Admin

**Định danh:** EXACT — Sypik Triton 5 Pro Ultimate 16mm, SKU `SPY027279`.
**Nguồn hiện hữu:** [Sypik chính thức](https://sypik.com/product/vot-sypik-triton-5-pro-ultimate-bac), trạng thái VERIFIED.

| Field | Giá trị hiện tại | Dữ liệu nguồn | Quyết định |
|---|---:|---|---|
| `static_weight_min_g` | 223,96 g | 7,9 oz | Giữ nguyên |
| `static_weight_max_g` | 235,30 g | 8,3 oz | Giữ nguyên |
| `average_weight_g` | NULL | Không công bố | Giữ NULL |
| `core_thickness_mm` | 16 mm | 16 mm | Giữ nguyên |
| `paddle_length_mm` | 417,83 mm | 16,45 in | Giữ nguyên |
| `paddle_width_mm` | 189,99 mm | 7,48 in | Giữ nguyên |
| `handle_length_mm` | 144,78 mm | 5,7 in | Giữ nguyên |
| `grip_circumference_mm` | 104,78 mm | 4,125 in | Giữ nguyên |
| `face_material` | Raw Carbon Fiber T700 | Raw Carbon Fiber T700 | Giữ nguyên |
| `core_material` | Polypropylene Honeycomb | Polypropylene Honeycomb | Giữ nguyên |
| `paddle_shape` | ELONGATED | Elongated | Giữ nguyên |
| `construction` | NULL | Không đủ bằng chứng | Giữ NULL |
| balance/swing/twist weight | NULL | Không có | Giữ NULL |
| Radar | Toàn bộ NULL | Không có rubric evidence | Giữ NULL |

Nguồn hiện hữu hỗ trợ đúng 10 technical fields đã nhập. Không tạo nguồn trùng và không cập nhật hồ sơ trong import.

## 4. Product 18 — INSERT_NEW_DRAFT

**Định danh:** EXACT — JOOLA Scorpeus Pro V Collin Johns 16mm, SKU `JOO-004`.
**Nguồn:** [JOOLA Scorpeus Pro V](https://joola.com/products/scorpeus-pro-v-pickleball-paddle).

| Field | Giá trị gốc | Chuẩn hóa/đề xuất |
|---|---|---:|
| `average_weight_g` | 8,2 oz average | 232,47 g |
| `static_weight_min_g/max_g` | Không có range | NULL / NULL |
| `core_thickness_mm` | 16 mm | 16 mm |
| `paddle_length_mm` | 16 in | 406,40 mm |
| `paddle_width_mm` | 8 in | 203,20 mm |
| `handle_length_mm` | 5,25 in | 133,35 mm |
| `grip_circumference_mm` | 4,25 in | 107,95 mm |
| `face_material` | Textured Carbon Fiber | Giữ nguyên text |
| `core_material` | PP core + CF + EVA foam | Giữ nguyên text |
| `construction` | KineticFrame | KineticFrame |
| `paddle_shape` | Standard | STANDARD |

Nguồn PENDING sẽ chỉ hỗ trợ 10 field nêu trên. Balance point, swingweight, twistweight và Radar giữ NULL.

## 5. Product 20 — INSERT_NEW_DRAFT

**Định danh:** EXACT — JOOLA Graf Pro V Steffi Graf 16mm, SKU `JOO-006`.
**Nguồn:** [JOOLA Graf Pro V](https://joola.com/collections/all/products/joola-graf-pro-v-pickleball-paddle-1).

| Field | Giá trị gốc | Chuẩn hóa/đề xuất |
|---|---|---:|
| `average_weight_g` | 8,1 oz average | 229,63 g |
| `static_weight_min_g/max_g` | Không có range | NULL / NULL |
| `core_thickness_mm` | 16 mm | 16 mm |
| `paddle_length_mm` | 16,5 in | 419,10 mm |
| `paddle_width_mm` | 7,5 in | 190,50 mm |
| `handle_length_mm` | 5,5 in | 139,70 mm |
| `grip_circumference_mm` | 4,125 in | 104,78 mm |
| `face_material` | Textured Carbon Fiber | Giữ nguyên text |
| `core_material` | PP core + CF + EVA foam | Giữ nguyên text |
| `construction` | KineticFrame | KineticFrame |
| `paddle_shape` | Elongated | ELONGATED |

Các field không có bằng chứng tiếp tục NULL.

## 6. Product 21 — INSERT_NEW_DRAFT

**Định danh:** EXACT — JOOLA Perseus Pro V Simone Jardim 16mm, SKU `JOO-007`.
**Nguồn:** [JOOLA Perseus Pro V](https://joola.com/collections/holiday-deals/products/joola-perseus-pro-v-pickleball-paddle-1).

Thông số gốc và chuẩn hóa giống product 20: average 8,1 oz → 229,63 g; core 16 mm; 419,10 × 190,50 mm; cán 139,70 mm; grip 104,78 mm; Textured Carbon Fiber; PP core + CF + EVA foam; KineticFrame; ELONGATED.

Không sử dụng dữ liệu của athlete/thickness khác. Min/max, advanced metrics và Radar giữ NULL.

## 7. Payload và workflow nhập

Payload machine-readable nằm tại `phase-4e4-paddle-spec-import-plan.json` và dùng nguyên tên field API.

Trình tự cho mỗi product 18/20/21 sau khi được phê duyệt:

1. GET detail và đối chiếu snapshot — dừng nếu đã có hồ sơ hoặc dữ liệu thay đổi.
2. POST tạo spec DRAFT.
3. PUT technical chỉ với payload đã duyệt; các giá trị thiếu là NULL.
4. POST nguồn MANUFACTURER; nguồn mới giữ PENDING.
5. GET lại detail và quality; không gọi review/confirm tự động.

Không dùng UPSERT toàn hồ sơ. Importer chạy lại phải so sánh spec/source fingerprint và bỏ qua exact match; nếu khác biệt thì dừng thành conflict.

## 8. Kết quả dry-run trên clone

Clone `luzzshop_4e4_import_19808_1795616300524` đã được xóa sau test.

| Kiểm tra | Kết quả |
|---|---|
| Product 7 giữ 1 spec + 1 source VERIFIED | PASS |
| Products 18/20/21 tạo đúng mỗi sản phẩm 1 DRAFT | PASS |
| Mỗi hồ sơ mới có đúng 1 source PENDING | PASS |
| Average lưu đúng; min/max vẫn NULL | PASS |
| Advanced metrics và Radar vẫn NULL | PASS |
| Validation technical/source identifiers | PASS |
| Không ghi đè dữ liệu hiện hữu | PASS |
| Lượt chạy thứ hai bỏ qua exact match | PASS — 3/3 |
| Không tạo spec/source trùng | PASS |
| Production bị ghi | Không |

Trạng thái ngay sau import dự kiến:

| ID | Completeness | Evidence coverage | Technical status | Eligible/Finder-ready |
|---:|---:|---:|---|---|
| 7 | 77,5% hiện tại | 100% | DRAFT, giữ nguyên | Chưa, chờ Admin confirm |
| 18 | 85% | 0% vì source PENDING | DRAFT | Chưa |
| 20 | 85% | 0% vì source PENDING | DRAFT | Chưa |
| 21 | 85% | 0% vì source PENDING | DRAFT | Chưa |

Mô phỏng chỉ trên clone sau khi Admin VERIFY nguồn và CONFIRM:

| ID | Technical completeness | Evidence | Technical verified | Recommendation eligible | Finder-ready | Radar |
|---:|---:|---:|---|---|---|---|
| 7 | 82,5% | 100% | Có | Có | Có | UNSCORED |
| 18 | 90% | 100% | Có | Có | Có | UNSCORED |
| 20 | 90% | 100% | Có | Có | Có | UNSCORED |
| 21 | 90% | 100% | Có | Có | Có | UNSCORED |

Chênh lệch completeness 5 điểm là review metadata được cộng sau confirm; không phải technical fact mới.

**Số sản phẩm dự kiến đủ điều kiện tư vấn sau Admin xác minh/xác nhận: 4.** Ngay sau import nhưng trước Admin review: 0 sản phẩm mới được tự động eligible.

## 9. Products 11 và 13 — chờ duyệt nguồn bán lẻ

| ID | Sản phẩm | URL | Candidate fields | Quyết định cần Admin |
|---:|---|---|---|---|
| 11 | Sypik Triton Pro 16mm (TLG Sign) | [ShopVNB TLG Sign](https://shopvnb.com/vot-pickleball-sypik-triton-pro-16mm-tlg-sign.html) | Range 216,8–236,8 g; core 16; kích thước/cán/grip; T700; honeycomb; elongated | Xác nhận đúng bản TLG Sign và ShopVNB có đủ tin cậy/được phân loại nguồn nào |
| 13 | Sypik Triton Pro 16mm | [ShopVNB](https://shopvnb.com/vot-pickleball-sypik-triton-pro-16mm.html) | Cùng nhóm field candidate | Xác nhận đúng model và độ tin cậy/tư cách nguồn |

Hai sản phẩm này **không nằm trong import đợt đầu** khi chưa có quyết định. Không tự gắn VERIFIED hoặc dùng nguồn cho field ngoài nội dung trang.

## 10. Dữ liệu giữ nguyên, còn thiếu và cần xác nhận

Giữ nguyên:

- Toàn bộ product 7 và nguồn VERIFIED hiện hữu.
- Tất cả sản phẩm ngoài 18/20/21.
- Giá, stock, variants và luồng commerce.
- Policy eligibility và rubric Radar.

Còn thiếu/giữ NULL:

- Swingweight, twistweight, balance point cho cả bốn sản phẩm.
- Toàn bộ sáu điểm Radar và rationale.
- Min/max của products 18/20/21 vì hãng chỉ công bố average.
- Các field không được liệt kê trong `supported_fields` của từng nguồn.

Cần Admin xác nhận trước import:

1. Phê duyệt chính xác ba payload JOOLA và phép quy đổi oz/in sang g/mm.
2. Phê duyệt việc tạo ba hồ sơ DRAFT và ba nguồn MANUFACTURER PENDING.
3. Xác nhận product 7 chỉ đối chiếu, không ghi lại.
4. Quyết định riêng về ShopVNB cho products 11 và 13; quyết định này không chặn đợt đầu.

## 11. Checkpoint

**DỪNG — chờ phê duyệt Import Plan.**

Chưa tạo/sửa Paddle Specs hoặc nguồn trên production. Sau khi được phê duyệt, chỉ nhập đúng sản phẩm và field đã duyệt; trước import phải chụp snapshot lại và dừng nếu phát hiện drift.
