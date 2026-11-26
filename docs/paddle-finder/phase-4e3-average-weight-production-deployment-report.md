# LuzzShop — Phase 4E.3 Average Weight UAT & Production Readiness

Ngày kiểm tra: 25/11/2026 (Asia/Saigon)

## Kết luận

**DEPLOYED — Production Migration 004 completed successfully.**

Các gate kỹ thuật gồm Browser UAT, regression, backup, restore-verify và rehearsal migration 004 đều PASS. Maintenance window đã bắt đầu; `write-freeze` đã được thiết lập và baseline sau freeze khớp hoàn toàn checkpoint đã restore-verify.

Migration 004 UP đã được chạy đúng một lần trên `luzzshop` sau khi nhận đúng câu xác nhận. Không chạy DOWN, restore hoặc rollback tự động.

## 1. Browser UAT trên clone

Clone UAT độc lập đã được tạo từ production, áp dụng migration 004 và chạy Backend/Frontend cấu hình riêng. Clone đã được xóa sau kiểm thử.

Kết quả chính:

- Đăng nhập Admin, danh sách và chi tiết Paddle Specs: PASS.
- Trường **Trọng lượng trung bình (g)**, tooltip và nhãn tiếng Việt: PASS.
- Average-only, range-only, range + average hợp lệ: PASS.
- Average ngoài range bị Backend từ chối và UI hiển thị lỗi tiếng Việt: PASS.
- NULL không bị hiển thị/thay thế thành `0` hoặc `50`: PASS.
- Nguồn có thể hỗ trợ riêng `average_weight_g`: PASS.
- Xác nhận kỹ thuật với bằng chứng hợp lệ: PASS.
- Eligibility chấp nhận average hợp lệ; completeness nhóm trọng lượng không cộng trùng: PASS.
- Sửa dữ liệu kỹ thuật làm mất VERIFIED; Radar-only không làm mất VERIFIED: PASS.
- Admin Orders: PASS.
- Guest Checkout COD và Authenticated Checkout COD trên clone: PASS.

Dữ liệu UAT chỉ tồn tại trong clone, không được tạo trên production.

## 2. Production preflight read-only

- Database: `luzzshop`.
- Server: MariaDB `11.5.2-MariaDB`.
- Charset/collation: `utf8mb4` / `utf8mb4_uca1400_ai_ci`.
- Tables: 17, InnoDB.
- Paddle triggers: 4 (policy migration 002).
- Migration 003: hiện diện (`orders.user_id` nullable, `checkout_token` UNIQUE).
- `average_weight_g`: chưa tồn tại (migration 004 chưa áp dụng).
- Active InnoDB transactions tại thời điểm kiểm tra: 0.
- Kết nối khác tới `luzzshop`: 1 kết nối `Sleep`.

Row count baseline: brands 7; carts 0; cart_items 0; categories 6; menus 6; news 0; orders 10; order_details 13; paddle_specs 2; paddle_spec_sources 1; payments 0; products 22; product_images 0; product_variants 84; roles 2; users 4; wishlists 0.

## 3. Backup production mới

- File: `D:\Hoc\DoAnTotNghiep\backup\LuzzShop\luzzshop_2026-11-25_14-52-18.sql`
- Kích thước: 59.843 byte.
- SHA-256: `36C53F6050C7B043126B42AA53E13AAF5677F3FB7FB1DC34508AD47181F144D0`.
- Cơ bản: 17 `CREATE TABLE`, 4 trigger, có marker `Dump completed on`.
- Bao gồm tables/data/triggers/routines/events theo tùy chọn dump.

Dump ban đầu được giữ ở đuôi `.partial` cho tới khi xác minh. Bộ nhận diện trigger đầu tiên không khớp cú pháp version-comment của MariaDB; sau khi kiểm tra đúng bốn lệnh `/*!50003 TRIGGER ... */`, file mới được đổi sang `.sql`. Backup gốc sau khi hoàn tất không bị chỉnh sửa.

## 4. Restore-verify và rehearsal

Clone: `luzzshop_4d6b_restore_4524_1795593181144` (đã xóa đúng tên sau PASS).

Restore comparison với production:

- Danh sách bảng: PASS.
- Row count: PASS.
- Table checksum: PASS.
- DDL: PASS.
- CHECK/UNIQUE/constraints: PASS.
- Foreign keys: PASS.
- Indexes: PASS.
- Triggers: PASS.

Backup chứa 4 DEFINER `root@localhost`. Chỉ bản sao tạm dùng cho restore clone được loại bỏ đúng bốn token DEFINER; audit diff PASS. Backup gốc giữ nguyên SHA-256. Restore principal và option file tạm đã được xóa.

Migration 004 trên clone:

- Thêm `average_weight_g DECIMAL(6,2) NULL`: PASS.
- Không backfill hồ sơ hiện có (`0` row có average): PASS.
- Giữ nguyên row count: PASS.
- Giữ 4 trigger: PASS.
- Checkout migration 003 không đổi: PASS.
- Harness migration UP/DOWN và trigger behavior: **11/11 PASS**.

## 5. Regression/build tại checkpoint

- Backend full tests: **19/19 PASS**.
- Frontend tests: **7/7 PASS**.
- Frontend ESLint: PASS.
- Vite production build: PASS.
- Cảnh báo duy nhất: bundle JS lớn hơn 500 kB; không chặn migration schema.

## 6. Artifact và hash

- Migration UP SHA-256: `921C023A7FF460AAF1138C074B920FC5CBAA985E1C3B31F60EBB05319FAC3FC3`.
- Migration DOWN SHA-256: `A43A54F2632E26C86395145EFE278F1E3E6B190A39878C6AC1F6CF62CD494083`.
- PLAN ONLY runner: `Database/scripts/phase-4e3-migration-004-plan.ps1`.
- Restore harness được mở rộng thêm mode `setup-4e3`; mode lịch sử `setup`/`cleanup` vẫn giữ nguyên.

Working tree hiện có nhiều thay đổi từ các phase Paddle Specs, guest checkout và cấu hình API; không có commit/push được thực hiện. Trước deployment phải khóa đúng artifact/hash nêu trên, không deploy lẫn thay đổi ngoài phạm vi chưa được duyệt.

## 7. GO/NO-GO checklist

| Gate | Kết quả |
|---|---|
| Browser UAT clone | PASS |
| Backend/Frontend regression | PASS |
| Backup mới + SHA-256 | PASS |
| Restore-verify độc lập | PASS |
| Migration 004 rehearsal | PASS |
| Production chưa có migration 004 | PASS |
| Migration hash khóa | PASS |
| Write-freeze và dừng request ghi | PASS |
| Re-run baseline ngay trước DDL | PASS |

## 7.1. Final write-freeze checkpoint

- Session `Sleep` được xác định là MariaDB thread 199, user `codex_user`, host local `localhost:52005`.
- Session không có `trx_id`, `trx_started` hoặc `trx_state`; không có transaction chưa commit.
- Socket local thuộc tiến trình Node PID 5604 của connector công cụ Codex, không phải MySQL Workbench hoặc LuzzShop Backend.
- Tiến trình PID 5604 đã được dừng; không sử dụng lệnh `KILL` phía MariaDB.
- Không còn session khác gắn với `luzzshop` sau khi dừng connector.
- Không có listener ở các cổng ứng dụng 5000, 5104, 5173 hoặc 5174.
- Baseline cuối: 17 bảng, 4 trigger, 0 active InnoDB transaction, 0 other database connection.
- Row count, checksum nội dung từng bảng, DDL SHA-256 từng bảng, constraint/FK/index hash và trigger action hash khớp checkpoint trước write-freeze.
- Vì schema và dữ liệu không thay đổi, backup đã restore-verify được tái sử dụng; không tạo backup mới.
- `average_weight_g` vẫn chưa tồn tại trên production.
- Backup SHA-256 và migration 004 UP SHA-256 vẫn khớp giá trị đã khóa.
- Backend/Frontend deployment source không thay đổi kể từ lượt test PASS; thay đổi trong checkpoint chỉ thuộc script chẩn đoán read-only và tài liệu báo cáo.
- Runner PLAN ONLY PASS và xác nhận `ProductionMutationPerformed: false`.

## 8. Trình tự maintenance window sau phê duyệt

1. Thiết lập maintenance/write-freeze và dừng chính xác dịch vụ có thể ghi `luzzshop`.
2. Xác minh không còn request ghi, transaction hoạt động hoặc thay đổi ngoài dự kiến.
3. Kiểm tra lại backup tồn tại và SHA-256 không đổi.
4. Kiểm tra migration 004 SHA-256 không đổi và `average_weight_g` vẫn chưa tồn tại.
5. Chạy migration 004 UP đúng một lần; dừng ngay nếu có lỗi (MariaDB DDL implicit commit).
6. Kiểm tra cột, CHECK constraints, 4 trigger, row counts và trạng thái dữ liệu.
7. Khởi động Backend/Frontend tương thích; smoke test read-only.
8. Chỉ mở write traffic khi tất cả post-check PASS.

Không tự động chạy DOWN hoặc restore production. Nếu lỗi sau khi đã có mutation v1.1/average, giữ write-freeze và đánh giá thủ công; DOWN có guard để tránh mất dữ liệu average.

## 9. Kết quả triển khai production

- Câu xác nhận production hợp lệ đã được nhận.
- Preflight ngay trước DDL: PASS; 0 session khác, 0 transaction, 0 application listener.
- Migration 004 UP: exit code 0.
- `average_weight_g`: `DECIMAL(6,2) NULL DEFAULT NULL`, đúng vị trí thiết kế.
- Hai CHECK `chk_paddle_specs_average_weight` và `chk_paddle_specs_average_weight_range`: hiện diện.
- Bốn trigger được thay thế đúng policy và đều theo dõi `average_weight_g`.
- 17 bảng và toàn bộ row count cũ giữ nguyên.
- Hai hồ sơ Paddle Specs hiện có giữ `average_weight_g = NULL`; không có backfill hoặc tự VERIFIED.
- FK/index và toàn bộ bảng ngoài `paddle_specs` giữ nguyên; Checkout vẫn có `orders.user_id` nullable và `checkout_token` UNIQUE.
- Thay đổi DDL/checksum chỉ xuất hiện tại `paddle_specs`, constraints và bốn trigger đúng phạm vi migration 004.
- Backend/Frontend tương thích được khởi động lại trên cổng 5000/5173.
- Smoke test read-only: 6/6 PASS — Backend root, Products API, Admin Paddle list/detail, trường average trong detail API và Frontend HTTP.
- Giá trị average của dữ liệu cũ được API trả về là `NULL`.
- Không gọi endpoint ghi trong smoke test; không chạy DOWN, restore, commit hoặc push.

Trạng thái cuối: **Migration 004 và ứng dụng tương thích đang hoạt động; maintenance/write-freeze đã kết thúc sau khi tất cả postflight và smoke test PASS.**
