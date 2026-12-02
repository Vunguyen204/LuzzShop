# Phase 7.1A — Dependency Security Remediation

Ngày thực hiện: **02/12/2026**. Branch `develop`, baseline HEAD `eca539576a38b00bb20a8b9afc458e8b8adea691`. Phạm vi chỉ dependency security; không migration, không ghi database chính, không sửa nghiệp vụ/UI, không gọi AI provider.

## 1. Kết luận

**CONDITIONAL PASS.** Tất cả production advisory critical/high có bản vá tương thích đã được xử lý. Backend giảm từ **6 xuống 2 advisory moderate**, Frontend từ **7 xuống 0**, root giữ **0**. Hai mục còn lại là cùng chuỗi `exceljs 4.4.0 → uuid 8.3.2`; npm không cung cấp phương án vá tương thích, chỉ đề xuất downgrade major ExcelJS. Đường LuzzShop không gọi UUID v3/v5/v6 với buffer nên khả năng khai thác thực tế thấp, nhưng cần tiếp tục theo dõi upstream.

## 2. Assessment trước remediation

Audit chạy bằng Node `22.12.0`, npm `10.9.0`, lệnh `npm audit --omit=dev --json` riêng cho từng package root. Lần đầu bị sandbox chặn kết nối registry; lần chạy được cấp quyền mạng thành công, không retry thêm.

| Root | Kết quả trước | Dependency / loại | Khả năng ảnh hưởng thực tế |
|---|---:|---|---|
| Backend | 1 critical, 1 high, 4 moderate | `proxy-addr` transitive qua Express; `body-parser`, `qs` transitive; `mysql2` direct; `exceljs` direct → `uuid` transitive | `body-parser` nằm trên `express.json()` toàn ứng dụng, có bề mặt DoS từ request nén. `proxy-addr` chỉ phát huy khi tin proxy/subnet; ứng dụng không cấu hình `trust proxy`, nhưng vẫn phải vá trước triển khai. `mysql2` advisory nằm ở compressed protocol; cấu hình hiện không bật compression. `qs` nằm trong parser/query stack. Excel import dùng ExcelJS nhưng không đưa buffer do người dùng kiểm soát vào UUID v3/v5/v6. |
| Frontend | 6 high, 1 moderate | `axios` direct; `react-router-dom` direct → `react-router`; `sass` direct → `immutable`, `source-map-js`; Axios kéo `follow-redirects`, `form-data` | Axios dùng cho HTTP client và upload FormData; Router xử lý điều hướng. Nhiều advisory SSR/RSC/Node adapter không đi đúng đường SPA client hiện tại, nhưng bản vá cùng major có sẵn. Sass dependencies chủ yếu build-time, vẫn xuất hiện trong production tree do Sass đang khai báo ở `dependencies`. |
| Root | 0 | `bcryptjs`, `jsonwebtoken` | Không có advisory production được npm ghi nhận. |

Baseline lịch sử 6 mục Backend được xác nhận. Audit mới còn phát hiện Frontend production advisories chưa có trong báo cáo Phase 7.1.

## 3. Remediation đã áp dụng

Không dùng `npm audit fix --force`, không thêm override, không đổi major, không đổi `trust proxy` và không sửa source.

| Direct dependency | Trước → sau | Transitive quan trọng sau cập nhật | Lý do |
|---|---|---|---|
| `express` | `5.2.1 → 5.3.0` | `proxy-addr 2.0.8`, `body-parser 2.4.0`, `qs 6.17.1` | Vá critical IP spoofing và DoS/parser advisories trong cùng major. |
| `mysql2` | `3.22.4 → 3.26.0` | bỏ một số dependency cũ | Vá decompression-bomb advisory; API sử dụng hiện tại giữ tương thích. |
| `axios` | `1.17.0 → 1.21.1` | `follow-redirects 1.16.3`, `form-data 4.0.6` | Vá HTTP/prototype-pollution/redirect/header advisories trong cùng major. |
| `react-router-dom` | `7.17.0 → 7.18.7` | `react-router 7.18.7` | Vá route matching, redirect và SSR/RSC advisories trong cùng major. |
| `sass` | `1.100.0 → 1.108.2` | `immutable 5.2.1`, `source-map-js 1.3.0` | Cho phép cập nhật các transitive DoS fixes; không đổi SCSS/source. |

`npm audit fix --omit=dev` chỉ được dùng cho hai transitive dependency của Sass sau khi direct updates chưa kéo bản vá; không dùng `--force`. Dev packages bị prune khỏi `node_modules` bởi lệnh này và được khôi phục từ lockfile bằng `npm install` để chạy lint/build.

## 4. Advisory sau remediation

| Root | Sau | Trạng thái |
|---|---:|---|
| Backend | 2 moderate, 0 high, 0 critical | Còn `exceljs` và `uuid`, thực chất một dependency chain. |
| Frontend | 0 | PASS production audit. |
| Root | 0 | PASS production audit. |

### Residual advisory: ExcelJS / UUID

- `exceljs 4.4.0` pin `uuid 8.3.2`; GHSA-w5hq-g745-h8pq ảnh hưởng UUID v3/v5/v6 khi caller cung cấp output buffer không đủ giới hạn.
- LuzzShop dùng `crypto.randomUUID()` cho idempotency/job IDs. Kiểm tra sử dụng ExcelJS trước đây cho thấy đường workbook liên quan dùng UUID v4 nội bộ; workbook/ảnh nhập không được truyền làm UUID buffer.
- Npm đánh dấu fix bằng `exceljs 3.4.0` và `isSemVerMajor: true`, tức downgrade major, trái giới hạn phase và có nguy cơ hồi quy Bulk Import. Không thêm override UUID vì ExcelJS chưa khai báo tương thích với UUID 11.
- Đề xuất: giữ Excel import sau Admin auth/limits hiện có, không gọi trực tiếp UUID v3/v5/v6 với buffer; theo dõi bản ExcelJS mới hoặc bản upstream đổi UUID. Đánh giá lại trước khi mở import ra mạng công khai.

Không xử lý dev-only audit trong phase production này. Khi khôi phục dev dependencies, npm báo 11 mục tổng (4 moderate, 6 high, 1 critical) trong tooling tree; chúng không xuất hiện với `--omit=dev`. Node `22.12.0` cũng thấp hơn engine tối thiểu `22.13.0` của ESLint 10 hiện cài, dù lint thực tế vẫn PASS. Nên chuẩn hóa Node lên một phiên bản LTS đáp ứng engine trong phase tài liệu/toolchain riêng, không tự đổi runtime tại đây.

## 5. Targeted verification

| Kiểm tra | Kết quả | Phạm vi |
|---|---:|---|
| Backend API targeted | **16/16 PASS** | `chatbot.api`, `paddleAdvisor.api`, `order.integration`; kiểm tra JSON contract/error hiding, rate/concurrency guards, auth/role/ownership. |
| Checkout/stock invariants | **PASS** | Guest/auth COD, database price, idempotency, concurrent oversell, same-token race, deterministic lock order, cancel/restock đúng một lần, Admin transitions. Test tạo database test độc lập và tự dọn; không ghi `luzzshop`. |
| Frontend tests | **27/27 PASS** | API config, auth/Admin boundary, Chatbot safety/navigation, Finder, History/Wishlist/Analytics contracts. |
| Frontend lint | **PASS** | ESLint toàn Frontend sau dependency update. |
| Frontend build | **PASS** | Vite 8.0.16; 196 modules, bundle JS chính 283,12 kB (gzip 89,60 kB). |
| Production audit cuối | **PASS có điều kiện** | Backend 2 moderate residual; Frontend/root 0. |
| `git diff --check` | **PASS** | Package manifests, lockfiles và báo cáo. |

Không chạy full Backend suite, không chạy lại Bulk Import tests vì ExcelJS/Multer/yauzl không thay đổi, không chạy AI provider.

## 6. Tệp thay đổi

- `Backend/package.json`
- `Backend/package-lock.json`
- `Frontend/package.json`
- `Frontend/package-lock.json`
- `docs/phase-7/phase-7.1a-dependency-security-remediation-report.md`

Các tệp untracked có sẵn được giữ nguyên. Không commit, push hoặc deploy.

## 7. Điểm dừng

Phase 7.1A đạt **CONDITIONAL PASS** với residual risk ExcelJS/UUID đã khoanh vùng. Dừng chờ nghiệm thu trước Phase 7.1B.
