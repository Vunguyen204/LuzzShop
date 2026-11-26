# LuzzShop — Phase 4E.1: Product Identity Resolution & Data Approval

Ngày: 2026-11-25. Phạm vi read-only; không ghi production, không tạo Radar.

## 1. Kết luận

Phân loại thu thập dữ liệu (không phải enum nghiệp vụ DB):

| Nhóm | Product ID | Số lượng |
|---|---|---:|
| `READY_FOR_ADMIN_APPROVAL` | 7, 18, 20, 21 | 4 |
| `NEEDS_IDENTITY_CONFIRMATION` | 8, 15, 16, 17, 19, 22, 23, 24 | 8 |
| `BLOCKED_CONFLICT` | 10 | 1 |
| `INSUFFICIENT_EVIDENCE` | 9 | 1 |
| `PARTIAL_DATA_READY` | 11, 12, 13 | 3 |

Product 7 và 24 được giữ nguyên trong database. Source VERIFIED của product 7 chỉ xác nhận chính nguồn; hồ sơ vẫn là DRAFT cho tới khi Admin chủ động xác nhận.

## 2. Ngữ nghĩa trọng lượng và giới hạn schema

`paddle_specs` chỉ có `static_weight_min_g` và `static_weight_max_g`; không có `static_weight_average_g`, loại phép đo hoặc sample metadata. Vì vậy schema hiện tại **không lưu đúng ngữ nghĩa average weight**.

- Range chính thức có thể map vào min/max.
- Giá trị “average” được giữ ở `average_weight_g` trong catalog, không map thành `min=max`.
- Trọng lượng cân thực tế chỉ nên dùng khi lưu được thiết bị, mẫu, thời điểm và phương pháp trong source/rationale; không coi một lần cân là range sản xuất.
- Trước migration, có thể nhập các field khác và để weight min/max NULL. Eligibility hiện hành đòi đủ range nên các product dùng average-only chưa thể Recommendation Eligible dù technical facts khác có thể được xác nhận.

Đề xuất tối thiểu sau Phase 4E.1: trước hết giữ catalog làm staging và xin hãng range. Chỉ nếu range không thể thu thập mới thiết kế migration riêng cho `static_weight_average_g` cùng `weight_value_type`; không tạo migration trong phase này.

## 3. Bảy JOOLA chưa định danh

| ID | Database / SKU | Variants | Ảnh DB | Phiên bản dự kiến và khả năng nhầm | Nguồn hãng | Còn thiếu / Admin cần xác nhận |
|---:|---|---|---|---|---|---|
| 15 | Agassi Pro V Andre Agassi Royal Blue / JOO-001 | 1 variant, size NULL | `...royal-blue.jpg` | 14 hoặc 16 mm | [Agassi Pro V](https://joola.com/collections/all/products/joola-agassi-pro-v-pickleball-paddle-1) | Ảnh tem hộp/NFC/SKU hãng và thickness |
| 16 | Perseus Pro V Ben Johns Blaze Red / JOO-002 | 1, size NULL | `...blaze-red.jpg` | Ben Johns 14 hoặc 16 mm | [Perseus Pro V](https://joola.com/collections/holiday-deals/products/joola-perseus-pro-v-pickleball-paddle-1) | SKU hãng/thickness |
| 17 | Kosmos Pro V Tyson McGuffin Surge Green / JOO-003 | 1, size NULL | filename có `14mm` | Có khả năng 14 mm; filename không phải bằng chứng | [Kosmos Pro V](https://joola.com/products/kosmos-pro-v-pickleball-paddle) | Ảnh thật mặt/cạnh/tem xác nhận 14 mm |
| 19 | Kosmos Pro V Federico Staksrud Surge Green / JOO-005 | 1, size NULL | filename có `16mm` | Có khả năng 16 mm; filename không phải bằng chứng | [Kosmos Pro V](https://joola.com/products/kosmos-pro-v-pickleball-paddle) | Ảnh thật mặt/cạnh/tem xác nhận 16 mm |
| 22 | Tyson McGuffin Magnus Pro IV / JOO-008 | 1, size NULL | không thickness | 14 hoặc 16 mm | [14 mm](https://joola.com/collections/magnus-series/products/joola-magnus-iv-14mm-pickleball-paddle), [16 mm](https://joola.com/collections/pro-iv/products/joola-magnus-iv-16mm-pickleball-paddle) | SKU hãng/thickness |
| 23 | Hyperion Pro IV / JOO-009 | Vietnam/Asia Colorway; size NULL | chỉ colorway | 14/16 mm và có thể khác athlete | [Pro IV family](https://joola.com/pages/pro-iv) | Athlete, thickness, SKU cho từng colorway; xác nhận hai variant có cùng specs |
| 24 | Perseus Pro IV / JOO-010 | Vietnam/Asia Colorway; size NULL | chỉ colorway | 14 hoặc 16 mm | [Perseus 16 mm](https://joola.com/collections/pro-iv/products/joola-perseus-iv-16mm-pickleball-paddle-1) | Thickness/SKU cho từng colorway; bảo toàn DRAFT rỗng |

Repository không chứa file ảnh tương ứng; DB chỉ lưu filename. Vì vậy không thể phóng to để đọc ký hiệu. Tên file products 17/19 là tín hiệu điều tra, không đủ để kết luận.

## 4. Product 10 — xung đột Sypik Triton Pro 3 Ultimate

| Trường | 11SPORT | Decathlon Malaysia |
|---|---|---|
| URL | [Nguồn 1](https://11sport.vn/san-pham/vot-pickleball-sypik-triton-pro-3-ultimate-11-sport/) | [Nguồn 2](https://www.decathlon.my/p/sypik-triton-pro-3-ultimate-gen-3-pickleball-paddle-sypik-dc397366-039a-46a1-902e-873486528322.html) |
| Phiên bản mô tả | Triton Pro 3 Ultimate | Triton Pro 3 Ultimate Gen 3 |
| Trọng lượng | 226 ± 7 g → 219–233 g | 8 oz ≈ 226,80 g; mô tả khoảng 227 ±10 g → 217–237 g |
| Dài × rộng | 40 × 20 cm → 400 × 200 mm | 16.5 × 7.4 in → 419,10 × 187,96 mm |
| Cán | 12,2 cm → 122 mm | 5.55 in → 140,97 mm |
| Chu vi cán | 4.25 in → 107,95 mm | 4.35 in → 110,49 mm |
| Độ tin cậy | Nhà bán lẻ; chưa xác nhận ủy quyền | Marketplace/retailer Malaysia tự nhận official retailer; chưa xác minh độc lập |

Không có lỗi quy đổi: khác biệt đã tồn tại trong số gốc. Khả năng gồm khác revision/Gen 3, 11SPORT dùng kích thước mặt thay vì tổng thể, nhầm dữ liệu, hoặc phương pháp đo khác. Cần datasheet Sypik kèm model/revision/SKU, ảnh thước đo tổng thể và định nghĩa handle length. Giữ `BLOCKED_CONFLICT`; không chọn nguồn “có vẻ hợp lý hơn”.

## 5. Nhóm có thể chuẩn bị nhập

### Product 7

Giữ nguyên range 223,96–235,30 g; core 16 mm; dài 417,83; rộng 189,99; cán 144,78; chu vi 104,78 mm; T700/PP honeycomb; elongated. Nguồn hiện có đã VERIFIED nhưng spec vẫn DRAFT. Có thể trình Admin đối chiếu và xác nhận, không ghi đè tự động.

### Products 18, 20, 21

Nguồn JOOLA chính thức đủ identity, core thickness, dimensions, grip, material, construction và shape. Trọng lượng là **average** (18: 8.2 oz/232,47 g; 20–21: 8.1 oz/229,63 g), nên catalog không điền min/max. Các field phi trọng lượng đủ căn cứ trình Admin; Recommendation Eligibility sẽ còn thiếu weight range theo service hiện hành.

### Sypik 11–13

Products 11 và 13 có bộ dữ liệu candidate từ ShopVNB nhưng chỉ được nhập khi Admin xác nhận đúng model và nguồn đủ tin cậy/được ủy quyền. Product 12 có nguồn Sypik xác nhận 16 mm, Raw Carbon 3K và PolyCore, nhưng thiếu range/dimensions nên chỉ partial. Không nguồn bán lẻ nào được tự động VERIFIED.

## 6. Dry-run eligibility

- Chắc chắn sau xác nhận theo schema/policy hiện tại: **product 7** (1 sản phẩm).
- Products 11 và 13: tối đa thêm 2 nếu nguồn được Admin chấp thuận và toàn bộ supported fields khớp.
- Products 18, 20, 21: technical verification phần có dữ liệu có thể đạt, nhưng recommendation eligibility hiện bị chặn bởi thiếu min/max đúng ngữ nghĩa.
- Tổng dự kiến: **1 chắc chắn; tối đa 3 theo dữ liệu hiện tại**. Nếu policy/schema sau này hỗ trợ average weight hoặc hãng cung cấp range, có thể tăng lên 6.

## 7. Danh sách cuối

1. Trình Admin ngay: 7; dữ liệu phi trọng lượng của 18, 20, 21.
2. Cần người dùng xác minh identity: 8, 15, 16, 17, 19, 22, 23, 24.
3. Thiếu phổ biến: weight range chính thức, balance point, swingweight, twistweight; một số Sypik thiếu dimensions/material datasheet.
4. Xung đột mở: product 10 dimensions/handle/grip/weight range.
5. Recommendation Eligible dự kiến: 1 chắc chắn, tối đa 3 với source approval; tối đa 6 nếu giải quyết average weight.
6. Hạn chế: ảnh binary không nằm trong repo; nguồn Sypik cũ hạn chế; schema không biểu diễn average weight; policy vẫn provisional; Radar toàn bộ UNSCORED.

Không có database, Backend, Frontend hay policy nào bị thay đổi.
