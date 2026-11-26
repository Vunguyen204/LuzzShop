# LuzzShop — Phase 4D.6B Production Deployment Checkpoint

**Thời điểm:** 25/11/2026 (Asia/Saigon)
**Kết luận:** **DEPLOYMENT PASS — migration 002/003 đã áp dụng và dịch vụ đồng bộ đang chạy**
**Production:** migration database hoàn tất; không tạo dữ liệu smoke test

> Các mục 1–16 ghi lại baseline, blocker và checkpoint trước triển khai. Trạng thái production hiện hành nằm tại mục 17.

## 1. Phạm vi thực tế đã thực hiện

Phase 4D.6B được bắt đầu với quyền chuẩn bị maintenance window, tạo backup mới và restore-verify. Quyền này không bao gồm chạy migration production.

Đã hoàn thành:

- Đọc các báo cáo 4D.3, 4D.5, 4D.6A readiness/remediation/Guest Checkout.
- Audit branch, working tree, Backend/Frontend, migration 002/003 và các script deployment.
- Kiểm tra read-only production và tạo baseline chi tiết.
- Dừng đúng hai tiến trình UAT LuzzShop còn sót ở cổng 5100/5176.
- Xác minh không còn listener LuzzShop ở 5000/5001/5100/5173/5175/5176.
- Xác minh không có transaction InnoDB hoạt động và process list chỉ có chính kết nối audit.
- Tạo backup production mới bằng `mariadb-dump 11.5.2`.
- Thử restore backup mới vào clone độc lập.
- Dừng ngay khi restore thất bại.

Chưa thực hiện vì restore gate FAIL:

- Chưa áp dụng migration 002/003 trên clone restore.
- Chưa chạy Backend/Frontend với clone restore.
- Chưa chạy final rehearsal/UAT của Phase 4D.6B.
- Chưa hoàn thiện/chạy migration runner phối hợp 002 + 003.
- Chưa chạy bất kỳ migration nào trên `luzzshop`.

## 2. Repository audit

- Branch: `develop`.
- HEAD: `5bd8139c5fcf17527bf7513c848f43849579dc1a`.
- Working tree không sạch; có thay đổi Backend/Frontend/Database/docs từ các phase đã kiểm thử nhưng chưa commit.
- HEAD một mình không đại diện release artifact. Trước deployment cần manifest SHA-256 hoặc release commit được phê duyệt.
- Không commit, push, reset hay hoàn tác thay đổi của người dùng.
- `git diff --check` PASS; chỉ có cảnh báo chuyển LF/CRLF.

## 3. Production baseline tại write-freeze

| Thuộc tính | Giá trị |
|---|---|
| Database | `luzzshop` |
| Server | MariaDB `11.5.2-MariaDB` |
| Charset/collation | `utf8mb4` / `utf8mb4_uca1400_ai_ci` |
| Tables | 17/17 InnoDB |
| Trigger policy | migration 001, đúng 4 trigger |
| `orders.user_id` | `INT(11) NOT NULL` |
| Orders / details / variants | 10 / 13 / 84 |
| Paddle Specs | 2 `DRAFT` |
| Paddle sources | 1 `VERIFIED` |
| Routines / events | 0 / 0 |

Baseline đã thu thập:

- Row count của 17 bảng.
- `CHECKSUM TABLE` cho 17 bảng.
- SHA-256 `SHOW CREATE TABLE` cho 17 bảng.
- Constraint, FK và index signature.
- Định nghĩa/hash bốn trigger.
- Phân bố trạng thái Paddle Specs/sources.
- Connection và transaction state.

Một số fingerprint tổng hợp:

- Constraints SHA-256: `d59195cde1cd65de0de547c6437ca15f034e5e3c72ebac1ca6076c3b0f8ebe19`
- Foreign keys SHA-256: `a6d8c68f3b5e22ae1ab7cf68d36bcf9abe0f3f4342068d84ea19de7d1eb1fc1f`
- Indexes SHA-256: `917a0085af057bee303f443c6db5fc2aaa5e4216de2fd0bb8da939f3fefb07c4`

Script read-only mới: `Database/scripts/phase-4d6b-production-baseline.js`.

## 4. Write-freeze

**Kết quả: PASS tại thời điểm backup.**

- Hai listener 5100/5176 là Backend/Frontend clone UAT do lượt kiểm thử trước tạo; đã dừng đúng PID.
- Không dừng MariaDB hoặc ứng dụng không liên quan.
- Sau đó không còn listener tại các cổng LuzzShop đã biết.
- Không có transaction InnoDB đang hoạt động.
- Process list `luzzshop` chỉ thấy chính kết nối audit tại thời điểm kiểm tra.

Hiện không có Backend/Frontend LuzzShop local đang chạy. Nếu hủy/hoãn maintenance window, có thể khởi động lại phiên bản ứng dụng tương thích schema hiện tại (trigger 001 và `orders.user_id NOT NULL`). Không được khởi động Backend Guest Checkout/Paddle v1.1 trỏ production trước migration 002/003.

## 5. Backup production mới

**Kết quả dump: PASS.**

- File: `D:\Hoc\DoAnTotNghiep\backup\LuzzShop\luzzshop_2026-11-25_02-17-58.sql`
- Thời gian: `25/11/2026 02:17:59 +07:00`
- Kích thước: `55,592 bytes`
- SHA-256: `8D9657BE73529D2AD12A1ED7262E385500CDF0E556F5D5ED237A36E71B135007`
- Tool: `C:\Program Files\MariaDB 11.5\bin\mariadb-dump.exe`, version 11.5.2.
- Dump dùng local TCP `127.0.0.1:3306`, client `--skip-ssl`; không đổi TLS server.
- Bao gồm tables/data/triggers/routines/events; kiểm tra cơ bản đạt và `.partial` chỉ được đổi sang `.sql` sau thành công.
- Không ghi đè/xóa backup cũ; log không chứa credential.

Backup file vẫn tồn tại và không bị sửa sau khi tính hash.

## 6. Restore-verify

**Kết quả: FAIL — hard gate.**

Clone dự kiến:

`luzzshop_4d6b_restore_27852_1795548001697`

MariaDB CLI trả:

```text
ERROR 1044 (42000): Access denied for user 'luzzshop_backup'@'127.0.0.1'
to database 'luzzshop_4d6b_restore_27852_1795548001697'
```

Nguyên nhân:

- Option file backup đang dùng tài khoản quyền tối thiểu `luzzshop_backup`.
- Tài khoản này có thể dump `luzzshop`, nhưng không được truy cập database clone tên mới để restore.
- Đây là lỗi quyền đích restore, không phải lỗi cú pháp SQL hoặc bằng chứng backup bị hỏng.
- Tuy vậy, backup chưa được chứng minh restore hoàn chỉnh nên gate bắt buộc vẫn là FAIL.

Script đã tự xóa clone thất bại theo tên an toàn. Không có migration nào được chạy trước lỗi restore.

### 6.1 Restore Permission Recovery ngày 25/11/2026

Sau khi được phê duyệt recovery, quy trình đã giữ nguyên quyền `luzzshop_backup`, tạo một tài khoản restore tạm theo PID và chỉ cấp quyền trên đúng clone. Tài khoản không có quyền trên `luzzshop`, không có global privilege hoặc `GRANT OPTION`. Option file được tạo trong `%TEMP%`, khóa ACL cho đúng Windows principal, không đưa mật khẩu lên command line/log, rồi được xóa cùng tài khoản và clone ở nhánh lỗi.

Lỗi quyền clone ban đầu đã được khắc phục, nhưng restore tiếp tục bị chặn tại trigger đầu tiên:

```text
ERROR 1227 (42000): Access denied; you need (at least one of)
the SET USER privilege(s) for this operation
```

Backup có bốn versioned `DEFINER=root@localhost`:

| Dòng | Trigger |
|---:|---|
| 368 | `trg_paddle_spec_sources_invalidate_after_insert` |
| 394 | `trg_paddle_spec_sources_invalidate_after_update` |
| 437 | `trg_paddle_spec_sources_invalidate_after_delete` |
| 555 | `trg_paddle_specs_invalidate_before_update` |

Kiểm tra tĩnh trước đó dùng pattern neo đầu dòng nên đã bỏ sót `DEFINER` nằm giữa versioned comments. Đây là lỗi precheck, không phải backup bị thay đổi. Hash backup sau recovery vẫn là `8D9657BE73529D2AD12A1ED7262E385500CDF0E556F5D5ED237A36E71B135007`.

Không cấp `SET USER` vì quyền này vượt quá phạm vi restore clone tối thiểu. Restore-verify vẫn **FAIL**; rehearsal tiếp theo không được chạy.

## 7. Phương án khắc phục tiếp theo cần phê duyệt

> Trạng thái lịch sử: phương án dưới đây sau đó đã được phê duyệt và hoàn thành; xem mục 13–16.

Không nên mở rộng quyền của `luzzshop_backup` lên mọi database. Đề xuất một trong hai phương án:

### Phương án khuyến nghị

Tạo **bản sao restore-only** của SQL trong thư mục tạm, không sửa backup gốc:

1. Chỉ loại bỏ đúng bốn token versioned `DEFINER=root@localhost`.
2. Không đổi tên bảng, data, trigger body, FK, index hoặc statement nào khác.
3. Ghi SHA-256 của backup gốc và bản restore-only; kiểm tra diff chỉ có bốn lần loại bỏ.
4. Restore bằng tài khoản tạm chỉ có quyền trên clone. Trigger sẽ nhận definer của restore account.
5. Đối chiếu trigger body/timing/event với production, cho phép khác biệt duy nhất là definer/database name.
6. Xóa bản restore-only, option file và tài khoản tạm sau kiểm thử.

Cách này tránh cấp `SET USER` hoặc quyền toàn cục. Cần phê duyệt riêng trước khi tạo bản sao SQL.

### Phương án thay thế

Người quản trị chạy restore bằng một tài khoản đã có `SET USER`. Phương án này rộng quyền hơn và không được khuyến nghị cho rehearsal tự động.

## 8. Migration hashes

| Migration | SHA-256 |
|---|---|
| 002 UP | `C0BB1A9196DB37B206D8C03C589749092376F55F70C89E37AC4439281E8C87B0` |
| 002 DOWN | `22FC1A65DC292F60513389257783E7C41A36F334D6CFCAEC677BAEF043AB1F69` |
| 003 UP | `BA8782BC3F43F699F3EE1F6EACB9FB0DADE22E6470899A548A5CF971D53AEDE7` |
| 003 DOWN | `87B81719C1633C8A5CAFE5936E28BB69205A818D82EB22BDD55BA48AF55B6248` |

## 9. Checkpoint trạng thái

| Gate | Trạng thái |
|---|---:|
| Write-freeze | **PASS** |
| Backup mới | **PASS** |
| Restore permissions trên clone | **PASS** |
| Temporary account/option cleanup | **PASS** |
| Restore-verify | **PASS — restore-equivalent copy** |
| Migration 002 rehearsal trên clone backup mới | **PASS** |
| Migration 003 rehearsal trên clone backup mới | **PASS** |
| Backend regression Phase 4D.6B | **18/18 PASS** |
| Frontend tests/build Phase 4D.6B | **6/6 PASS; lint/build PASS** |
| Browser UAT Phase 4D.6B | **PASS** |
| Guest Checkout clone backup mới | **PASS** |
| Authenticated Checkout clone backup mới | **PASS** |
| Paddle Specs workflow clone backup mới | **PASS** |
| Migration production | **NOT AUTHORIZED / NOT RUN** |

Kết luận hiện tại: **GO — Ready for Production Migration**. Vẫn phải chờ câu xác nhận production riêng.

## 10. Rollback và trạng thái production

- Chưa có schema/data mutation production nên không cần migration DOWN hoặc database restore.
- Backup mới là artifact dự phòng, chưa dùng để restore production.
- Nếu maintenance bị hủy, chỉ cần giữ production ở schema hiện tại và khởi động lại ứng dụng phiên bản tương thích v1.0.
- Sau migration 002 nhưng trước 003: phải giữ maintenance; kiểm kê trigger thực tế; không rollback tự động do DDL implicit commit.
- Sau guest order: không DOWN 003, không xóa guest order, không tạo user giả; ưu tiên forward-fix.
- Sau mutation Paddle v1.1: không tự DOWN 002; audit từng trạng thái kỹ thuật/Radar và ưu tiên forward-fix.

## 11. File tạo trong lượt này

- `Database/scripts/phase-4d6b-production-baseline.js`
- `Database/tests/phase-4d6b-restore-rehearsal.js`
- `docs/paddle-finder/phase-4d6b-production-deployment-report.md`

Runner 002 hiện hữu đã được audit nhưng chưa được chạy. Việc mở rộng runner phối hợp 002 + 003 được hoãn vì restore-verify FAIL; không nên hoàn thiện execution path khi gate backup/restore chưa đạt.

## 12. Lệnh dự kiến sau khi khắc phục restore credential

Các lệnh dưới đây chỉ là kế hoạch, chưa được chạy:

```powershell
# Restore/rehearsal vào clone an toàn, với option file restore đã được phê duyệt
node Database/tests/phase-4d6b-restore-rehearsal.js setup `
  "D:\Hoc\DoAnTotNghiep\backup\LuzzShop\luzzshop_2026-11-25_02-17-58.sql"

# Chỉ sau khi toàn bộ gate Phase 4D.6B PASS và có xác nhận cuối riêng:
# 1. apply migration 002 to luzzshop
# 2. verify trigger policy 002 + row-count/checksum
# 3. apply migration 003 to luzzshop
# 4. verify orders.user_id nullable + checkout token UNIQUE + FK
```

Không được chạy migration production cho đến khi restore PASS, rehearsal mới PASS và người dùng gửi đúng câu xác nhận được yêu cầu trong đặc tả Phase 4D.6B.

## 13. DEFINER Recovery và final rehearsal — kết quả cuối

### Restore-only copy

- Backup gốc: 55.592 byte; SHA-256 `8D9657BE73529D2AD12A1ED7262E385500CDF0E556F5D5ED237A36E71B135007`.
- Restore-only copy: 55.440 byte; SHA-256 `2697F949DED5377C4E10551B61B2BF0C87C96212FA2A230B6078C8DEFA9E7548`.
- Đã loại bỏ đúng 4 token versioned `DEFINER=root@localhost`, tổng 152 byte.
- Diff audit PASS; ngoài bốn token, nội dung không đổi. Không có `CREATE/DROP DATABASE`, `USE` hoặc database-qualified redirect.
- Restore-only copy và option file đã bị xóa sau restore. Backup gốc không đổi và không bị thay thế.

### Restore và trigger migration 001

- Clone: `luzzshop_4d6b_restore_11728_1795548650179`.
- 17 bảng, DDL, FK, index, row count và `CHECKSUM TABLE` khớp production cutoff.
- Bốn trigger khớp event, timing, table, body, SQL mode và charset/collation; khác biệt metadata definer được phê duyệt.
- Hành vi bốn trigger migration 001: spec UPDATE, source INSERT/UPDATE/DELETE đều PASS trong transaction và đã rollback.
- Restore account chỉ có quyền trên clone, được giữ đến sau trigger test rồi xóa. Không cấp `SET USER`, global privilege hoặc quyền production.

### Migration rehearsal và regression

- Migration 002 → 003 trên clone restore: PASS; row count dữ liệu gốc không đổi.
- Sau 002: đúng bốn trigger policy v1.1.
- Sau 003: `orders.user_id INT(11) NULL`, `checkout_token CHAR(36) NULL UNIQUE`; FK users được giữ.
- Migration harness độc lập: 002 **21/21 PASS**, 003 **12/12 PASS**.
- Backend chạy tuần tự: **18/18 PASS**; riêng order/inventory **9/9 PASS**.
- Frontend: **6/6 PASS**, ESLint PASS, Vite build PASS. Cảnh báo bundle khoảng 503 kB không chặn release.
- Một lượt Backend chạy song song với cả hai migration harness làm ca oversell trả 500; chạy lại tuần tự đúng cấu hình PASS hai lần. Đây là contention của test orchestration, không được dùng làm kết quả gate.

### Browser UAT trên clone restore

- Guest Checkout COD PASS: đơn clone `#16`, `user_id NULL`, Admin hiển thị `Khách vãng lai`.
- Authenticated Checkout COD PASS: đơn clone `#17`, liên kết `Xem đơn hàng của tôi` xuất hiện.
- Hai đơn tạo đúng order detail, stock variant clone giảm từ 10 xuống 8.
- Admin login PASS; Admin Orders hiển thị cả guest/auth; Admin Paddle Specs hiển thị 17 vợt và policy tiếng Việt Specification-first, Radar-optional.
- JWT invalid, phân quyền order, cancel/restock, Paddle confirm không Radar và invalidation được bao phủ bởi Backend integration tests.

### Cleanup và production

- Backend/Frontend UAT đã dừng.
- Clone đã xóa chính xác (`removed: true`).
- Restore account, option file và restore-only SQL đã xóa.
- Production sau cleanup vẫn: 17 bảng; orders 10; order_details 13; variants 84; users 4; 2 specs DRAFT; 1 source VERIFIED; bốn trigger migration 001; `orders.user_id NOT NULL`.
- Production checksums/DDL/FK/index signatures khớp baseline trước backup.

## 14. Migration runner và lệnh production dự kiến

Runner mới: `Database/scripts/phase-4d6b-apply-migrations-002-003.proposed.ps1`.

Runner đã chạy **PLAN ONLY PASS**, chưa chạy `-Execute`. Các gate gồm database identity/version, maintenance, backup/restore, backup hash, migration hashes, release fingerprint, trạng thái 001/003, postflight sau từng migration và row counts. Runner dừng sau lỗi, không tự DOWN/restore; MariaDB DDL được coi là implicit commit.

Release source fingerprint (155 files): `36ED7E9DA7CC419EF8407D030331EA5AD039423EA47AE553A92E40BD9799E9E5`.

Sau khi có xác nhận cuối, lệnh database dự kiến là:

```powershell
& .\Database\scripts\phase-4d6b-apply-migrations-002-003.proposed.ps1 `
  -Execute `
  -MaintenanceConfirmed `
  -BackupRestoreVerified `
  -Confirmation 'APPLY 002 AND 003 TO LUZZSHOP'
```

Runner áp dụng 002, kiểm tra policy/row count, rồi mới áp dụng 003 và kiểm tra nullable/UNIQUE/FK. Sau database PASS vẫn giữ maintenance để khởi động Backend/Frontend đồng bộ và smoke test read-only.

## 15. Rollback và disaster recovery

- Trước mutation v1.1/guest: dừng app, kiểm kê trạng thái DDL; DOWN chỉ sau phê duyệt. Không giả định 002+003 atomic.
- Nếu 002 PASS nhưng 003 FAIL: giữ maintenance, không chạy Backend mới; trigger 002 có thể giữ tạm, đánh giá forward-fix hoặc DOWN 002 có kiểm soát.
- Sau mutation Paddle v1.1: không tự DOWN 002; ưu tiên forward-fix và audit trạng thái VERIFIED/Radar.
- Sau guest order/checkout token: không DOWN 003, không xóa đơn, không tạo user giả; ưu tiên forward-fix.
- Disaster recovery production dùng backup gốc, không dùng restore-only copy. Để khôi phục nguyên metadata `DEFINER=root@localhost`, DBA phải dùng tài khoản được phê duyệt có `SET USER` hoặc tạo sẵn definer phù hợp. Quy trình đó không được thực hiện trong Phase 4D.6B.

## 16. Final checkpoint

> Checkpoint lịch sử trước khi người dùng cấp xác nhận production; kết quả thực thi xem mục 17.

**GO — Ready for Production Migration.** Production chưa được triển khai. Maintenance/write-freeze vẫn duy trì và ứng dụng local đang dừng.

Chỉ tiếp tục khi người dùng gửi đúng câu:

> Tôi xác nhận triển khai migration 002 và 003 trên database luzzshop.

## 17. Production execution — 25/11/2026

Người dùng đã gửi đúng câu xác nhận cuối. Runner production được thực thi với maintenance/write-freeze và restore gate đã xác minh.

### Database

- Migration 002: **PASS**; bốn trigger chuyển từ policy 001 sang policy 002.
- Post-check 002: **PASS**; 17 bảng và row count không đổi.
- Migration 003: **PASS**.
- `orders.user_id`: `INT(11) NULL`.
- `orders.checkout_token`: `CHAR(36) NULL`, UNIQUE.
- FK `orders → users`: được giữ nguyên.
- Constraint count: 77 → 78; index parts: 48 → 49, đúng thay đổi migration 003.
- Orders vẫn 10; order details 13; product variants 84; specs 2; sources 1.
- Không tự chạy DOWN, restore hay seed.

`CHECKSUM TABLE orders` và DDL hash của `orders` thay đổi như dự kiến do thêm cột nullable/UNIQUE; dữ liệu nghiệp vụ không đổi, được xác nhận bằng row count và các bảng liên quan. Mọi bảng ngoài phạm vi giữ checksum/DDL baseline.

### Credential và dịch vụ

- Temporary migration option file đã xóa (`removed: true`).
- Backend tương thích đang chạy tại `127.0.0.1:5000`, kết nối `luzzshop` thành công.
- Frontend đang chạy tại `127.0.0.1:5173`, API base trỏ `127.0.0.1:5000`.
- Không commit/push.

### Smoke test không mutation

- Frontend HTTP: `200`, root mount hợp lệ.
- Public products API: `200`, trả 22 sản phẩm.
- Request checkout với JWT không hợp lệ: `401`, thông báo tiếng Việt; không tạo order.
- Post-smoke production row count không đổi và không có active InnoDB transaction.

### Kết luận cuối

**Production deployment PASS.** Migration 002/003 và ứng dụng đồng bộ đã hoạt động. Không có guest order, Paddle fixture hoặc dữ liệu giả nào được tạo trên production trong smoke test.
