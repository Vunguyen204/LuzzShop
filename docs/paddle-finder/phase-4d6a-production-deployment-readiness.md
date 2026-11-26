# Phase 4D.6A — Chuẩn bị triển khai đồng bộ Paddle Specs v1.1

Ngày kiểm tra: 24/11/2026 (Asia/Saigon)
Phạm vi: chuẩn bị và kiểm tra read-only. Không chạy migration 002, không backup/restore mới, không ghi production, không deploy.

## 1. Kết luận

Trạng thái hiện tại: **NO-GO có điều kiện**. Migration 002, Backend v1.1 và Frontend 4D.4 đã đạt rehearsal/UAT, nhưng chưa được phép triển khai vì:

1. Chưa có backup mới sau write-freeze được restore-verify trên clone và attestation khớp production cutoff.
2. Chưa có cơ chế maintenance/route write-block trong ứng dụng; cần chốt cách ngăn mutation trước DDL.
3. Frontend còn 24 file chứa `http://localhost:5000`; chỉ Auth và Paddle hỗ trợ `VITE_API_BASE_URL`. Cần xác nhận kiến trúc production hoặc chuẩn hóa API origin trước GO.
4. Không có payment-online workflow; hệ thống hiện chỉ ghi COD. Không thể tuyên bố payment online PASS.
5. Worktree có các file untracked cũ, trong đó hai script production/restore dựa trên giả định 15 bảng và backup cũ. Không được đưa chúng vào release hoặc chạy.

## 2. Read-only production preflight

Script: `Database/scripts/phase-4d6a-readonly-preflight.js`.

Kết quả ngày 24/11/2026:

- Database: `luzzshop`.
- Server: `11.5.2-MariaDB`.
- Charset/collation: `utf8mb4` / `utf8mb4_uca1400_ai_ci`.
- 17 bảng, toàn bộ InnoDB.
- 4 trigger Paddle đúng tên; classifier xác định `MIGRATION_001`.
- `paddle_specs`: 2 DRAFT.
- `paddle_spec_sources`: 1 VERIFIED.
- Row count production không bị thay đổi bởi preflight.

Baseline row count:

| Bảng | Rows | Bảng | Rows |
|---|---:|---|---:|
| brands | 7 | carts | 0 |
| cart_items | 0 | categories | 6 |
| menus | 6 | news | 0 |
| orders | 10 | order_details | 13 |
| paddle_specs | 2 | paddle_spec_sources | 1 |
| payments | 0 | products | 22 |
| product_images | 0 | product_variants | 84 |
| roles | 2 | users | 4 |
| wishlists | 0 |  |  |

DDL SHA-256 baseline:

- `paddle_specs`: `6387989d161c3a67f11b1c8ad984faefd3de2893ee2b0f26b286395aa991f7c4`
- `paddle_spec_sources`: `72047e0be2aa4e320beea4147bed26aa81950093134beacffecdb4e77ed0049b`

Các hash này là baseline quan sát, không thay thế backup/restore verification.

## 3. Trạng thái repository và release

- Branch: `develop`.
- HEAD: `5bd8139c5fcf17527bf7513c848f43849579dc1a`.
- Không có tracked modification hoặc staged change.
- Các commit Paddle đã tách rõ: DB/migrations, Backend, Frontend, test harness và tài liệu.
- Backend đọc `DB_NAME` từ environment; hiện target là `luzzshop`.
- Backend mặc định port 5000 và không có `/health`, graceful shutdown hoặc maintenance middleware.
- Kết nối DB được kiểm tra bất đồng bộ khi require pool; lỗi DB chỉ log và không buộc process startup thất bại. Vì vậy phải dùng API read smoke, không chỉ dựa vào process đang listen.
- Frontend không có `.env` production trong repository. `VITE_API_BASE_URL` là build-time variable.

Untracked hiện tại:

- Script chuẩn bị mới trong `Database/scripts/`.
- Bốn báo cáo Phase 3A/3B/3B.1/4A chưa tracked.
- `Database/tests/apply-migration-001-production.js`: **không được chạy**; dùng backup 15 bảng cũ và giả định Paddle tables chưa tồn tại.
- `Database/tests/verify-existing-backup.js`: **không được chạy**; dùng backup 18/11 và kiểm tra production phải có 15 bảng.

Hai script cũ trên nằm ngoài Phase 4D.6A và không bị sửa/xóa. Chúng phải bị loại khỏi deployment artifact hoặc được archive/review riêng.

## 4. Backup readiness

Ba backup gần nhất ngày 20/11 có 17 CREATE TABLE, hai bảng Paddle, 4 trigger token và footer hoàn tất. File mới nhất:

- `luzzshop_2026-11-20_02-55-24.sql`
- 55,592 byte
- SHA-256 `6AB162751C74E60C4A2049E63EC9AFEEBE41E3667D0E28D61C1920A87708C797`

Production không có routine/event, nên số definition bằng 0 phù hợp hiện trạng. Tuy nhiên backup này:

- cũ hơn ngày triển khai dự kiến;
- chưa có restore attestation tương ứng;
- không chứng minh row count/schema khớp production tại maintenance cutoff.

Do đó không dùng làm backup pre-migration 002. Phải tạo backup mới sau write-freeze bằng BAT đã được phê duyệt, tính SHA-256 và restore vào clone độc lập.

Restore attestation tối thiểu:

```json
{
  "backupSha256": "UPPERCASE_SHA256",
  "restorePassed": true,
  "tableCount": 17,
  "triggerCount": 4,
  "triggerPolicy": "MIGRATION_001",
  "schemaMatches": true,
  "rowCountsMatch": true
}
```

Không chứa password, token, connection string hoặc nội dung option file.

## 5. API origin và khả năng phát hành Frontend

`authApi.js` và `paddleSpecApi.js` dùng:

```text
VITE_API_BASE_URL || http://localhost:5000
```

Nhưng 24 file frontend vẫn có literal `http://localhost:5000`, gồm product, cart, checkout, order Admin, wishlist, profile, dashboard và ảnh. `adminPaddleSpecsPage` cũng ghép image URL bằng literal này.

Hệ quả:

- Nếu browser người dùng không chạy trên cùng máy Backend, `localhost` trỏ vào máy người dùng và các luồng legacy hỏng.
- Đặt `VITE_API_BASE_URL` chỉ sửa Auth/Paddle, không sửa cart/checkout/order/product/image.
- Nếu production hiện là demo local trên cùng máy, fallback có thể hoạt động nhưng phải ghi rõ là ràng buộc triển khai.

GO cần một trong hai quyết định:

1. Xác nhận production thực sự phục vụ Backend tại `localhost:5000` đối với chính browser chạy Frontend; hoặc
2. Refactor API/image origin tập trung hay dùng reverse-proxy relative URL, build và regression lại trước release.

Không nên phát hành frontend lên domain/máy khác chỉ bằng `VITE_API_BASE_URL` trong trạng thái hiện tại.

## 6. Payment và regression scope

- Checkout chỉ hiển thị COD.
- Backend luôn ghi `payment_method = 'COD'` từ server.
- Không có VNPay/MoMo/PayPal/Stripe route hoặc callback.
- `payments` hiện có 0 row.

Do đó checklist “payment online” là **N/A theo implementation hiện tại**, không phải PASS. Nếu Phase 4D.6B yêu cầu payment online thật, đó là scope mới và là NO-GO cho đến khi có tích hợp/test riêng.

Regression đã có: Backend 15/15, trong đó order/inventory 6/6; Frontend lint, Paddle 3/3 và Vite build PASS tại Phase 4D.5. Trước release phải chạy lại trên đúng commit/artifact được phát hành.

## 7. Script triển khai đã chuẩn bị

### Read-only preflight

```powershell
node Database\scripts\phase-4d6a-readonly-preflight.js
```

Script chỉ SELECT/SHOW, bắt buộc `DB_NAME=luzzshop`, không in credential.

### Migration runner đề xuất

`Database/scripts/phase-4d6b-apply-migration-002.proposed.ps1` mặc định chỉ PLAN. Khi có phê duyệt Phase 4D.6B, câu lệnh dự kiến:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File `
  Database\scripts\phase-4d6b-apply-migration-002.proposed.ps1 `
  -Execute `
  -MaintenanceConfirmed `
  -BackupRestoreVerified `
  -Confirmation "APPLY MIGRATION 002 TO LUZZSHOP" `
  -ExpectedReleaseCommit "<APPROVED_FULL_COMMIT_SHA>" `
  -BackupSql "<ABSOLUTE_PRE_MIGRATION_BACKUP.sql>" `
  -RestoreAttestationJson "<ABSOLUTE_RESTORE_ATTESTATION.json>"
```

Runner kiểm tra và dừng khi lỗi:

- exact confirmation và hai approval switches;
- release commit và worktree Backend/Frontend/migrations sạch;
- migration UP SHA-256 phải bằng `C0BB1A9196DB37B206D8C03C589749092376F55F70C89E37AC4439281E8C87B0`;
- backup hash khớp restore attestation;
- restore PASS, 17 bảng, 4 trigger, schema/row count khớp, policy 001;
- preflight production đúng MariaDB/schema/policy 001;
- MariaDB CLI exit code 0;
- postflight policy 002, row count và Paddle table DDL không đổi.

Nếu migration lỗi/partial, runner dừng và không tự chạy DOWN hoặc DROP trigger.

## 8. Maintenance-window runbook

### A. Trước cửa sổ

1. Chốt full commit SHA và build artifact; loại script stale/untracked khỏi artifact.
2. Chạy lại migration harness, Backend tests, Frontend lint/test/build trên artifact.
3. Chốt frontend API topology; giải quyết localhost risk hoặc xác nhận local-only deployment.
4. Chuẩn bị Backend v1.1 và Frontend 4D.4 artifact nhưng chưa kết nối/serve production.
5. Chuẩn bị artifact Backend/Frontend trước release để rollback.
6. Chọn maintenance mechanism:
   - ưu tiên reverse proxy trả 503 cho mutation/Admin Paddle routes;
   - nếu không có proxy, dừng toàn bộ Backend trong cửa sổ;
   - không chỉ dựa vào thông báo UI.
7. Chốt người GO/NO-GO và người có quyền DB/deployment.

### B. Bắt đầu maintenance

1. Bật maintenance/write freeze và xác nhận request ghi không qua được.
2. Ghi timestamp cutoff; chụp read-only preflight và row counts.
3. Xác nhận không có backup task khác đang chạy.
4. Tạo backup production mới bằng `mariadb-dump` 11.5.2; không ghi credential vào command/log.
5. Tính SHA-256 và kiểm tra tĩnh 17 bảng/4 trigger/footer.
6. Restore vào clone guard-name; so sánh schema, FK/CHECK/index, trigger và row count.
7. Tạo restore attestation. Nếu bất kỳ mục nào FAIL: NO-GO, giữ migration 001.

### C. Database deployment

1. Chạy lại read-only preflight: phải là `MIGRATION_001`.
2. Chạy migration runner đúng một lần.
3. Nếu lỗi: dừng, ghi nhận trigger thực tế, không chạy lại mù và không auto-DOWN.
4. Postflight phải là `MIGRATION_002`, 17 bảng, row count/DDL không đổi.

### D. Application deployment

1. Trong khi maintenance vẫn bật, khởi động một Backend v1.1 instance với secret store/environment production.
2. Không ghi secret vào shell history/log. Không khởi động Backend v1.1 trước khi postflight policy 002 PASS.
3. Kiểm tra root endpoint và GET Admin Paddle list/detail bằng credential kiểm thử được cấp; process listen không đủ chứng minh DB khỏe.
4. Phát hành Frontend 4D.4 từ artifact đã build với API origin đã phê duyệt.
5. Xóa cache/CDN theo quy trình nền tảng nếu có; xác nhận đúng asset hash/version.

### E. Smoke test

Read-only, không phá hủy:

- Admin login và GET danh sách/detail Paddle Specs.
- Hiển thị 2 hồ sơ DRAFT, 1 nguồn VERIFIED đúng baseline.
- NULL hiển thị “Chưa có dữ liệu”; không thành 0/50.
- GET products/variants/stock, orders list/detail theo quyền.
- Mở cart và checkout UI nhưng không submit order.
- Kiểm tra console/network không gọi sai origin.

Transactional smoke chỉ khi có phê duyệt riêng cho production mutation:

- Dùng SKU, account và order test được chỉ định trước.
- Ghi inventory trước; tạo COD order; xác minh giá từ DB và tồn kho giảm đúng; hủy order; tồn kho hoàn đúng một lần.
- Không “xóa sạch” order test trái nghiệp vụ; đánh dấu/audit theo chính sách.
- Payment online không thực hiện vì hệ thống chưa có tích hợp.

### F. Mở lại traffic

Chỉ mở khi migration, Backend, Frontend, read-only smoke và mọi transactional smoke được phê duyệt đều PASS; log không có 5xx/SQL/secret leakage. Theo dõi 4xx/5xx, DB connection, order/inventory và Paddle invalidation sau mở traffic.

## 9. Rollback

### Trường hợp 1 — Chưa có mutation v1.1

1. Giữ maintenance/write freeze.
2. Xác minh chưa có mutation kể từ deploy cutoff bằng access/app logs và timestamps.
3. Nếu migration 002 hoàn tất nhưng application release lỗi, ưu tiên sửa artifact. Nếu cần rollback DB, phải có phê duyệt riêng để chạy DOWN.
4. Chạy DOWN một lần, kiểm tra policy 001, DDL/row counts; deploy Backend/Frontend cũ.
5. Nếu migration UP chỉ chạy một phần, không chạy DOWN mù; inventory trigger thực tế và repair có kiểm soát.

### Trường hợp 2 — Đã có mutation v1.1

1. Không chạy DOWN tự động và không restore toàn database; restore sẽ làm mất order/user/inventory phát sinh sau backup.
2. Chặn mutation Paddle, giữ các phần khác nếu tách route an toàn.
3. Ưu tiên forward-fix với trigger 002 và Backend v1.1.
4. Export riêng hai bảng Paddle, trigger hiện tại và log/timestamp thay đổi.
5. Audit hồ sơ VERIFIED không Radar, rubric v1.1 và nguồn thay đổi.
6. Chỉ sau quyết định nghiệp vụ mới cân nhắc Backend cũ + trigger 001 hoặc data reconciliation thủ công.
7. Frontend có thể rollback độc lập nếu contract đọc vẫn tương thích, nhưng phải khóa các action ghi không tương thích.

## 10. GO/NO-GO checklist

### GO bắt buộc

- [ ] Release commit đầy đủ được phê duyệt; worktree/artifact sạch và reproducible.
- [ ] Không chứa hai script stale 15-table trong deployment artifact.
- [ ] Backend tests, migration 002 harness, Frontend lint/test/build PASS lại.
- [ ] Maintenance/write-freeze mechanism đã được diễn tập.
- [ ] Backup mới sau freeze, hash ghi nhận, không chứa credential.
- [ ] Restore clone PASS: 17 bảng, 4 trigger 001, schema và row count khớp.
- [ ] Production preflight ngay trước DDL là MariaDB 11.5.2 / `luzzshop` / migration 001.
- [ ] API origin production được xác nhận cho toàn bộ legacy flows, không chỉ Auth/Paddle.
- [ ] Backend v1.1 và Frontend 4D.4 artifacts sẵn sàng triển khai liên tiếp.
- [ ] Rollback artifact và người ra quyết định có mặt.
- [ ] Payment online được đánh dấu N/A hoặc scope riêng, không tự nhận PASS.

### NO-GO ngay lập tức

- Backup/restore/hash/schema/row count không khớp.
- Không chặn được request ghi.
- Trigger state là MIXED/UNKNOWN hoặc đã là 002 ngoài kế hoạch.
- Migration hash/release commit khác bản phê duyệt.
- Frontend production topology không tương thích literal localhost.
- Backend v1.1 có nguy cơ serve với trigger 001.
- Không có artifact rollback/forward-fix hoặc người phê duyệt.
- Bất kỳ secret/token/password xuất hiện trong log hay command line.

## 11. File tạo trong Phase 4D.6A

- `Database/scripts/phase-4d6a-readonly-preflight.js`
- `Database/scripts/phase-4d6b-apply-migration-002.proposed.ps1`
- `docs/paddle-finder/phase-4d6a-production-deployment-readiness.md`

BAT backup đề xuất từ Phase 4D.6A.1 vẫn ở trạng thái chưa kích hoạt. Không script triển khai nào được chạy trong phase này.
