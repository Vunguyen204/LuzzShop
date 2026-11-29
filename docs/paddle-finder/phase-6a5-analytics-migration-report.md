# LuzzShop — Phase 6A.5 Migration 005 và kích hoạt local

Ngày 29/11/2026. Kết luận **PASS**. Migration 005 UP đã áp dụng đúng một lần trên database local `luzzshop`, MariaDB 11.5.2, tại Git HEAD `978f47fcd821f1b0f296c803ee566d2c5f89688a`.

## Backup và preflight

- Backend/Frontend đã tắt trước maintenance. Phiên Sleep còn lại được xác định là connector MySQL local và không có transaction mở. Đã dừng đúng connector. Event Scheduler ở trạng thái OFF. Ngay trước UP, MariaDB ghi nhận 0 phiên khác.
- Script của tác vụ Backup LuzzerShop tạo `D:\Hoc\DoAnTotNghiep\backup\LuzzShop\luzzshop_2026-11-29_18-34-53.sql` (64.820 byte), SHA-256 `86FAC4D195C6638FABB10842DF4AB22E7092CE26BB3CA0EEC4C6B73347C145E4`. Backup gốc được giữ nguyên.
- Restore PASS trên clone `luzzshop_4d6b_restore_31908_1795952105396`. Đối chiếu 17 bảng, row count và checksum nội dung từng bảng, DDL, constraints, FK, indexes và định nghĩa bốn trigger đều khớp. Hai phía có 0 routine và 0 event. Dùng xác thực tạm của restore harness và bản SQL restore riêng cho DEFINER. Chế độ chạy lần này dừng sau bước xác minh restore, bỏ qua rehearsal migration cũ.
- Đã kiểm tra lại checksum backup, identity, trạng thái chưa có Analytics và baseline ngay trước UP. SHA-256 của UP là `57646E1A27ED4DF89FEE6B3E6CFA4B26758194FC5E2499D0C208486F0524FA05`.

## Migration, postflight và smoke

- UP tạo đúng `recommendation_analytics_runs`, `recommendation_analytics_results` và `recommendation_analytics_clicks`. Đối chiếu với cùng UP trên clone xác nhận DDL, kiểu dữ liệu, CHECK, UNIQUE, FK, chỉ mục, engine và collation khớp.
- Sau UP có 20 bảng và 4 trigger. Tất cả 17 bảng cũ giữ nguyên DDL, số dòng và checksum nội dung. Ba bảng Analytics đều có 0 dòng.
- Smoke read-only qua Backend localhost và trình duyệt PASS. `GET /api/admin/recommendation-analytics` trả HTTP 200, tất cả totals bằng 0. Trang `/admin/recommendation-analytics` hiển thị KPI 0 và trạng thái trống.
- Đã dừng hai tiến trình smoke và xóa đúng clone cùng tài nguyên restore tạm. Giữ backup. Backend/Frontend trở về trạng thái tắt như lúc bắt đầu. Phiên MySQL connector đã đóng trong maintenance.

Ứng dụng có thể chạy local với schema mới. Không seed dữ liệu, chạy DOWN, restore đè database chính, đổi source, commit, push hoặc deploy hosting.
