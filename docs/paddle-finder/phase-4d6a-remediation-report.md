# LuzzShop — Phase 4D.6A Remediation Report

Ngày kiểm tra: 24/11/2026 (Asia/Saigon)
Phạm vi: chuẩn hóa cấu hình API, bảo vệ script lịch sử, regression/UAT trên clone, và chuẩn bị Phase 4D.6B.
Production: `luzzshop` — chỉ kiểm tra read-only, không chạy migration 002 và không ghi dữ liệu.

## 1. Executive summary

Các điều kiện kỹ thuật trực tiếp của Paddle Specs v1.1 đã được xử lý và kiểm chứng:

- Frontend không còn hardcode URL runtime; API và static asset dùng `VITE_API_BASE_URL` qua một module tập trung.
- Cổng mặc định 5000 và cổng tùy chỉnh 5100 đều build/chạy đúng; browser UAT xác nhận API và ảnh đều đi qua cổng tùy chỉnh.
- Hai script Phase 3 cũ được giữ lại nhưng đã có guard chặn tuyệt đối database `luzzshop` hiện tại.
- Frontend 6/6 test PASS; Backend 15/15 test PASS; migration 002 UP/DOWN 21/21 PASS.
- Browser UAT trên clone xác nhận luồng Paddle Specs specification-first, Radar-optional, COD có đăng nhập, lịch sử đơn hàng, hủy đơn và hoàn tồn.
- Clone UAT đã được xóa; các dịch vụ UAT đã dừng; production vẫn giữ nguyên 17 bảng và trigger migration 001.

Tuy nhiên, regression trên bản clone production phát hiện một mâu thuẫn có sẵn trong luồng checkout khách vãng lai: route tạo đơn dùng `optionalAuthenticate` và test fixture cho phép `orders.user_id = NULL`, trong khi schema production khai báo `orders.user_id NOT NULL`. Vì vậy checkout không đăng nhập trả HTTP 500; checkout có đăng nhập PASS. Đây không phải lỗi do Paddle Specs nhưng là lỗi nghiệp vụ hiện hữu và cần quyết định rõ có hỗ trợ guest checkout hay bắt buộc đăng nhập trước khi Phase 4D.6B.

**Kết luận hiện tại: NO-GO cho Phase 4D.6B cho đến khi xử lý hoặc phê duyệt chính sách checkout khách vãng lai.** Sau khi đóng điểm này, trạng thái có thể chuyển thành CONDITIONAL GO và chỉ còn các gate bắt buộc trong maintenance window.

## 2. Danh sách file thay đổi

### Tạo mới

- `Frontend/src/config/api.js`
- `Frontend/.env.example`
- `Frontend/test/apiConfig.test.js`
- `Database/tests/phase-4d6a-clone-diagnostics.js`
- `docs/paddle-finder/phase-4d6a-remediation-report.md`

### Chỉnh sửa Frontend

- `Frontend/package.json`
- `Frontend/src/api/authApi.js`
- `Frontend/src/api/paddleSpecApi.js`
- `Frontend/src/api/productApi.js`
- `Frontend/src/components/categorySection/index.jsx`
- `Frontend/src/components/footer/index.jsx`
- `Frontend/src/components/header/index.jsx`
- `Frontend/src/components/productCard/index.jsx`
- `Frontend/src/components/productSection/index.jsx`
- `Frontend/src/pages/adminBrandPage/index.jsx`
- `Frontend/src/pages/adminCategoryPage/index.jsx`
- `Frontend/src/pages/adminDashBoardPage/index.jsx`
- `Frontend/src/pages/adminMenuPage/index.jsx`
- `Frontend/src/pages/adminOrderPage/index.jsx`
- `Frontend/src/pages/adminPaddleSpecsPage/index.jsx`
- `Frontend/src/pages/adminProductPage/index.jsx`
- `Frontend/src/pages/adminUserPage/index.jsx`
- `Frontend/src/pages/adminVariantPage/index.jsx`
- `Frontend/src/pages/cartPage/index.jsx`
- `Frontend/src/pages/checkOutPage/index.jsx`
- `Frontend/src/pages/productDetailPage/index.jsx`
- `Frontend/src/pages/productPage/index.jsx`
- `Frontend/src/pages/profilePage/index.jsx`
- `Frontend/src/pages/saleOffPage/index.jsx`
- `Frontend/src/pages/wishListPage/index.jsx`

### Bảo vệ script lịch sử

- `Database/tests/apply-migration-001-production.js`
- `Database/tests/verify-existing-backup.js`

Không sửa Backend nghiệp vụ, migration 002 hay schema production trong remediation này.

## 3. Audit API hardcode trước và sau

Trước remediation có 24 file Frontend chứa `http://localhost:5000` hoặc tự ghép URL API/static asset. Sau remediation:

- Không còn URL port 5000 tại các điểm gọi runtime trong `Frontend/src`.
- Ba kết quả tìm kiếm còn lại là chủ ý: default trong `config/api.js`, expectation trong unit test, và ví dụ cấu hình `.env.example`.
- Browser network trên cổng tùy chỉnh ghi nhận API/ảnh qua `http://127.0.0.1:5100`; không có request runtime quay về port 5000.
- JWT, Authorization header, multipart payload và xử lý lỗi hiện hữu được giữ nguyên.

## 4. Cấu hình API tập trung

`Frontend/src/config/api.js` cung cấp:

- `DEFAULT_API_BASE_URL`: `http://localhost:5000` để tương thích local hiện tại.
- `normalizeApiBaseUrl()`: bỏ slash cuối và `/api` cuối nếu người dùng nhập biến môi trường dạng `.../api/`.
- `apiUrl()`: ghép endpoint an toàn, không lặp `/api` hoặc slash.
- `assetUrl()`: ghép đường dẫn upload/static từ Backend, đồng thời giữ nguyên URL tuyệt đối, `data:` và `blob:`.

Ví dụ:

```env
VITE_API_BASE_URL=http://localhost:5000
```

Cấu hình custom đã kiểm tra: `VITE_API_BASE_URL=http://127.0.0.1:5100/api/`.

## 5. Bảo vệ script legacy

### `apply-migration-001-production.js`

- Đánh dấu rõ legacy/historical Phase 3C.
- Chặn tuyệt đối nếu `DB_NAME=luzzshop`.
- Chỉ chấp nhận clone có prefix `luzzshop_legacy_phase3c_`.
- Yêu cầu confirmation env chính xác trước khi replay migration 001.

### `verify-existing-backup.js`

- Đánh dấu rõ legacy/historical Phase 3B.
- Chặn tuyệt đối production.
- Chỉ chấp nhận reference clone có prefix `luzzshop_legacy_phase3b_reference_`.
- Yêu cầu confirmation env chính xác.

Audit bổ sung chỉ tìm thấy giả định 15 bảng trong chính hai script lịch sử này. Chúng được giữ lại để tái hiện giai đoạn cũ và không được dùng cho schema 17 bảng hiện tại.

## 6. Kết quả kiểm thử Frontend

| Kiểm thử | Kết quả |
|---|---:|
| ESLint toàn Frontend | PASS |
| Unit test API config + Paddle UI | 6/6 PASS |
| Vite build với default port 5000 | PASS |
| Vite build với custom API port 5100 | PASS |
| `git diff --check` | PASS; chỉ có cảnh báo dự kiến LF/CRLF |
| Radar NULL giữ NULL, không đổi thành 0/50 | PASS |
| Nhãn/tooltip tiếng Việt | PASS |

Build có warning chunk JavaScript khoảng 501.55 kB, không phải lỗi build và không phải blocker chức năng; code splitting là cải tiến hiệu năng hậu kỳ.

## 7. Kết quả kiểm thử Backend

| Nhóm | Kết quả |
|---|---:|
| Toàn bộ Backend test | 15/15 PASS |
| Order/inventory/COD test fixture | 6/6 PASS |
| Paddle Specs v1.1 | 9/9 PASS |
| Auth/Admin authorization | PASS |
| Không lộ SQL ở lỗi validation | PASS |
| Migration 002 UP/DOWN trên clone | 21/21 PASS |

Lưu ý: test guest COD dùng test schema cho phép `orders.user_id NULL`; nó chưa phản ánh constraint `NOT NULL` của production clone. Đây là lý do unit test PASS nhưng browser guest checkout FAIL.

## 8. Browser smoke test

Môi trường thực tế đã dùng:

- Database clone: `luzzshop_4d5_uat_8968_1795530126328`.
- Backend v1.1: `127.0.0.1:5100`.
- Frontend 4D.4 + remediation: `127.0.0.1:5176`.
- Clone đã áp dụng migration 002; dữ liệu test chỉ tồn tại trong clone.

Kết quả:

| Màn hình/luồng | Kết quả |
|---|---:|
| Trang chủ, danh sách, chi tiết sản phẩm | PASS |
| Tìm kiếm sản phẩm | PASS |
| Ảnh sản phẩm qua custom API base | PASS |
| Đăng nhập khách hàng/Admin | PASS |
| Giỏ hàng và cập nhật số lượng/tổng tiền | PASS |
| Checkout COD có đăng nhập | PASS |
| Lịch sử và hủy đơn khách hàng | PASS |
| Admin Dashboard | PASS |
| Quản lý sản phẩm/tồn kho | PASS |
| Quản lý đơn hàng | PASS |
| Admin Paddle Specs | PASS |
| Checkout không đăng nhập | FAIL — xem mục 12 |
| Payment Online | NOT APPLICABLE |

## 9. Kết quả checkout COD

Luồng có đăng nhập trên clone:

- Giỏ hàng hiển thị đúng sản phẩm, giá server và số lượng.
- POST tạo đơn thành công; đơn #16 có một `order_details`, `payment_method=COD`, tổng 4.700.000đ.
- Tồn kho biến thể giảm khi tạo đơn.
- Đơn xuất hiện trong lịch sử khách hàng và Admin Orders.
- Hủy đơn thành công; trạng thái `Cancelled`; tồn kho phục hồi đúng từ 9 lên 10.
- Bảng `payments` không tạo record cho COD theo nghiệp vụ hiện tại; dữ liệu thanh toán COD nằm ở `orders.payment_method`.

Không đăng nhập: API cố ghi `user_id=NULL` vào cột `NOT NULL`, transaction rollback và trả lỗi tổng quát; không tạo đơn và không thay đổi tồn kho.

## 10. Kết quả Paddle Specs

Browser UAT đã thực hiện thật trên clone:

1. Tạo hồ sơ DRAFT cho product 8.
2. Nhập thông số cơ bản/cấu tạo; để `balance_point_mm`, `swing_weight`, `twist_weight` và 6/6 Radar là NULL.
3. Thêm nguồn nhà sản xuất clone-only, chọn chính xác các field được hỗ trợ.
4. Xác minh nguồn.
5. Gọi luồng UI `Xác nhận thông số` (`POST /confirm`).
6. Hồ sơ thành VERIFIED kỹ thuật; evidence coverage 100%; recommendation eligible và Finder ready; Radar UNSCORED 0/6.
7. Sửa technical fact: trạng thái bị invalidation sang `IN_REVIEW`/Chờ xác minh.
8. Xác nhận lại thành công.
9. Từ chối nguồn kỹ thuật: xác minh bị invalidation lần nữa.

Migration harness cũng xác nhận Radar-only edit/source insert/update/delete không hủy technical VERIFIED, và DOWN phục hồi đúng policy trigger 001.

## 11. Các điều kiện NO-GO đã xử lý

- Đã xóa hardcode runtime port 5000.
- Đã chứng minh default/custom API base đều hoạt động.
- Đã bảo vệ script giả định schema 15 bảng.
- Đã rehearsal migration 002 UP/DOWN và kiểm tra tương thích rubric v1.0.
- Đã UAT trực tiếp `/confirm`, invalidation technical/source và Radar optional.
- Đã xác minh COD authenticated, order detail, inventory, history và cancellation.
- Đã kiểm tra script deploy ở PLAN ONLY và cú pháp PowerShell.
- Đã xác nhận SHA-256 migration 002.
- Đã dừng dịch vụ UAT và xóa đúng clone do lượt kiểm thử tạo.

## 12. Vấn đề chưa xử lý

### High — mâu thuẫn guest checkout với schema production

- API hiện dùng `optionalAuthenticate` và Backend test khẳng định guest order là hành vi mong muốn.
- Schema thật có `orders.user_id NOT NULL` cùng FK tới users.
- Kết quả: browser guest checkout HTTP 500, dù transaction rollback an toàn.

Không sửa tự động vì cả hai phương án đều thay đổi quyết định nghiệp vụ/schema ngoài migration 002:

1. Hỗ trợ guest checkout: tạo migration riêng cho phép `orders.user_id NULL`, cập nhật test dùng schema production-like.
2. Bắt buộc đăng nhập: đổi route sang `authenticate`, bảo vệ/redirect trang checkout và cập nhật test/UX.

Chủ dự án cần chọn một phương án trước Phase 4D.6B.

### Low — bundle size

Vite cảnh báo chunk >500 kB. Không ảnh hưởng tính đúng đắn; có thể xử lý bằng lazy routes/code splitting sau release.

## 13. Điều kiện chỉ thực hiện trong Phase 4D.6B

- Phê duyệt chính sách guest checkout và hoàn tất fix/retest.
- Xác nhận working tree/release artifact cuối cùng bằng manifest hash hoặc release commit đã phê duyệt.
- Dừng Backend và mọi tiến trình có khả năng ghi; kiểm tra connection/transaction.
- Tạo backup production mới sau write-freeze.
- Restore backup vào clone độc lập và đối chiếu schema, 17 row counts, 4 trigger và hash backup.
- Chạy preflight ngay trước migration; phải còn migration 001.
- Áp dụng migration 002 đúng một lần.
- Khởi động đồng bộ Backend v1.1 và phát hành Frontend 4D.4 + remediation.
- Smoke test không phá hủy; chỉ mở ghi lại khi mọi gate PASS.

## 14. Kế hoạch backup và restore

1. Dừng Backend/local writers và xác nhận không có connection ghi ngoài dự kiến.
2. Chạy BAT backup đã được phê duyệt với option file nằm ngoài repository.
3. BAT phải tạo `.partial`, kiểm tra exit code/17 bảng/trigger/dump completion rồi mới đổi thành `.sql`.
4. Tính SHA-256 file SQL; không sửa file sau khi hash.
5. Tạo clone tên mới, tuyệt đối không phải `luzzshop`.
6. Restore bằng MariaDB CLI 11.5.2 local; đối chiếu schema, row counts, trigger migration 001.
7. Tạo restore attestation JSON chứa hash, 17 bảng, 4 trigger, schema/row-count match và `MIGRATION_001`.
8. Nếu bất kỳ bước nào FAIL: dừng, không chạy migration 002.

## 15. Kế hoạch triển khai và rollback

Trình tự deploy đề xuất:

1. Write-freeze bằng cách dừng Backend (phù hợp môi trường local).
2. Backup + restore verification.
3. Chạy `phase-4d6a-readonly-preflight.js`.
4. Chạy script deploy với toàn bộ gate/confirmation đã phê duyệt.
5. Khởi động Backend v1.1 với `DB_NAME=luzzshop` chỉ sau khi migration 002 PASS.
6. Build/phát hành Frontend với `VITE_API_BASE_URL` đúng Backend.
7. Smoke test Paddle read-only, auth, products, orders và COD theo kế hoạch đã duyệt.
8. Mở lại ghi.

Rollback:

- **Chưa có mutation v1.1:** có thể dừng app, đánh giá và chạy DOWN có kiểm soát, sau đó quay Backend/Frontend tương thích v1.0.
- **Đã có mutation v1.1:** không tự chạy DOWN. Dừng ghi, đánh giá các xác nhận/Radar/source phát sinh; ưu tiên forward-fix. Restore backup chỉ khi chấp nhận mất toàn bộ mutation sau cutoff.
- Script không tự động rollback/drop khi migration thất bại một phần; phải ghi nhận trạng thái thực tế và dừng.

## 16. Checklist GO/NO-GO

### Gate remediation

- [x] API base tập trung; default/custom port PASS.
- [x] Legacy scripts chặn production.
- [x] Frontend 6/6 và Backend 15/15 PASS.
- [x] Migration 002 21/21 PASS trên clone và cleanup PASS.
- [x] Browser Paddle UAT PASS.
- [x] COD authenticated/inventory/history/cancel PASS.
- [ ] Quyết định và sửa guest checkout/schema mismatch.

### Gate maintenance window

- [ ] Release commit hoặc manifest hash được phê duyệt; working tree triển khai sạch.
- [ ] Backend/writers đã dừng; không có transaction ngoài dự kiến.
- [ ] Backup mới PASS và restore attestation PASS.
- [ ] Preflight đúng `luzzshop`, MariaDB 11.5.2, 17 InnoDB tables, migration 001.
- [ ] Migration hash khớp và migration 002 áp dụng đúng một lần.
- [ ] Backend/Frontend đồng bộ đã khởi động.
- [ ] Smoke test hậu triển khai PASS.

## 17. Xác nhận production không bị thay đổi

Preflight read-only cuối lượt kiểm tra:

- Database: `luzzshop`; MariaDB `11.5.2-MariaDB`.
- Collation: `utf8mb4_uca1400_ai_ci`; 17/17 bảng InnoDB.
- Row counts giữ baseline: products 22, variants 84, orders 10, order_details 13, users 4.
- Paddle: 2 specs DRAFT, 1 source VERIFIED.
- Trigger policy: migration 001, đúng 4 trigger.
- Không có routine/event.
- Process list tại thời điểm kiểm tra chỉ thấy chính read-only audit connection; không phát hiện writer bất thường.

Không chạy migration 002, không backup production, không seed, không sửa hồ sơ thật. Clone UAT đã xóa và production counts không nhận mutation UAT.

## 18. Payment Online roadmap

Payment Online vẫn nằm trong roadmap tương lai và không bị loại bỏ. Release hiện tại chỉ hỗ trợ COD; không đổi bảng/route payment để chuẩn bị trước, và Payment Online smoke test được ghi đúng là **NOT APPLICABLE**, không phải PASS hay NO-GO của Paddle Specs.

## 19. Kết luận

**NO-GO có một blocker nghiệp vụ/schema độc lập với Paddle Specs:** guest checkout không tương thích constraint `orders.user_id NOT NULL` của database thật. Không được chuyển sang Phase 4D.6B cho đến khi chủ dự án chọn hỗ trợ guest hay bắt buộc đăng nhập và bản sửa tương ứng vượt regression/browser test.

Sau khi blocker này đóng, toàn bộ điều kiện Paddle Specs/Frontend config/script safety của remediation đã đạt; khi đó có thể đánh giá **CONDITIONAL GO**, với backup mới + restore verification + write-freeze vẫn là gate bắt buộc của maintenance window.

### Dấu vân tay deployment đã kiểm tra

- Migration 002 UP SHA-256: `C0BB1A9196DB37B206D8C03C589749092376F55F70C89E37AC4439281E8C87B0`
- Migration 002 DOWN SHA-256: `22FC1A65DC292F60513389257783E7C41A36F334D6CFCAEC677BAEF043AB1F69`
- Source baseline tại thời điểm audit: branch `develop`, HEAD `5bd8139c5fcf17527bf7513c848f43849579dc1a`.
- HEAD không đại diện đầy đủ release vì working tree còn thay đổi chưa commit. Trước 4D.6B cần release commit được phê duyệt hoặc manifest SHA-256 cho toàn bộ artifact triển khai; không dùng riêng HEAD cũ làm bằng chứng toàn vẹn.
