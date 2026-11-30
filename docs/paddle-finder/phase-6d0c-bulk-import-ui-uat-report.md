# Phase 6D.0C — Admin Bulk Import UI và UAT

**PASS cho Admin UAT trên clone và Excel desktop.** Có thể nghiệm thu giao diện. Việc kích hoạt trên database chính và nhập danh mục thực tế cần phê duyệt riêng.

## Giao diện

- Trang **Quản lý sản phẩm** có nút **Nhập hàng loạt** mở `/admin/products/import` qua Admin Layout và route lazy hiện có.
- Admin tải workbook tiếng Việt v2 từ API với tham chiếu catalog hiện hành. Form gửi một tệp XLSX và các tệp JPG/PNG/WebP riêng lẻ. Preview hiển thị thông tin sản phẩm, SKU, đường dẫn cuối cùng, giá, biến thể, tồn kho, ảnh, thông số vợt và số nguồn. Lỗi và cảnh báo hiển thị theo sheet, dòng và trường khi API cung cấp.
- Thay đổi workbook hoặc ảnh hủy preview và xác nhận cũ. Admin phải đánh dấu đã kiểm tra rồi mới xác nhận. Trong lúc gửi, các thao tác liên quan bị khóa. Khi kết quả chưa rõ, có nút thử lại với đúng khóa cũ và giữ preview. Khóa nằm trong bộ nhớ trang, vì vậy cần giữ trang mở trong lúc chờ xác định kết quả.
- Ảnh xem trước lấy từ tệp local đã chọn, sau khi API trả mapping ảnh, qua object URL được giải phóng khi component gỡ bỏ. Màn hình kết quả liên kết danh sách sản phẩm và trang biến thể của từng sản phẩm.

## Kết quả kiểm thử

Chrome qua Playwright, Vite và Backend thật trên loopback. Database clone cuối là `luzzshop_5e_uat_26680_1795981260321`. Harness xác minh tên database và MariaDB 11.5.2 trước khi chạy UP 007/008. Danh mục chính chỉ được đọc để tạo clone. Browser dùng JWT test cấp cho user có role Admin trên clone.

| Kiểm thử | Kết quả quan sát |
|---|---|
| Điều hướng, tải mẫu, upload và preview | PASS. Tải mẫu 7 sheet, kiểm tra đường dẫn tự sinh, tồn kho bằng 0, preview ảnh và nhãn tiếng Việt. |
| Workbook lỗi, thiếu ảnh, cảnh báo trùng model | PASS. Lỗi chặn xác nhận. Cảnh báo trùng tên trong lô vẫn cho xem trước. |
| Preview read-only và đổi tệp | PASS. Số sản phẩm giữ nguyên trước confirm. Đổi workbook hoặc ảnh xóa preview đang hiển thị. |
| SKU/đường dẫn trùng và hết hạn | PASS. API báo cả SKU lẫn đường dẫn đã tồn tại. Expiry được mô phỏng bằng thời điểm quá hạn trong staging của clone, Backend thật trả 410 và UI yêu cầu preview lại. |
| Double-submit, mất phản hồi, restart | PASS. Hai lần nhấn chỉ gửi một request. Server commit 201 nhưng browser nhận lỗi mạng có chủ đích. Khởi động lại tiến trình Backend rồi retry cùng key, UI hiển thị kết quả và catalog chỉ tăng một sản phẩm. |
| Dữ liệu mới và Product CRUD | PASS. DB có sản phẩm ngừng bán, spec DRAFT và nguồn PENDING. Danh sách Admin hiển thị sản phẩm mới. API Product CRUD bán lại rồi ngừng bán thành công trên clone. |
| Quyền truy cập | PASS. API tải mẫu trả 401 khi thiếu JWT, 403 với tài khoản thường và thành công với Admin. Admin routing/API config tests đạt 5/5. |
| Responsive 390/768/1440 | PASS. Kiểm tra preview có ảnh và spec trong Chrome, vùng trang không tràn ngang và nút xác nhận cuộn vào được ở cả ba viewport. |
| Excel desktop | PASS. Excel 16.0 mở bản sao mẫu với đủ 7 sheet, ghi một giá trị test rồi lưu. Parser đọc lại đúng giá trị và không báo lỗi cấu trúc. Tệp mẫu gốc giữ nguyên. |
| Kiểm tra source | ESLint, Vite build và `git diff --check` PASS. |

Tái sử dụng kết quả 6D.0B.2 cho race Import/Product CRUD, rollback giữa lô, Migration DOWN, giới hạn 150 sản phẩm và thử nghiệm ảnh không hợp lệ. Không chạy full regression. Đã dừng Backend, Vite và Chrome, dọn clone, bản sao Excel, staging và ảnh UAT. Không áp dụng 007/008 lên `luzzshop`.

## Security review

`npm audit --omit=dev` ghi nhận sáu mục gồm một critical, một high và bốn moderate. Mục ExcelJS là ảnh hưởng qua dependency uuid.

| Mục | Mức | Liên quan tới import |
|---|---|---|
| `proxy-addr` | Critical | Rủi ro giả mạo IP phụ thuộc cấu hình trust proxy. Backend hiện không cấu hình trust proxy và rate limit import theo ID Admin. Phải rà lại nếu đặt sau reverse proxy. [Advisory](https://github.com/advisories/GHSA-jqcg-44mw-7w3h) |
| `body-parser` | High | Liên quan JSON nén qua parser toàn ứng dụng trước Admin auth. Upload multipart đi qua Multer, còn đường JSON có thể chạm parser. Đây là rủi ro khả dụng cần xử lý trước khi mở ra mạng. [Advisory](https://github.com/advisories/GHSA-27r3-jxmh-p828) |
| `mysql2` | Moderate | Advisory liên quan giao thức MySQL nén, pool hiện không bật nén. File từ Admin không trực tiếp đi vào giao thức nén. [Advisory](https://github.com/advisories/GHSA-rgwj-5xj2-c3m3) |
| `qs` | Moderate | Preview pagination chỉ đọc hai tham số dạng chuỗi có giới hạn. Route upload không dùng URL-encoded body. Cần rà các đường query/serialization dùng chung trước khi mở ra mạng. [Advisory](https://github.com/advisories/GHSA-6pq8-hjm2-2vcw) |
| `exceljs` | Moderate | Cảnh báo truyền từ uuid. Import dùng parser và writer tạo buffer cho mẫu; rà sử dụng uuid trong bộ thư viện cho thấy đường tạo conditional-format ID dùng v4. [Advisory](https://github.com/advisories/GHSA-w5hq-g745-h8pq) |
| `uuid` | Moderate | Advisory áp dụng v3/v5/v6 với buffer truyền vào. Khóa confirm dùng Web Crypto `randomUUID()`, không đi qua dependency này. [Advisory](https://github.com/advisories/GHSA-w5hq-g745-h8pq) |

Kiểm tra source xác nhận Admin auth chạy trước multipart. Route giới hạn 150 MiB theo request, 5 MiB mỗi tệp, số parts và một upload đồng thời mỗi tiến trình. Parser giới hạn archive giải nén, thời gian và bộ nhớ worker. Ảnh được kiểm tra định dạng, giới hạn pixel và mã hóa lại. Workbook và tên tệp đi qua kiểm tra server; UI render dạng text hoặc ảnh local, không chèn HTML. Các kết quả không thay thế kiểm thử tải hoặc rà hạ tầng. Không đổi dependencies trong phase này và không dùng `npm audit fix --force`.

## Điều kiện trước khi nhập danh mục thật

1. Phê duyệt áp dụng 007 trước 008, có backup và xác minh restore. Kiểm tra duplicate SKU/đường dẫn trên catalog hiện hành trước khi bật confirm.
2. Giữ endpoint trong môi trường localhost có kiểm soát. Nếu cần mở ra mạng, xử lý advisory ở đường HTTP dùng chung, đặc biệt `body-parser` và cấu hình reverse proxy. Xác minh giới hạn tải lên và timeout của hạ tầng.
3. Xác nhận staging và uploads cùng volume, có dung lượng và quyền truy cập phù hợp. Tải mẫu mới trước khi chuẩn bị lô để lấy đúng danh mục/thương hiệu.
4. Đối chiếu SKU, model, giá, tồn kho, quyền sử dụng ảnh và nguồn minh chứng trong preview. Sau import, rà lại catalog ngừng bán trước khi bán lại. Spec và nguồn giữ trạng thái chờ kiểm tra của Admin.

## File thay đổi

- `Frontend/src/api/productImportApi.js`
- `Frontend/src/pages/adminProductImportPage/index.jsx` và `style.scss`
- `Frontend/src/pages/adminProductPage/index.jsx` và `style.scss`
- `Frontend/src/routes/adminEntry.js`, `Frontend/src/routes/index.jsx` và `Frontend/src/layouts/adminLayout/index.jsx`
