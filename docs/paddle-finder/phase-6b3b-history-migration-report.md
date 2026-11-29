# LuzzShop — Phase 6B.3B Migration 006 và kích hoạt local

Ngày 29/11/2026. **PASS.** Migration 006 UP chạy đúng một lần trên `luzzshop` local, MariaDB 11.5.2. Git HEAD `4cf72bcebc885a0cfbe60ed71c9c991992b4ddee`.

- **Preflight:** Backend và Frontend đã tắt. Event Scheduler OFF, 0 phiên khác trước UP, 20 bảng và 4 trigger. Bảng `recommendation_history` chưa tồn tại. UP khớp SHA-256 đã nghiệm thu `79C04527D91BDC011421D5C04D745DFDB4D32BF0071590124AD08F9A54C650D2`.
- **Backup:** Script BAT hiện có tạo `D:\Hoc\DoAnTotNghiep\backup\LuzzShop\luzzshop_2026-11-29_19-01-52.sql` (70.725 byte). SHA-256 `A1A22BDF1F846CD8B79FB2F8E10A05A2AD382B6B6AA0715B16B504E9B1D9F2C4`. Đã kiểm tra lại hash trước UP. Giữ nguyên file backup.
- **Restore:** PASS trên `luzzshop_4d6b_restore_10676_1795953745929` với tài khoản chỉ có quyền trên clone. Đối chiếu danh sách bảng, số dòng, checksum nội dung, DDL, constraints, FK, indexes và bốn trigger đều khớp. Hai phía có 0 routine và 0 event. Rehearsal chỉ chạy Migration 006 trên clone.
- **Postflight:** 21 bảng và 4 trigger. Bảng mới có 0 dòng. PK, UNIQUE, FK `users.user_id ON DELETE CASCADE`, bốn CHECK (gồm kiểm tra JSON do MariaDB tạo) và indexes khớp với UP trên clone. Cả 20 bảng cũ, bao gồm commerce và Analytics, giữ nguyên DDL, số dòng và checksum. Định nghĩa trigger, constraints, FK và indexes khớp baseline.
- **Smoke read-only:** `GET /api/recommendation-history` trả HTTP 401 cho khách chưa xác thực và HTTP 200, `items: []`, `has_more: false` cho khách hàng đã xác thực. Trang lịch sử hiển thị trạng thái trống. Dùng JWT ngắn hạn của tiến trình smoke localhost và tài khoản khách hiện có.
- **Dọn dẹp:** Đã dừng hai tiến trình smoke, xóa clone và dọn tài khoản/option file restore tạm. Backend và Frontend trở về trạng thái tắt như trước maintenance. Backup được giữ lại.

Giai đoạn này không seed history, chạy DOWN, restore đè database chính, sửa source, gọi AI, commit, push hay deploy.
