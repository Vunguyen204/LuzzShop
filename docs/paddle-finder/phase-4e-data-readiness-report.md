# LuzzShop — Phase 4E: Paddle Specification Data Collection & Readiness Assessment

Ngày khảo sát: **2026-11-25 (Asia/Saigon)**
Phạm vi: audit read-only production và nghiên cứu nguồn công khai; **không ghi database, không tạo Radar score**.

## 1. Kết luận điều hành

Catalog có đúng **17 vợt**: 10 JOOLA và 7 Sypik. Tất cả đang active, có giá dương và tổng tồn kho dương. Database chỉ có hai hồ sơ `paddle_specs`: sản phẩm 7 (DRAFT, completeness lưu trong DB 77,5%, một nguồn VERIFIED) và sản phẩm 24 (DRAFT rỗng, không nguồn). Không dữ liệu nào đã bị thay đổi.

Chỉ 3 sản phẩm JOOLA (18, 20, 21) có thể ghép chính xác ngay với trang hãng và bảng thông số; sản phẩm 7 đã có dữ liệu/nguồn thực tế. Bảy SKU JOOLA còn lại thiếu độ dày hoặc athlete/version ở catalog, nên không được phép lấy thông số từ một biến thể tùy ý. Dữ liệu Sypik đời cũ hiện chủ yếu đến từ nhà bán lẻ; riêng sản phẩm 10 có xung đột kích thước đáng kể.

Vì policy service vẫn mang trạng thái `spec-v1.1-provisional`, Phase 4E **không chốt ngưỡng production mới**. Dry-run cho thấy bộ điều kiện hiện hành hợp lý về cấu trúc nhưng catalog cần định danh biến thể trước khi nhập hàng loạt.

## 2. Audit dữ liệu hiện tại

| Hạng mục | Kết quả |
|---|---|
| Sản phẩm vợt | 17 (JOOLA 10, Sypik 7) |
| Variants | Chủ yếu màu/colorway; trường `size` đều NULL |
| Giá/tồn kho | 17/17 có giá dương, active và tổng stock > 0 |
| Hồ sơ specs | product 7: DRAFT có dữ liệu; product 24: DRAFT rỗng |
| Nguồn | 1 nguồn VERIFIED của product 7 |
| Radar | 0/17 có điểm; phải tiếp tục giữ NULL |

Các variant của product 7 chỉ khác màu; product 23–24 chỉ khác “Vietnam/Asia Colorway”. Chúng không chứng minh độ dày. Không được dùng tên file ảnh làm nguồn kỹ thuật.

## 3. Nguồn và chuẩn hóa

Ưu tiên trang hãng. Các trang JOOLA chính thức cung cấp trọng lượng trung bình, kích thước, grip, bề mặt và lõi cho từng phiên bản: [Graf Pro V](https://joola.com/collections/all/products/joola-graf-pro-v-pickleball-paddle-1), [Scorpeus Pro V](https://joola.com/products/scorpeus-pro-v-pickleball-paddle), [Perseus Pro V](https://joola.com/collections/holiday-deals/products/joola-perseus-pro-v-pickleball-paddle-1), [Kosmos Pro V](https://joola.com/products/kosmos-pro-v-pickleball-paddle), [Magnus Pro IV 14 mm](https://joola.com/collections/magnus-series/products/joola-magnus-iv-14mm-pickleball-paddle), [Magnus Pro IV 16 mm](https://joola.com/collections/pro-iv/products/joola-magnus-iv-16mm-pickleball-paddle), [Perseus Pro IV 16 mm](https://joola.com/collections/pro-iv/products/joola-perseus-iv-16mm-pickleball-paddle-1) và [Hyperion Pro IV 14 mm](https://joola.com/products/pre-order-joola-ben-johns-hyperion-pro-iv-14mm-pickleball-paddle).

Sypik hiện hành xác nhận cấu trúc Avatar Pro Tour là all-foam, nhưng tên catalog không khớp hoàn toàn với model “Pro Tour”: [trang hãng Avatar](https://sypik.com/product/vot-sypik-avatar-ultimate-pro-tour-xanh-duong). Các mẫu cũ được đối chiếu thêm qua [ShopVNB Triton Pro](https://shopvnb.com/vot-pickleball-sypik-triton-pro-16mm.html), [ShopVNB TLG](https://shopvnb.com/vot-pickleball-sypik-triton-pro-16mm-tlg-sign.html), [Decathlon MY Triton Pro 3](https://www.decathlon.my/p/sypik-triton-pro-3-ultimate-gen-3-pickleball-paddle-sypik-dc397366-039a-46a1-902e-873486528322.html) và [11SPORT Triton Pro 3](https://11sport.vn/san-pham/vot-pickleball-sypik-triton-pro-3-ultimate-11-sport/). Đây là candidate evidence, chưa tự động coi là nguồn được ủy quyền.

Quy đổi dùng hệ số chính xác `1 oz = 28.349523125 g`, `1 in = 25.4 mm`; catalog làm tròn 2 chữ số. Không đổi “average weight” thành một khoảng giả. CSV tạm thể hiện min=max để tương thích schema nhưng đánh dấu bắt buộc Admin phê duyệt cách lưu; phương án an toàn hơn là chỉ nhập khi policy cho phép hoặc có range chính thức.

## 4. Xung đột và dữ liệu thiếu

- Product 10: 11SPORT ghi 400 × 200 mm, cán 122 mm; Decathlon MY ghi khoảng 419 × 188 mm, cán 141 mm. Trạng thái `BLOCKED_CONFLICT`.
- Product 15, 16, 22, 24: hãng có cả 14/16 mm nhưng catalog không xác định phiên bản.
- Product 17, 19: độ dày chỉ xuất hiện trong tên file ảnh nội bộ, không đủ làm bằng chứng.
- Product 23: thiếu athlete và thickness; colorway không giải quyết định danh.
- Swingweight, twistweight, balance point: chưa có nguồn đạt yêu cầu cho 17 SKU; giữ NULL.
- Radar: không nguồn nào cung cấp đủ phép đo/rubric v1.1; 0/6 trục, `UNSCORED`.

## 5. Dry-run policy v1.1

Service hiện yêu cầu: VERIFIED kỹ thuật; đủ weight min/max; core thickness; ít nhất 2/5 trường dimension/shape; ít nhất một material/construction; evidence coverage 100%. Finder-ready còn yêu cầu active, giá dương và stock dương.

| Nhóm | technical_verified hiện tại | Có thể confirm sau nhập/duyệt nguồn | recommendation_eligible sau confirm | radar_ready |
|---|---:|---:|---:|---:|
| Product 7 | Không (DRAFT) | Có, dựa trên nguồn VERIFIED hiện hữu | Có | Không |
| Product 18, 20, 21 | Không (chưa spec) | Có, sau Admin tạo nguồn hãng và xác nhận | Có | Không |
| Product 11, 13 | Không | Có điều kiện, chỉ sau khi xác nhận tư cách/độ tin cậy nguồn bán lẻ | Có điều kiện | Không |
| Product 10 | Không | Không, còn xung đột | Không | Không |
| Các sản phẩm còn lại | Không | Chưa | Không | Không |

Do 17/17 đang bán, có giá và tồn kho, `finder_ready` sẽ bằng `recommendation_eligible` sau khi technical verification hợp lệ. Kết quả trên là mô phỏng, không phải trạng thái đã ghi DB.

## 6. Đề xuất eligibility sau khảo sát

Giữ bộ feature tối thiểu hiện hành cho MVP, nhưng bổ sung hai điều kiện quản trị trước khi triển khai dữ liệu:

1. `model_identity_status = EXACT` ở quy trình Admin (có thể là checklist/service rule, chưa nhất thiết thêm cột).
2. Average weight của hãng phải có quy ước lưu rõ ràng; không giả thành range nếu chưa được phê duyệt.

Không hạ ngưỡng để “cứu” SKU thiếu định danh. Radar tiếp tục optional và không tham gia eligibility.

## 7. Kế hoạch nhập liệu an toàn

1. Admin xác nhận thickness/athlete/SKU thực tế cho products 15–17, 19, 22–24 từ hộp, tem NFC hoặc hóa đơn nhà cung cấp.
2. Nhập theo đợt đầu products 18, 20, 21; tạo từng nguồn MANUFACTURER với `supported_fields` đúng trường trên trang.
3. Kiểm tra product 7, không ghi đè; chỉ xác nhận nếu nội dung nguồn vẫn truy cập và khớp.
4. Yêu cầu Sypik/nhà phân phối cung cấp datasheet cho products 8–13; giải quyết product 10 bằng chứng ưu tiên cao hơn.
5. Preview diff → lưu DRAFT → verify source → confirm. Reload sau mỗi bước để phản ánh trigger invalidation.
6. Tuyệt đối để NULL cho advanced metrics và Radar chưa có bằng chứng.

## 8. Tiêu chí nghiệm thu trước Recommendation Engine

- 100% SKU tham gia có định danh model/thickness không mơ hồ.
- Mọi technical field khác NULL có ít nhất một nguồn VERIFIED hỗ trợ đúng field.
- Không còn conflict mở; evidence coverage 100%.
- Đạt bộ feature tối thiểu hiện hành và `technical_verified=true`.
- Giá/tồn kho lấy realtime từ luồng hiện hữu; không sao chép sang specs.
- Radar NULL không được render thành 0.

## 9. Quyết định cần phê duyệt

1. Có chấp nhận lưu average weight của hãng dưới dạng `min=max`, hay phải chờ range?
2. Ai xác nhận model/thickness cho 7 JOOLA mơ hồ và bằng chứng nội bộ nào được chấp nhận?
3. ShopVNB/Decathlon/11SPORT có được phân loại `AUTHORIZED_DISTRIBUTOR` hay chỉ `OTHER`?
4. Có yêu cầu datasheet trực tiếp từ Sypik cho toàn bộ model cũ trước khi nhập không?
5. Sau khi giải quyết định danh, có giữ nguyên bộ eligibility provisional hiện tại làm MVP chính thức không?

Catalog chi tiết nằm tại `phase-4e-paddle-data-catalog.csv`. Báo cáo này không cấp quyền import và không thay đổi dữ liệu production.
