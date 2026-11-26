# LuzzShop — Phase 4E.2: Average Weight Support

Ngày hoàn thành: 2026-11-25 (Asia/Saigon)
Trạng thái: implementation và rehearsal hoàn tất; **chưa áp dụng production**.

## 1. Kết quả

Đã bổ sung mô hình lưu `average_weight_g` đúng ngữ nghĩa, cập nhật migration, Backend, Frontend Admin và test. Không backfill, không đổi dữ liệu Paddle Specs production, không chạy migration 004 trên `luzzshop`.

Production hiện chưa tương thích với build Backend/Frontend mới khi ghi technical form, vì schema chưa có cột mới. Việc triển khai phải đồng bộ migration 004 → Backend → Frontend trong maintenance window.

## 2. Hạn chế schema cũ

Schema chỉ có `static_weight_min_g` và `static_weight_max_g`. Dùng `min=max` cho average sẽ làm sai ngữ nghĩa range, sai evidence và có thể khiến eligibility đạt giả. Schema cũ cũng không thể phân biệt average hãng, range hãng và phép cân một mẫu thực tế.

Giải pháp tối thiểu được chọn: thêm một cột nullable `average_weight_g DECIMAL(6,2)`. Không thêm enum/type column trong phase này; loại bằng chứng và phương pháp tiếp tục được mô tả ở `paddle_spec_sources`.

## 3. Migration 004

Files:

- `Database/migrations/004_support_average_paddle_weight.up.sql`
- `Database/migrations/004_support_average_paddle_weight.down.sql`

UP thực hiện:

1. Thêm `average_weight_g DECIMAL(6,2) NULL`.
2. CHECK giá trị khác NULL phải > 0.
3. Nếu có min/max cùng lúc, average phải nằm trong range.
4. Thay bốn trigger policy v1.1 để average là technical fact.
5. Giữ nguyên nguyên tắc update Radar-only không hủy technical VERIFIED.

Không có UPDATE/backfill và không đổi dữ liệu hiện hữu.

DOWN dùng anonymous compound guard của MariaDB. Nếu tồn tại bất kỳ `average_weight_g IS NOT NULL`, migration phát `SQLSTATE 45000` trước mọi DROP. Cột, value, constraints và trigger vẫn còn nguyên. Khi cột hoàn toàn rỗng, DOWN bỏ hai CHECK/cột và khôi phục bốn trigger tương đương migration 002.

## 4. Quy tắc trọng lượng

Một hồ sơ đáp ứng feature trọng lượng khi:

- có đủ min và max hợp lệ; **hoặc**
- có average hợp lệ.

Nếu có cả hai, average phải nằm trong range. Cả ba field đã nhập đều phải có verified source hỗ trợ riêng; không dùng một source hỗ trợ average để ngầm hỗ trợ min/max.

Completeness dành tối đa 15 điểm cho cả nhóm trọng lượng:

- average: 15;
- min + max: 15;
- chỉ min hoặc chỉ max: 7,5;
- có range và average: vẫn 15, không cộng trùng.

Evidence coverage cũng gom nhóm trọng lượng thành tối đa 15. Mọi weight field đã nhập phải được nguồn VERIFIED bao phủ; nếu một field đã nhập chưa có nguồn thì nhóm chưa phủ đầy đủ.

Eligibility giữ nguyên các điều kiện khác: technical VERIFIED, core thickness, ít nhất hai dimension/shape, ít nhất một material/construction, evidence coverage 100%. Missing code mới là `recommendation.weight`.

## 5. Backend

Thay đổi:

- `average_weight_g` được thêm vào `TECHNICAL_FIELDS` và `SOURCE_SUPPORTED_FIELDS`.
- Validator chấp nhận số dương/NULL, kiểm tra average nằm trong range khi đồng thời tồn tại.
- Partial update được kiểm tra trên merged state, nên không thể né consistency bằng nhiều request.
- API detail/list tự trả cột mới qua spec mapping hiện hành.
- Confirmation yêu cầu source VERIFIED hỗ trợ average nếu average đã nhập.
- Quality service chấp nhận range hoặc average, không double-count completeness/evidence.
- Trigger khiến thay đổi average hủy VERIFIED và reset review metadata.

API field cũ giữ nguyên; payload mới chỉ bổ sung `average_weight_g` nullable.

## 6. Frontend Admin

Đã thêm nhãn tập trung **“Trọng lượng trung bình (g)”** và tooltip:

> Nhập trọng lượng trung bình nếu nhà sản xuất công bố thông số này. Không sử dụng giá trị trung bình để thay thế trọng lượng tối thiểu và tối đa.

Technical form cho phép bốn trạng thái hiển thị: range, average, cả hai, hoặc “Chưa có dữ liệu”. Source modal tự có lựa chọn `average_weight_g` qua danh sách field tập trung. NULL tiếp tục gửi/hiển thị như dữ liệu thiếu, không biến thành 0.

## 7. Rehearsal và regression

Database test độc lập: `luzzshop_weight_test_<pid>_<timestamp>`, được tạo riêng rồi xóa bởi harness sau test; production chỉ được dùng qua cấu hình kết nối, không có mutation. Baseline test áp dụng migrations 001, 002 và 003 trước 004.

| Bộ kiểm thử | Kết quả |
|---|---|
| Migration 004 harness | 11/11 PASS |
| Backend integration/regression | 19/19 PASS |
| Frontend unit tests | 7/7 PASS |
| Frontend ESLint | PASS |
| Vite production build | PASS |
| Guest + authenticated checkout | PASS trong Backend regression |

Migration rehearsal xác nhận: column nullable; row preservation; CHECK conflict; average edit invalidation; Radar-only preservation; source invalidation; guarded DOWN; successful DOWN khi column rỗng; bốn trigger được phục hồi.

Browser UAT chưa thực hiện. Không khởi động Backend mới nối production vì production chưa có cột 004. Đây là mục bắt buộc trong clone/full-stack pre-production trước deployment.

Build có warning chunk JavaScript khoảng 504 kB sau minify; đây là cảnh báo hiệu năng hiện hữu, không chặn chức năng average weight.

## 8. Dry-run 17 sản phẩm

Đây là dự kiến sau khi migration 004, nhập đúng dữ liệu, verify source và Admin confirm; không phải trạng thái hiện tại.

| Product | Weight model | Completeness dự kiến sau confirm | Evidence | Recommendation eligible dự kiến | Trạng thái thật hiện tại |
|---:|---|---:|---|---|---|
| 7 | Range chính thức | 82,5% | Nguồn hiện hữu có thể phủ 100% sau đối chiếu | Có | DRAFT, chưa technical VERIFIED |
| 18 | Average 232,47 g | 90% | Có thể 100% với source JOOLA đúng supported fields | Có | Chưa có spec |
| 20 | Average 229,63 g | 90% | Có thể 100% với source JOOLA | Có | Chưa có spec |
| 21 | Average 229,63 g | 90% | Có thể 100% với source JOOLA | Có | Chưa có spec |
| 11 | Range retailer | 82,5% | Có điều kiện; Admin phải chấp thuận nguồn | Có điều kiện | Chưa có spec/source VERIFIED |
| 13 | Range retailer | 82,5% | Có điều kiện; Admin phải chấp thuận nguồn | Có điều kiện | Chưa có spec/source VERIFIED |
| 10 | Xung đột | Không kết luận | Không đủ | Không | `BLOCKED_CONFLICT` trong catalog |

Các sản phẩm còn lại vẫn bị chặn bởi identity hoặc evidence. Có average không tự tạo technical VERIFIED, recommendation eligibility hay Finder-ready. Finder-ready chỉ trở thành true sau eligibility và khi product active, giá hợp lệ, stock > 0.

Với dữ liệu hiện có: 4 sản phẩm (7, 18, 20, 21) có hướng xác minh rõ; tối đa 6 nếu Admin chấp thuận nguồn của 11/13. Chỉ product 7 có hồ sơ DB, nhưng vẫn chưa VERIFIED.

## 9. Tương thích và triển khai

Migration 004 tương thích MariaDB 11.5.2, InnoDB và baseline 001/002/003 trong rehearsal. JSON trigger dùng `JSON_OVERLAPS`, đã chạy PASS trên server test hiện tại.

Thứ tự triển khai bắt buộc:

1. Maintenance mode/ngăn ghi Paddle Specs.
2. Backup production mới và restore verify trên clone.
3. Kiểm tra production đang có 17 bảng, migrations 002/003 và bốn trigger.
4. Áp dụng migration 004 UP đúng một lần.
5. Kiểm tra column, hai CHECK và bốn trigger.
6. Phát hành Backend mới.
7. Phát hành Frontend mới.
8. Browser smoke/UAT: average-only, range-only, both, NULL, conflict, source coverage và invalidation.
9. Regression checkout/order/inventory, rồi mở ghi.

Rollback:

- Chưa có average data: rollback app, chạy guarded DOWN sau kiểm tra column rỗng.
- Đã có average data: **không chạy DOWN**. Roll forward hoặc xuất/chuyển dữ liệu có phê duyệt; guard sẽ từ chối mất dữ liệu.

## 10. GO/NO-GO

- **GO** cho code review và full-stack browser UAT trên clone có migration 004.
- **NO-GO** cho production ở thời điểm báo cáo: chưa có phê duyệt migration 004, chưa có backup/restore của maintenance window và chưa chạy browser UAT clone cho field mới.

Admin cần xác nhận trước production:

1. Phê duyệt `DECIMAL(6,2) NULL` và consistency average-in-range.
2. Phê duyệt weight group tối đa 15 điểm và eligibility “range OR average”.
3. Phê duyệt việc chỉ nhập các products 18/20/21 sau khi migration 004 hoạt động.
4. Quyết định nguồn retailer cho products 11/13.
5. Phê duyệt maintenance window và full-stack clone UAT.

Không commit/push, không deploy và không thay đổi dữ liệu production trong Phase 4E.2.
